import type { Metadata } from 'next'
import { headers } from 'next/headers'

import PrivacyBeeEinbettung from '@/components/legal/PrivacyBeeEinbettung'
import {
  PRIVACYBEE_KILL_SWITCH_ENV,
  privacyBeeEinbettungErlaubt,
} from '@/lib/legal/privacybee-vertrag'
import { KANONISCHE_PUBLIC_ORIGIN } from '@/lib/seo/oeffentlicher-origin'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata: Metadata = {
  title: 'Datenschutzerklärung',
  description: 'Datenschutzerklärung für jetnity.com, bereitgestellt von PrivacyBee.',
  alternates: { canonical: `${KANONISCHE_PUBLIC_ORIGIN}/privacy` },
  robots: { index: false, follow: false },
}

export default async function PrivacyPage() {
  const kopf = await headers()
  const einbetten = privacyBeeEinbettungErlaubt({
    hostHeader: kopf.get('host'),
    killSwitch: process.env[PRIVACYBEE_KILL_SWITCH_ENV],
  })

  return (
    <main className="px-5 text-foreground sm:px-8">
      <article className="mx-auto w-full max-w-3xl py-12 text-body sm:py-16">
        <p className="mb-1 text-kicker uppercase text-muted-foreground">Rechtliches</p>
        <PrivacyBeeEinbettung flaeche="datenschutz" einbetten={einbetten} />
        <section aria-label="Stay22" className="mt-10 border-t border-border pt-6 text-body text-muted-foreground">
          <h2 className="text-title text-foreground">Unterkunftssuche mit Stay22</h2>
          <p className="mt-3">Wenn du in der Unterkunftssuche „Suchen“ wählst, lädt Jetnity die offizielle Stay22-Karte mit Unterkunftsangeboten in einem getrennten Rahmen. Stay22 erhält das öffentliche Reiseziel, gegebenenfalls dessen Koordinaten, An- und Abreise, Anzahl der Erwachsenen, Kinder und Zimmer sowie Sprache, Währung und Partnerkennung. Dabei fallen Verbindungsdaten wie die IP-Adresse an. Stay22 und seine Dienstleister können Cookies oder ähnliche Technologien verwenden. Private Reise-IDs, Namen der Reisenden und Buchungsunterlagen werden dafür nicht übergeben.</p>
          <p className="mt-3">Für die Suche in einer bestimmten Umgebung erhält Stay22 auch den von dir gewählten Ort oder eingegebenen Suchtext sowie die gewählten Suchfilter. Wenn du Reiseorte auf der Karte einblendest, werden deren bekannte Koordinaten und öffentliche oder allgemeine Ortsbezeichnungen übermittelt. Private Notizen und Buchungsreferenzen gehören nicht dazu.</p>
          <p className="mt-3">Bei Änderung der Suchangaben, Ausblenden oder Verlassen der Unterkunftssuche entfernt Jetnity die Einbindung. Bereits übermittelte Angaben werden dadurch nicht zurückgenommen. Vorhandene Ablehnungen oder Widerrufe in den Datenschutzeinstellungen werden respektiert. Die Anzeigeentscheidung wird nicht für spätere Besuche gespeichert. Buchung und Bezahlung erfolgen beim angezeigten Anbieter; eine vermittelte Buchung kann Jetnity eine Provision einbringen.</p>
          <p className="mt-3"><a href="https://www.stay22.com/privacy" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Datenschutzhinweise von Stay22</a></p>
        </section>
        <section aria-label="Booking.com" className="mt-10 border-t border-border pt-6 text-body text-muted-foreground">
          <h2 className="text-title text-foreground">Unterkünfte und Flüge bei Booking.com</h2>
          <p className="mt-3">Wenn du «Auf Booking.com suchen» wählst, öffnet sich die Partnersuche über CJ. Bei der Unterkunftssuche übergeben wir Reiseziel, gewählte Daten, Erwachsene, Zimmer und Währung. Bei Flügen übergeben wir Flughäfen, Flugtermine, Erwachsene, Reiseklasse, Währung und deine Auswahl zu Direktflügen.</p>
          <p className="mt-3">CJ und Booking.com erhalten eine Partnerkennung, über die eine Buchung Jetnity zugeordnet werden kann. Jetnity kann dafür eine Provision erhalten.</p>
        </section>
        <section aria-label="Omio" className="mt-10 border-t border-border pt-6 text-body text-muted-foreground">
          <h2 className="text-title text-foreground">Verbindungen mit Omio</h2>
          <p className="mt-3">Jetnity vergleicht Streckenwerte aus dem Schweizer Omio-Katalog. Vormerkungen liegen im jeweiligen Browser. Beim Öffnen eines Partnerlinks erhalten Impact und Omio Start, Ziel, Reisedatum, gegebenenfalls das Verkehrsmittel sowie Sprache, Währung und Partnerkennung. Eine vermittelte Buchung kann Jetnity eine Provision einbringen.</p>
          <p className="mt-3">Die Kartenübersicht nutzt OpenStreetMap. Google Maps lädt beim Auswählen der Google-Ansicht den gewählten Standort. Beim Laden von Karten fallen beim Kartendienst Verbindungsdaten wie die IP-Adresse an. Über „Route öffnen“ übergibst du Start und Ziel an Google Maps.</p>
        </section>
        <section aria-label="DiscoverCars" className="mt-10 border-t border-border pt-6 text-body text-muted-foreground">
          <h2 className="text-title text-foreground">Mietwagensuche mit DiscoverCars</h2>
          <p className="mt-3">
            Das offizielle Suchformular von DiscoverCars wird erst geladen, wenn du „Suchformular laden“ wählst.
            Es läuft auf der Anbieter-Domain in einem getrennten Rahmen. Dabei erhält DiscoverCars Verbindungsdaten wie die IP-Adresse,
            die öffentliche Herkunftsadresse von Jetnity, die Partnerkennung sowie Deutsch und CHF als Anzeigeeinstellungen.
            DiscoverCars kann Cookies oder ähnliche Technologien einsetzen. Gespeicherte Reiseinhalte, Reise-IDs und Teilnehmerangaben
            übermittelt Jetnity dafür nicht. Angaben im Formular gibst du direkt bei DiscoverCars ein.
            Fahrzeugangebote, Mietbedingungen, Buchung und Bezahlung öffnen bei DiscoverCars.
          </p>
          <p className="mt-3">
            Ausblenden, Reisewechsel oder Verlassen des Mietwagenbereichs beendet die Einbindung. Bereits erfolgte Übertragungen werden
            dadurch nicht rückgängig gemacht. Vorhandene Ablehnungen oder Widerrufe in den Datenschutzeinstellungen werden respektiert.
            Die Anzeigeentscheidung wird nicht für andere Reisen oder spätere Besuche gespeichert. Bei einer vermittelten Buchung kann Jetnity eine Provision erhalten.
          </p>
          <p className="mt-3">
            <a href="https://www.discovercars.com/de/privacy" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Datenschutzhinweise von DiscoverCars</a>
          </p>
        </section>
        <section aria-label="Aktivitätenangebote" className="mt-10 border-t border-border pt-6 text-body text-muted-foreground">
          <h2 className="text-title text-foreground">Externe Aktivitätenangebote</h2>
          <p className="mt-3">
            Jetnity kann offizielle Widgets von Viator und GetYourGuide für das bestätigte Reiseziel anzeigen.
            Beim Öffnen des Aktivitätenbereichs werden Angebote zum ausgewählten Ziel automatisch geladen, sofern sie nicht ausgeblendet sind.
            Das Öffnen einer Reise oder der Aktivitäten gilt nicht als Datenschutzeinwilligung. Bereits über die Datenschutzeinstellungen erfasste Ablehnungen oder Widerrufe verhindern das weitere Laden.
            Beim Laden erhalten die Anbieter technisch notwendige Verbindungsdaten, beispielsweise die IP-Adresse.
            Ausblenden beendet die weitere Einbindung, macht bereits erfolgte Übertragungen aber nicht rückgängig.
            Die Anzeigepräferenz „Ausblenden“ wird für die aktuelle Browsersitzung gespeichert und erteilt keine Zustimmung.
          </p>
        </section>
        <section aria-label="Viator" className="mt-10 border-t border-border pt-6 text-body text-muted-foreground">
          <h2 className="text-title text-foreground">Viator</h2>
          <p className="mt-3">
            Das Viator-Widget wird in einem getrennten Rahmen geladen. Jetnity übergibt den bestätigten öffentlichen Zielnamen sowie Deutsch und CHF als Anzeigeeinstellungen.
            Private Reisebezeichnungen, Reisedaten und Teilnehmerangaben werden dafür nicht übergeben. Buchung und Bezahlung erfolgen bei Viator.
          </p>
          <p className="mt-3">
            <a href="https://www.viator.com/support/privacyPolicy" target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Datenschutzhinweise von Viator</a>
          </p>
        </section>
        <section aria-label="GetYourGuide" className="mt-10 border-t border-border pt-6 text-body text-muted-foreground">
          <h2 className="text-title text-foreground">GetYourGuide</h2>
          <p className="mt-3">
            Jetnity lädt das offizielle Aktivitäten-Widget und den Integration Analyzer von GetYourGuide in einem getrennten Rahmen. Der Analyzer dient GetYourGuide zur Auswertung der Einbindung und ihrer Nutzung. Dabei entsteht eine Verbindung zu GetYourGuide. Jetnity übergibt dafür den bestätigten öffentlichen Ortsnamen und das Land, keine privaten Reisedaten. Buchung und Bezahlung erfolgen bei GetYourGuide.
          </p>
          <p className="mt-3">
            <a
              href="https://www.getyourguide.com/c/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Datenschutzhinweise von GetYourGuide
            </a>
          </p>
        </section>
        <section aria-label="Ortsfotos von Unsplash" className="mt-10 border-t border-border pt-6 text-body text-muted-foreground">
          <h2 lang="de" className="text-title text-foreground [hyphens:auto] [overflow-wrap:anywhere]">Ortsfotos von Unsplash</h2>
          <p className="mt-3">
            Damit du einen Eindruck von deinem Reiseziel erhältst, setzen wir nach Freischaltung der Funktion auf Jetnity Ortsfotos des Bilderdienstes Unsplash Inc. ein.
          </p>
          <h3 lang="de" className="mt-6 text-subtitle text-foreground [hyphens:auto] [overflow-wrap:anywhere]">Einbindung der Bilder</h3>
          <p className="mt-3">
            Die Fotos werden direkt von images.unsplash.com geladen. Dabei erhält der Anbieter technisch bedingt deine IP-Adresse, Informationen zu deinem Browser, den Zeitpunkt des Abrufs und Angaben zum aufgerufenen Foto.
          </p>
          <p className="mt-3">
            Die Adresse der Jetnity-Seite wird beim Bildabruf nicht als Referrer weitergegeben.
          </p>
          <h3 lang="de" className="mt-6 text-subtitle text-foreground [hyphens:auto] [overflow-wrap:anywhere]">Fotosuche und Bildverwendung</h3>
          <p className="mt-3">
            Die Suche nach passenden Ortsfotos erfolgt über unsere Server anhand öffentlicher Ortsnamen und Länder. Dabei übermitteln wir keine Namen, E-Mail-Adressen, Kontokennungen oder vollständigen Reisepläne.
          </p>
          <p className="mt-3">
            Bei einer meldepflichtigen Bildverwendung übermitteln unsere Server die Fotokennung und die erforderlichen technischen Angaben an Unsplash.
          </p>
          <p className="mt-3">
            Um mehrfache Meldungen zu vermeiden, speichert Jetnity die Kennungen bereits gemeldeter Fotos vorübergehend im Sitzungsspeicher deines Browsers.
          </p>
          <h3 lang="de" className="mt-6 text-subtitle text-foreground [hyphens:auto] [overflow-wrap:anywhere]">Bildinteraktionen</h3>
          <p className="mt-3">
            Unsplash kann Bildaufrufe und weitere Bildinteraktionen erfassen. Diese Informationen können zur Verbesserung des Angebots, für Forschungszwecke und zur Überprüfung der Einhaltung der Nutzungsbedingungen verwendet werden. Dabei können technische Kennungen mit IP-Adressen verknüpft werden.
          </p>
          <h3 lang="de" className="mt-6 text-subtitle text-foreground [hyphens:auto] [overflow-wrap:anywhere]">Zweck der Datenbearbeitung</h3>
          <p className="mt-3">
            Unser Interesse an der Einbindung von Ortsfotos liegt in einer anschaulichen, verständlichen und nutzerfreundlichen Reiseplanung. Die unmittelbare Darstellung der Bilder ist ohne vorgängige Einwilligung vorgesehen.
          </p>
          <h3 lang="de" className="mt-6 text-subtitle text-foreground [hyphens:auto] [overflow-wrap:anywhere]">Datenbearbeitung im Ausland</h3>
          <p className="mt-3">
            Unsplash Inc. ist ein kanadisches Unternehmen mit Sitz in Kanada.
          </p>
          <p className="mt-3">
            Gemäss seiner Datenschutzerklärung kann Unsplash personenbezogene Daten auch ausserhalb deines Wohnsitzlandes bearbeiten und weitere Dienstleister einsetzen. In diesen Ländern können andere Datenschutzbestimmungen gelten.
          </p>
          <p className="mt-3">
            Weitere Informationen zur Datenbearbeitung, zu internationalen Datenübermittlungen, zur Aufbewahrung und zu deinen Datenschutzrechten findest du in der Datenschutzerklärung von Unsplash:
          </p>
          <p className="mt-3">
            <a
              href="https://unsplash.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 max-w-full items-center font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 [overflow-wrap:anywhere] hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              https://unsplash.com/privacy
            </a>
          </p>
        </section>
      </article>
    </main>
  )
}
