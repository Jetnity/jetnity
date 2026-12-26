#!/usr/bin/env python3
"""Deterministischer synthetischer places-Katalog (~300000 Zeilen).

Keine Production-Daten. Seed 20261226.
Zusammensetzung analog zum dokumentierten Katalogstand:
250 Länder, 13344 Regionen, 100822 Städte, 175037 Inseln, Rest Flughäfen.
"""
from __future__ import annotations

import argparse
import csv
import sys
import unicodedata

SEED = 20261226
ZIEL_ZEILEN = 300_000
N_COUNTRY = 250
N_REGION = 13_344
N_CITY = 100_822
N_ISLAND = 175_037
N_AIRPORT = ZIEL_ZEILEN - (N_COUNTRY + N_REGION + N_CITY + N_ISLAND)

SILBEN = [
    "ka", "ri", "no", "ta", "mi", "lo", "sa", "ve", "dra", "pel",
    "mar", "bel", "tor", "quin", "faro", "linden", "horst", "bach",
    "vik", "dal", "nes", "holm", "stad", "berg", "furt", "heim",
]
UMLAUT_NAMEN = [
    "Zürich", "München", "Köln", "Malmö", "Tromsø", "Ålesund",
    "Liège", "São Paulo", "Neuchâtel", "Genève",
]
PREFIX_PFLANZEN = [
    "Ja", "Japa", "Japan", "Jakarta", "Jalisco", "Jarrow",
    "Zu", "Zü", "Zur", "Zür", "Zuri", "Züri", "Zurich", "Zürich",
    "Zuet", "Züt",
]


class Lcg:
    def __init__(self, seed: int) -> None:
        self.state = seed & 0xFFFFFFFF

    def next(self) -> int:
        self.state = (1664525 * self.state + 1013904223) & 0xFFFFFFFF
        return self.state

    def randint(self, a: int, b: int) -> int:
        # Obere Bits nutzen: die unteren Bits eines 2^32-LCG sind zu kurzperiodisch.
        return a + ((self.next() >> 8) % (b - a + 1))

    def choice(self, seq):
        return seq[(self.next() >> 8) % len(seq)]

    def random(self) -> float:
        return self.next() / 0xFFFFFFFF


def falten(wert: str) -> str:
    zerlegt = unicodedata.normalize("NFD", wert)
    return "".join(z for z in zerlegt if unicodedata.category(z) != "Mn")


def ascii_alias(name: str) -> str:
    return (
        falten(name)
        .replace("ä", "ae")
        .replace("ö", "oe")
        .replace("ü", "ue")
        .replace("ß", "ss")
        .replace("Ä", "Ae")
        .replace("Ö", "Oe")
        .replace("Ü", "Ue")
    )


def land_code(i: int) -> str:
    # 250 eindeutige Codes AA.., ohne echte ISO-Pflicht; gepflanzte Länder überschreiben.
    a = chr(ord("A") + (i // 26) % 26)
    b = chr(ord("A") + (i % 26))
    return a + b


def keywords_bauen(rng: Lcg, name: str, extra: list[str] | None = None) -> str:
    teile = [name]
    alias = ascii_alias(name)
    if alias != name:
        teile.append(alias)
    if extra:
        teile.extend(extra)
    n_extra = rng.randint(0, 4)
    for _ in range(n_extra):
        silbe = rng.choice(SILBEN).capitalize() + rng.choice(SILBEN)
        teile.append(silbe)
    # eindeutig, Länge kappen
    gesehen: list[str] = []
    for teil in teile:
        t = teil.strip()
        if t and t not in gesehen:
            gesehen.append(t)
    text = ", ".join(gesehen)
    return text[:800]


def name_stadt(rng: Lcg, i: int) -> str:
    if i < len(UMLAUT_NAMEN):
        return UMLAUT_NAMEN[i]
    if i < len(UMLAUT_NAMEN) + 40:
        stamm = PREFIX_PFLANZEN[i % len(PREFIX_PFLANZEN)]
        return f"{stamm}{rng.choice(SILBEN)}{rng.randint(1, 99)}"
    teile = rng.randint(2, 4)
    name = "".join(rng.choice(SILBEN) for _ in range(teile)).capitalize()
    if rng.random() < 0.08:
        name = name[:1] + rng.choice(["ä", "ö", "ü"]) + name[2:]
    if rng.random() < 0.12:
        name = f"{name} {rng.choice(SILBEN).capitalize()}"
    return name[:120]


def population_stadt(rng: Lcg) -> int:
    # schwere Verteilung: viele kleine, wenige Millionenstädte
    u = rng.random()
    if u < 0.70:
        return rng.randint(5_000, 40_000)
    if u < 0.92:
        return rng.randint(40_000, 250_000)
    if u < 0.985:
        return rng.randint(250_000, 1_500_000)
    return rng.randint(1_500_000, 12_000_000)


def zeilen() -> list[tuple]:
    rng = Lcg(SEED)
    out: list[tuple] = []

    gepflanzte_laender = [
        ("JP", "Japan", 123_000_000, "Nippon, Nihon, Japon"),
        ("JM", "Jamaica", 2_800_000, "Jamaika"),
        ("JE", "Jersey", 110_000, "Jersey"),
        ("JO", "Jordan", 11_000_000, "Jordanien, Urdun"),
        ("CH", "Switzerland", 8_800_000, "Schweiz, Suisse, Svizzera, Zürich"),
        ("DE", "Germany", 84_000_000, "Deutschland, Allemagne"),
        ("JP", "Japan", 123_000_000, "Nippon, Nihon, Japon"),  # unique source_id trotzdem
    ]
    # unique country codes: first fill planted unique, then synthetic
    verwendete_codes: set[str] = set()

    def add(row: tuple) -> None:
        out.append(row)

    # Länder
    for i in range(N_COUNTRY):
        if i == 0:
            code, name, pop, kw = "JP", "Japan", 123_000_000, "Nippon, Nihon, Japon, Japan"
        elif i == 1:
            code, name, pop, kw = "JM", "Jamaica", 2_800_000, "Jamaika, Jamaica"
        elif i == 2:
            code, name, pop, kw = "JE", "Jersey", 110_000, "Jersey"
        elif i == 3:
            code, name, pop, kw = "JO", "Jordan", 11_000_000, "Jordanien, Jordan"
        elif i == 4:
            code, name, pop, kw = "CH", "Switzerland", 8_800_000, "Schweiz, Suisse, Switzerland"
        elif i == 5:
            code, name, pop, kw = "DE", "Germany", 84_000_000, "Deutschland, Germany"
        else:
            code = land_code(i + 10)
            while code in verwendete_codes or code in {"JP", "JM", "JE", "JO", "CH", "DE"}:
                code = land_code(i + 10 + rng.randint(1, 50))
            name = f"Land {code} {rng.choice(SILBEN).capitalize()}"
            pop = rng.randint(20_000, 90_000_000)
            kw = keywords_bauen(rng, name)
        verwendete_codes.add(code)
        add((
            f"geonames:{1_000_000 + i}",
            "geonames",
            str(1_000_000 + i),
            name,
            "country",
            name,
            code,
            None,
            round(rng.random() * 140 - 70, 4),
            round(rng.random() * 360 - 180, 4),
            None,
            kw,
            "2026-12-01T00:00:00Z",
            pop,
            "PCLI",
        ))

    # Regionen
    for i in range(N_REGION):
        code = rng.choice(sorted(verwendete_codes))
        name = name_stadt(rng, 1000 + i)
        pop = None if rng.random() < 0.25 else rng.randint(50_000, 8_000_000)
        add((
            f"geonames:{2_000_000 + i}",
            "geonames",
            str(2_000_000 + i),
            name,
            "region",
            f"Country {code}",
            code,
            name,
            round(rng.random() * 140 - 70, 4),
            round(rng.random() * 360 - 180, 4),
            None,
            keywords_bauen(rng, name),
            "2026-12-01T00:00:00Z",
            pop,
            "ADM1",
        ))

    # Städte, inkl. gepflanzter Zürich/Tokyo/Yokohama/Jakarta
    pflanzen_staedte = [
        ("Zürich", "CH", "Zurich", 421_000, "Zurich, Zuerich, Züri, Zurichberg", "PPLA"),
        ("Tokyo", "JP", "Tokyo", 14_000_000, "Tokio, Edo, Tokyo", "PPLC"),
        ("Yokohama", "JP", "Kanagawa", 3_700_000, "Yokohama, 横浜", "PPLA"),
        ("Jakarta", "JP", "Jakarta", 10_500_000, "Djakarta, Jakarta", "PPLC"),
        ("Jarrow", "DE", "Nord", 28_000, "Jarrow", "PPL"),
        ("Zurichberg", "CH", "Zurich", 12_000, "Zürichberg", "PPL"),
    ]
    for i in range(N_CITY):
        if i < len(pflanzen_staedte):
            name, code, region, pop, kw, feat = pflanzen_staedte[i]
            country = {"CH": "Switzerland", "JP": "Japan", "DE": "Germany"}[code]
        else:
            code = rng.choice(sorted(verwendete_codes))
            name = name_stadt(rng, i)
            region = rng.choice(SILBEN).capitalize() + "region"
            pop = population_stadt(rng)
            kw = keywords_bauen(rng, name)
            feat = rng.choice(["PPL", "PPLA", "PPLA2", "PPLC"])
            country = f"Country {code}"
        add((
            f"geonames:{3_000_000 + i}",
            "geonames",
            str(3_000_000 + i),
            name,
            "city",
            country,
            code,
            region,
            round(rng.random() * 140 - 70, 4),
            round(rng.random() * 360 - 180, 4),
            None,
            kw,
            "2026-12-01T00:00:00Z",
            pop,
            feat,
        ))

    # Inseln: überwiegend ohne Einwohnerzahl
    for i in range(N_ISLAND):
        code = rng.choice(sorted(verwendete_codes))
        if i == 0:
            name = "Zürichseeinsel"
            kw = "Zürichseeinsel, Zurich island"
            pop = None
        else:
            name = f"{rng.choice(['Ko', 'Ile', 'Isla', 'Nisi'])} {name_stadt(rng, 50_000 + i)}"
            kw = keywords_bauen(rng, name) if rng.random() < 0.55 else None
            pop = None if rng.random() < 0.93 else rng.randint(0, 4_000)
        add((
            f"geonames:{4_000_000 + i}",
            "geonames",
            str(4_000_000 + i),
            name[:120],
            "island",
            f"Country {code}",
            code,
            None,
            round(rng.random() * 140 - 70, 4),
            round(rng.random() * 360 - 180, 4),
            None,
            kw,
            "2026-12-01T00:00:00Z",
            pop,
            rng.choice(["ISL", "ISLS", "ATOL"]),
        ))

    # Flughäfen
    iata_used: set[str] = set()
    gepflanzte_flughaefen = [
        ("ZRH", "Zürich Airport", "CH", "Zurich, ZRH, Zürich Flughafen"),
        ("HND", "Tokyo Haneda", "JP", "Haneda, HND, Tokyo"),
        ("NRT", "Narita International", "JP", "Narita, NRT"),
    ]
    for i in range(N_AIRPORT):
        if i < len(gepflanzte_flughaefen):
            iata, name, code, kw = gepflanzte_flughaefen[i]
        else:
            n = i
            while True:
                iata = (
                    chr(ord("A") + (n // 676) % 26)
                    + chr(ord("A") + (n // 26) % 26)
                    + chr(ord("A") + n % 26)
                )
                if iata not in iata_used:
                    break
                n += 1
            name = f"{name_stadt(rng, 80_000 + i)} Airport"
            code = rng.choice(sorted(verwendete_codes))
            kw = keywords_bauen(rng, name, [iata])
        iata_used.add(iata)
        add((
            f"airport:{iata}",
            "ourairports",
            iata,
            name[:120],
            "airport",
            f"Country {code}",
            code,
            rng.choice(SILBEN).capitalize(),
            round(rng.random() * 140 - 70, 4),
            round(rng.random() * 360 - 180, 4),
            iata,
            kw,
            "2026-12-01T00:00:00Z",
            None,
            None,
        ))

    if len(out) != ZIEL_ZEILEN:
        raise SystemExit(f"erwartete {ZIEL_ZEILEN} Zeilen, erzeugt {len(out)}")
    ids = [r[0] for r in out]
    if len(set(ids)) != len(ids):
        raise SystemExit("doppelte IDs im synthetischen Katalog")
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    daten = zeilen()
    with open(args.out, "w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow([
            "id", "source", "source_id", "name", "typ", "country", "country_code",
            "region", "lat", "lon", "iata", "keywords", "updated_at", "population",
            "feature_code",
        ])
        for row in daten:
            writer.writerow(["" if v is None else v for v in row])
    print(f"wrote {len(daten)} rows to {args.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
