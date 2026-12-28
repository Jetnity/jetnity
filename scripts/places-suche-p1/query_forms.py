#!/usr/bin/env python3
"""Rekonstruiert die PostgREST-Ortssuche aus lib/places/suche.ts und der Route.

Nur Diagnose. Keine Produktänderung.
"""
from __future__ import annotations

import re
import unicodedata
from typing import Iterable

ORT_SPALTEN = (
    "id, source, source_id, name, typ, country, country_code, region, "
    "lat, lon, iata, keywords, population, feature_code"
)
ORT_ABFRAGE = 40
ORT_LAND_UNIVERSUM = 500
ORT_SUCHTEXT_MAX = 120

UMLAUT = {
    "ä": "ae",
    "ö": "oe",
    "ü": "ue",
    "ß": "ss",
    "æ": "ae",
    "ø": "oe",
    "å": "aa",
}

# Minimale Länder-Präfixkarte für die in der Diagnose gepflanzten Ländernamen.
# Die App nutzt Intl.DisplayNames; hier nur die für die Messbegriffe nötigen Codes.
LAND_PREFIXE = {
    "japan": ["JP"],
    "jamaica": ["JM"],
    "jersey": ["JE"],
    "jordan": ["JO"],
}


def falten(wert: str) -> str:
    zerlegt = unicodedata.normalize("NFD", wert)
    ohne_marken = "".join(z for z in zerlegt if unicodedata.category(z) != "Mn")
    return ohne_marken.lower()


def umlaute_expandieren(wert: str) -> str:
    return "".join(UMLAUT.get(z, z) for z in wert.lower())


def suche_varianten(wert: str) -> list[str]:
    roh = wert.strip()
    if not roh:
        return []
    klein = roh.lower()
    eindeutig: list[str] = []
    for eintrag in (roh, klein, falten(klein), falten(umlaute_expandieren(klein))):
        if eintrag and eintrag not in eindeutig:
            eindeutig.append(eintrag)
    return eindeutig


def suche_sicher(wert: str) -> str:
    gefiltert = "".join(z for z in wert if z >= " " and z != "\u007f")
    return re.sub(r'[%_\\*"]', "", gefiltert).strip()


def suche_filter(suche: str) -> list[str]:
    return [s for s in (suche_sicher(v) for v in suche_varianten(suche)) if s]


def gleich_gefaltet(links: str, rechts: str) -> bool:
    return falten(links) == falten(rechts) or falten(umlaute_expandieren(links)) == falten(rechts)


def beginnt_gefaltet(heu: str, nadel: str) -> bool:
    ziel = falten(nadel)
    if not ziel:
        return False
    return falten(heu).startswith(ziel) or falten(umlaute_expandieren(heu)).startswith(ziel)


def passende_land_codes(suche: str, exakt: bool = False) -> list[str]:
    roh = suche.strip()
    if len(roh) < 2:
        return []
    treffer: list[str] = []
    for name, codes in LAND_PREFIXE.items():
        if exakt:
            if gleich_gefaltet(name, roh) or name == roh.lower():
                treffer.extend(codes)
        elif beginnt_gefaltet(name, roh) or name.startswith(roh.lower()):
            treffer.extend(codes)
    # stabile Reihenfolge, eindeutig
    gesehen: list[str] = []
    for code in treffer:
        if code not in gesehen:
            gesehen.append(code)
    return gesehen


def postgrest_ilike(feld: str, muster: str) -> str:
    if re.search(r"[,%() .]", muster):
        escaped = muster.replace("\\", "\\\\").replace('"', '\\"')
        return f'{feld}.ilike."{escaped}"'
    return f"{feld}.ilike.{muster}"


def regex_sicher(teil: str) -> str:
    return re.sub(r"[.*+?^${}()|[\]\\]", lambda m: "\\" + m.group(0), teil)


def postgrest_imatch(feld: str, muster: str) -> str:
    escaped = muster.replace("\\", "\\\\").replace('"', '\\"')
    return f'{feld}.imatch."{escaped}"'


def suche_ist_platzhalter(suche: str) -> bool:
    return gleich_gefaltet(suche.strip(), "test")


def ort_namensfilter(suche: str) -> str | None:
    if len(suche) > ORT_SUCHTEXT_MAX or suche_ist_platzhalter(suche):
        return None
    teile = suche_filter(suche)
    if not teile:
        return None
    felder: list[str] = []
    for teil in teile:
        felder.append(postgrest_ilike("name", f"{teil}%"))
        felder.append(postgrest_ilike("name", f"% {teil}%"))
        if re.fullmatch(r"[A-Za-z]{3}", teil):
            felder.append(f"iata.eq.{teil.upper()}")
    return ",".join(felder)


def ort_schluesselfilter(suche: str) -> str | None:
    if len(suche) > ORT_SUCHTEXT_MAX or suche_ist_platzhalter(suche):
        return None
    teile = suche_filter(suche)
    if not teile:
        return None
    return ",".join(postgrest_ilike("keywords", f"%{teil}%") for teil in teile)


def ort_exaktfilter(suche: str) -> str | None:
    if len(suche) > ORT_SUCHTEXT_MAX or suche_ist_platzhalter(suche):
        return None
    teile = suche_filter(suche)
    if not teile:
        return None
    felder: list[str] = []
    for teil in teile:
        felder.append(postgrest_ilike("name", teil))
        felder.append(
            "and("
            + postgrest_ilike("keywords", f"%{teil}%")
            + ","
            + postgrest_imatch("keywords", f"(^|,)[[:space:]]*{regex_sicher(teil)}[[:space:]]*(,|$)")
            + ")"
        )
        if re.fullmatch(r"[A-Za-z]{3}", teil):
            felder.append(f"iata.eq.{teil.upper()}")
    for code in passende_land_codes(suche, True):
        felder.append(f"and(typ.eq.country,country_code.eq.{code})")
    return ",".join(felder)


def ort_land_alias_exaktfilter(suche: str) -> str | None:
    if len(suche) > ORT_SUCHTEXT_MAX or suche_ist_platzhalter(suche):
        return None
    teile = suche_filter(suche)
    if not teile:
        return None
    felder: list[str] = []
    for teil in teile:
        sicher = regex_sicher(teil)
        felder.extend(
            [
                postgrest_ilike("name", teil),
                postgrest_ilike("name", f"{teil} "),
                postgrest_ilike("keywords", teil),
                postgrest_ilike("keywords", f"{teil} "),
                postgrest_ilike("keywords", f"{teil},%"),
                postgrest_ilike("keywords", f"{teil}, %"),
                postgrest_ilike("keywords", f"{teil} ,%"),
                postgrest_ilike("keywords", f"{teil} , %"),
                postgrest_ilike("keywords", f"%, {teil}"),
                postgrest_ilike("keywords", f"%,{teil}"),
                postgrest_ilike("keywords", f"%, {teil} "),
                postgrest_ilike("keywords", f"%,{teil} "),
                postgrest_ilike("keywords", f"%, {teil},%"),
                postgrest_ilike("keywords", f"%,{teil},%"),
                postgrest_ilike("keywords", f"%, {teil}, %"),
                postgrest_ilike("keywords", f"%,{teil}, %"),
                postgrest_imatch("name", f"^[[:space:]]*{sicher}[[:space:]]*$"),
                postgrest_imatch("keywords", f"(^|,)[[:space:]]*{sicher}[[:space:]]*(,|$)"),
            ]
        )
    for code in passende_land_codes(suche):
        felder.append(f"country_code.eq.{code}")
    return ",".join(felder)


def sql_literal(wert: str) -> str:
    return "'" + wert.replace("'", "''") + "'"


def _split_top_level(ausdruck: str) -> list[str]:
    teile: list[str] = []
    aktuell: list[str] = []
    tiefe = 0
    in_quote = False
    i = 0
    while i < len(ausdruck):
        z = ausdruck[i]
        if z == '"' and (i == 0 or ausdruck[i - 1] != "\\"):
            in_quote = not in_quote
            aktuell.append(z)
        elif not in_quote and z == "(":
            tiefe += 1
            aktuell.append(z)
        elif not in_quote and z == ")":
            tiefe -= 1
            aktuell.append(z)
        elif not in_quote and z == "," and tiefe == 0:
            teile.append("".join(aktuell).strip())
            aktuell = []
        else:
            aktuell.append(z)
        i += 1
    if aktuell:
        teile.append("".join(aktuell).strip())
    return [t for t in teile if t]


def _unquote(wert: str) -> str:
    wert = wert.strip()
    if len(wert) >= 2 and wert[0] == '"' and wert[-1] == '"':
        inner = wert[1:-1]
        return inner.replace('\\"', '"').replace("\\\\", "\\")
    return wert


def postgrest_filter_zu_sql(filter_text: str) -> str:
    """Übersetzt den von der App gebauten or()-Filter in SQL-WHERE."""
    klauseln = [_postgrest_term_zu_sql(term) for term in _split_top_level(filter_text)]
    if not klauseln:
        raise ValueError("leerer Filter")
    if len(klauseln) == 1:
        return klauseln[0]
    return "(" + " OR ".join(klauseln) + ")"


def _postgrest_term_zu_sql(term: str) -> str:
    term = term.strip()
    if term.startswith("and(") and term.endswith(")"):
        innen = term[4:-1]
        teile = [_postgrest_term_zu_sql(t) for t in _split_top_level(innen)]
        return "(" + " AND ".join(teile) + ")"
    if ".ilike." in term:
        feld, muster = term.split(".ilike.", 1)
        return f"{feld} ILIKE {sql_literal(_unquote(muster))}"
    if ".imatch." in term:
        feld, muster = term.split(".imatch.", 1)
        return f"{feld} ~* {sql_literal(_unquote(muster))}"
    if ".eq." in term:
        feld, wert = term.split(".eq.", 1)
        return f"{feld} = {sql_literal(_unquote(wert))}"
    raise ValueError(f"unbekannter PostgREST-Term: {term}")


def rollen_praedikat(art: str, rolle: str = "ziel") -> str:
    if art == "land":
        return "typ = 'country'"
    if art == "abreise-flughafen":
        return "typ = 'airport'"
    if rolle == "abreise":
        return "typ IN ('city', 'airport')"
    return "typ <> 'airport'"


def baseline_sql(art: str, suche: str, rolle: str = "ziel", limit: int | None = None) -> str:
    if art == "name":
        filt = ort_namensfilter(suche)
        lim = ORT_ABFRAGE if limit is None else limit
    elif art == "exakt":
        filt = ort_exaktfilter(suche)
        lim = ORT_ABFRAGE if limit is None else limit
    elif art == "schluessel":
        filt = ort_schluesselfilter(suche)
        lim = ORT_ABFRAGE if limit is None else limit
    elif art == "land":
        filt = ort_land_alias_exaktfilter(suche)
        lim = ORT_LAND_UNIVERSUM if limit is None else limit
    elif art == "abreise-flughafen":
        filt = ort_namensfilter(suche)
        lim = 12 if limit is None else limit
    else:
        raise ValueError(art)
    if not filt:
        raise ValueError(f"kein Filter für {art}/{suche}")
    where = f"{rollen_praedikat(art, rolle)} AND {postgrest_filter_zu_sql(filt)}"
    return (
        f"SELECT {ORT_SPALTEN} FROM public.places "
        f"WHERE {where} "
        f"ORDER BY population DESC NULLS LAST, id ASC "
        f"LIMIT {lim}"
    )


def variant_materialized_sql(art: str, suche: str, rolle: str = "ziel", limit: int | None = None) -> str:
    """Gleiche Semantik: erst filtern, dann nach population/id sortieren und kürzen."""
    basis = baseline_sql(art, suche, rolle, limit)
    # Zerlege die Baseline in WHERE/LIMIT, behalte SELECT/ORDER.
    m = re.match(
        r"SELECT (.+) FROM public\.places WHERE (.+) ORDER BY population DESC NULLS LAST, id ASC LIMIT (\d+)$",
        basis,
    )
    if not m:
        raise ValueError("Baseline-SQL unerwartet")
    cols, where, lim = m.group(1), m.group(2), m.group(3)
    return (
        f"WITH hits AS MATERIALIZED ("
        f"SELECT {cols} FROM public.places WHERE {where}"
        f") SELECT {cols} FROM hits "
        f"ORDER BY population DESC NULLS LAST, id ASC LIMIT {lim}"
    )


def suchklassen() -> list[dict[str, str]]:
    return [
        {"klasse": "sehr_kurz", "q": "ja"},
        {"klasse": "sehr_kurz", "q": "zü"},
        {"klasse": "kurz", "q": "zür"},
        {"klasse": "kurz", "q": "züri"},
        {"klasse": "kurz", "q": "japa"},
        {"klasse": "kurz", "q": "züt"},
        {"klasse": "mittel_selektiv", "q": "japan"},
        {"klasse": "mittel_selektiv", "q": "zurich"},
        {"klasse": "lang_selektiv", "q": "yokohama"},
        {"klasse": "umlaut", "q": "zürich"},
        {"klasse": "umlaut", "q": "Zürich"},
        {"klasse": "selten", "q": "qxv"},
        {"klasse": "nicht_treffend", "q": "abcxyz"},
        {"klasse": "nicht_treffend", "q": "zzzxq"},
    ]


def messarten() -> list[str]:
    return ["name", "exakt", "schluessel", "land"]


def selbstcheck() -> None:
    assert suche_varianten("zü") == ["zü", "zu", "zue"]
    namens = ort_namensfilter("Thailand")
    assert namens is not None and 'name.ilike."Thailand%"' in namens
    assert ort_schluesselfilter("ja") == 'keywords.ilike."%ja%"'
    sql = baseline_sql("name", "ja")
    assert "ILIKE 'ja%'" in sql
    assert "ORDER BY population DESC NULLS LAST, id ASC" in sql
    assert "LIMIT 40" in sql
    sql_zu = baseline_sql("schluessel", "zü")
    assert "keywords ILIKE '%zü%'" in sql_zu
    assert "keywords ILIKE '%zu%'" in sql_zu
    assert "keywords ILIKE '%zue%'" in sql_zu
    var = variant_materialized_sql("name", "ja")
    assert "MATERIALIZED" in var
    print("query_forms selbstcheck PASS")


if __name__ == "__main__":
    selbstcheck()
    for eintrag in suchklassen():
        q = eintrag["q"]
        print(f"== {eintrag['klasse']} {q} varianten={suche_varianten(q)}")
        for art in messarten():
            try:
                print(f"-- {art}")
                print(baseline_sql(art, q))
            except ValueError as exc:
                print(f"skip {exc}")
