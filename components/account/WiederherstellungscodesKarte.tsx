// components/account/WiederherstellungscodesKarte.tsx
//
// Wiederherstellungscodes erstellen und genau einmal zeigen. Der Klartext liegt
// nur im Zustand dieser Komponente, nie in Storage, Adresse oder Log.

"use client";

import * as React from "react";
import { LifeBuoy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Hinweis } from "@/components/ui/hinweis";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { securityFehlerAusUnbekannt, securityFehlerEinordnen } from "@/lib/auth/account-security-fehler";
import { SICHERHEIT_EINGABE_16, SICHERHEIT_ZIEL_44 } from "@/lib/auth/account-security-premium-ux-1";
import { startTotpChallenge } from "@/lib/auth/mfa";
import { sicherheitText, type SicherheitTextSchluessel } from "@/lib/localization/account-security-texte";
import type { UiSprache } from "@/lib/localization/ui-sprache";
import { createBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const ROUTE = "/api/auth/wiederherstellungscodes";

type Stand =
  | { art: "laden" }
  | { art: "fehler" }
  | { art: "nicht_verfuegbar" }
  | { art: "bereit"; offen: number; erstelltUm: string | null };

type Schritt = "ruhe" | "ersetzen" | "totp";

type RoutenAntwort = {
  ok?: boolean;
  code?: string;
  codes?: unknown;
  offen?: unknown;
  erstelltUm?: unknown;
};

async function routeLesen(method: "GET" | "POST"): Promise<RoutenAntwort> {
  const antwort = await fetch(ROUTE, { method, cache: "no-store", credentials: "same-origin" });
  return (await antwort.json()) as RoutenAntwort;
}

export default function WiederherstellungscodesKarte({
  sprache = "de",
  faktorId,
  className,
}: {
  sprache?: UiSprache;
  /** Ein bestätigter Faktor, sonst `null`. Ein Wechsel liest den Stand neu. */
  faktorId: string | null;
  className?: string;
}) {
  const t = (schluessel: SicherheitTextSchluessel, werte?: Record<string, string>) =>
    sicherheitText(sprache, schluessel, werte);
  const [stand, setStand] = React.useState<Stand>({ art: "laden" });
  const [schritt, setSchritt] = React.useState<Schritt>("ruhe");
  const [codes, setCodes] = React.useState<string[] | null>(null);
  const [otp, setOtp] = React.useState("");
  const [laeuft, setLaeuft] = React.useState(false);
  const [meldung, setMeldung] = React.useState<{ ton: "info" | "dringend"; schluessel: SicherheitTextSchluessel } | null>(null);
  const codesRef = React.useRef<HTMLDivElement>(null);

  const standHolen = React.useCallback(async () => {
    setStand({ art: "laden" });
    try {
      const antwort = await routeLesen("GET");
      if (antwort.ok && typeof antwort.offen === "number") {
        setStand({
          art: "bereit",
          offen: antwort.offen,
          erstelltUm: typeof antwort.erstelltUm === "string" ? antwort.erstelltUm : null,
        });
      } else {
        setStand({ art: antwort.code === "nicht_verfuegbar" ? "nicht_verfuegbar" : "fehler" });
      }
    } catch {
      setStand({ art: "fehler" });
    }
  }, []);

  React.useEffect(() => {
    if (faktorId) void standHolen();
  }, [faktorId, standHolen]);

  React.useEffect(() => {
    if (codes) codesRef.current?.focus();
  }, [codes]);

  async function erstellen() {
    setLaeuft(true);
    setMeldung(null);
    try {
      const antwort = await routeLesen("POST");
      if (antwort.ok && Array.isArray(antwort.codes)) {
        setCodes(antwort.codes.filter((code): code is string => typeof code === "string"));
        setSchritt("ruhe");
      } else if (antwort.code === "bestaetigung_noetig") {
        setSchritt("totp");
      } else if (antwort.code === "nicht_verfuegbar") {
        setSchritt("ruhe");
        setStand({ art: "nicht_verfuegbar" });
      } else if (antwort.code === "gleichzeitig_erstellt" || antwort.code === "kein_faktor") {
        setSchritt("ruhe");
        setMeldung({ ton: "dringend", schluessel: antwort.code === "kein_faktor" ? "recovery.factorGone" : "recovery.conflict" });
        await standHolen();
      } else {
        setMeldung({ ton: "dringend", schluessel: "recovery.createError" });
      }
    } catch {
      setMeldung({ ton: "dringend", schluessel: "recovery.createError" });
    } finally {
      setLaeuft(false);
    }
  }

  async function bestaetigenUndErstellen(ereignis: React.FormEvent) {
    ereignis.preventDefault();
    if (laeuft) return;
    if (otp.length !== 6) {
      setMeldung({ ton: "dringend", schluessel: "totp.codeInvalid" });
      return;
    }
    setLaeuft(true);
    setMeldung(null);
    try {
      const supabase = createBrowserClient();
      const ids = await startTotpChallenge(supabase);
      const { error } = await supabase.auth.mfa.verify({ ...ids, code: otp });
      if (error) throw error;
    } catch (err: unknown) {
      const gelesen = securityFehlerAusUnbekannt(err);
      setMeldung({
        ton: "dringend",
        schluessel: `security.error.${securityFehlerEinordnen({ vorgang: "verify", ...gelesen }).code}`,
      });
      setLaeuft(false);
      return;
    } finally {
      setOtp("");
    }
    await erstellen();
  }

  async function kopieren(liste: string[]) {
    try {
      await navigator.clipboard.writeText(liste.join("\n"));
      setMeldung({ ton: "info", schluessel: "recovery.copied" });
    } catch {
      setMeldung({ ton: "dringend", schluessel: "recovery.copyError" });
    }
  }

  function herunterladen(liste: string[]) {
    const adresse = URL.createObjectURL(
      new Blob([`Jetnity – ${t("recovery.title")}\n\n${liste.join("\n")}\n`], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = adresse;
    link.download = "jetnity-wiederherstellungscodes.txt";
    link.click();
    URL.revokeObjectURL(adresse);
  }

  function fertig() {
    setCodes(null);
    setMeldung(null);
    void standHolen();
  }

  const knopf = `${SICHERHEIT_ZIEL_44} min-h-11 w-full sm:w-auto`;

  return (
    <Card id="account-wiederherstellung" data-wiederherstellung={stand.art} className={cn("scroll-mt-24", className)}>
      <CardHeader withDivider className="p-4">
        <div className="flex items-center gap-2">
          <LifeBuoy className="h-5 w-5" aria-hidden="true" />
          <CardTitle as="h2">{t("recovery.title")}</CardTitle>
        </div>
        <CardDescription>{t("recovery.description")}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 p-4 pt-3">
        {codes ? (
          <div ref={codesRef} tabIndex={-1} className="space-y-4 focus-visible:outline-none">
            <Hinweis ton="aufgabe" titel={t("recovery.list")}>
              <p>{t("recovery.shownOnce")}</p>
            </Hinweis>
            <ul
              aria-label={t("recovery.list")}
              data-wiederherstellung-codes=""
              className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl border bg-muted/30 p-4 font-mono text-sm sm:grid-cols-2"
            >
              {codes.map((code) => (
                <li key={code} className="select-all whitespace-nowrap">{code}</li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button type="button" variant="outline" className={knopf} onClick={() => void kopieren(codes)}>
                {t("recovery.copy")}
              </Button>
              <Button type="button" variant="outline" className={knopf} onClick={() => herunterladen(codes)}>
                {t("recovery.download")}
              </Button>
              <Button type="button" className={knopf} onClick={fertig}>{t("recovery.done")}</Button>
            </div>
          </div>
        ) : !faktorId ? (
          <p role="status" className="text-sm text-ink-700">{t("recovery.factorRequired")}</p>
        ) : stand.art === "bereit" ? (
          <>
            {stand.offen > 0 ? (
              <p role="status" className="text-sm text-ink-700">
                {t("recovery.open")}: <strong>{stand.offen}</strong>
                {stand.erstelltUm
                  ? ` · ${t("recovery.since", { date: new Date(stand.erstelltUm).toLocaleDateString(sprache === "en" ? "en-GB" : "de-CH") })}`
                  : null}
              </p>
            ) : (
              <Hinweis ton="aufgabe" role="status"><p>{t("recovery.none")}</p></Hinweis>
            )}

            {schritt === "totp" ? (
              <form onSubmit={(ereignis) => void bestaetigenUndErstellen(ereignis)} className="space-y-3">
                <Label htmlFor="wiederherstellung-totp">{t("recovery.totp")}</Label>
                <Input
                  id="wiederherstellung-totp"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  autoFocus
                  value={otp}
                  onChange={(ereignis) => setOtp(ereignis.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="h-11 min-h-11 max-w-[160px] text-center tracking-widest"
                  inputClassName={`${SICHERHEIT_EINGABE_16} text-lg pointer-fine:text-lg`}
                />
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button type="submit" className={knopf} disabled={laeuft || otp.length !== 6}>
                    {laeuft ? t("common.wait") : t("common.confirm")}
                  </Button>
                  <Button type="button" variant="ghost" className={knopf} disabled={laeuft} onClick={() => setSchritt("ruhe")}>
                    {t("common.cancel")}
                  </Button>
                </div>
              </form>
            ) : schritt === "ersetzen" ? (
              <div className="space-y-3">
                <p className="text-sm text-ink-700">{t("recovery.replaceWarning")}</p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button type="button" className={knopf} disabled={laeuft} onClick={() => void erstellen()}>
                    {laeuft ? t("common.wait") : t("recovery.replaceConfirm")}
                  </Button>
                  <Button type="button" variant="ghost" className={knopf} disabled={laeuft} onClick={() => setSchritt("ruhe")}>
                    {t("common.cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant={stand.offen > 0 ? "outline" : "default"}
                className={knopf}
                disabled={laeuft}
                onClick={() => (stand.offen > 0 ? setSchritt("ersetzen") : void erstellen())}
              >
                {laeuft ? t("common.wait") : stand.offen > 0 ? t("recovery.replace") : t("recovery.create")}
              </Button>
            )}
          </>
        ) : stand.art === "fehler" ? (
          <>
            <Hinweis ton="dringend" role="alert"><p>{t("recovery.error")}</p></Hinweis>
            <Button type="button" variant="outline" className={knopf} onClick={() => void standHolen()}>
              {t("common.reload")}
            </Button>
          </>
        ) : (
          <p role="status" className="text-sm text-ink-700">
            {t(stand.art === "laden" ? "recovery.loading" : "recovery.unavailable")}
          </p>
        )}

        {meldung ? (
          <Hinweis ton={meldung.ton} role={meldung.ton === "dringend" ? "alert" : "status"}>
            <p>{t(meldung.schluessel)}</p>
          </Hinweis>
        ) : null}
      </CardContent>
    </Card>
  );
}
