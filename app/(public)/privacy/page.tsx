import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { headers } from 'next/headers'

import PrivacyBeeEinbettung from '@/components/legal/PrivacyBeeEinbettung'
import { Inhaltsverzeichnis, RECHTSLINK, Rechtsabschnitt, Rechtsseite } from '@/components/legal/Rechtsseite'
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

const DIENSTE = {
  stay22: 'Unterkunftssuche mit Stay22',
  booking: 'Unterkünfte und Flüge bei Booking.com',
  travelpayouts: 'Flugsuche mit Travelpayouts',
  omio: 'Verbindungen mit Omio',
  twelvego: 'Verbindungen mit 12Go',
  streckenkarte: 'Streckenkarte und Routen unter «Verbindungen»',
  discovercars: 'Mietwagensuche mit DiscoverCars',
  aktivitaeten: 'Externe Aktivitätenangebote',
  viator: 'Viator',
  getyourguide: 'GetYourGuide',
  unsplash: 'Ortsfotos von Unsplash',
} as const

function Dienst({ id, children }: { id: keyof typeof DIENSTE; children: ReactNode }) {
  return <Rechtsabschnitt id={id} titel={DIENSTE[id]}>{children}</Rechtsabschnitt>
}

export default async function PrivacyPage() {
  const kopf = await headers()
  const einbetten = privacyBeeEinbettungErlaubt({
    hostHeader: kopf.get('host'),
    killSwitch: process.env[PRIVACYBEE_KILL_SWITCH_ENV],
  })

  return (
    <Rechtsseite>
      <PrivacyBeeEinbettung flaeche="datenschutz" einbetten={einbetten} />
      <Inhaltsverzeichnis titel="Eingebundene Dienste" eintraege={Object.entries(DIENSTE).map(([id, titel]) => ({ id, titel }))} />
      <Dienst id="stay22">
        <p>Die Stay22-Karte ist derzeit gesperrt. Erst nach einer eigenen Freigabe, mit gültiger Einwilligung und nach deiner Auswahl von «Suchen» lädt Jetnity die offizielle Stay22-Karte mit Unterkunftsangeboten in einem getrennten Rahmen. Stay22 erhält das öffentliche Reiseziel, gegebenenfalls dessen Koordinaten, An- und Abreise, Anzahl der Erwachsenen, Kinder und Zimmer sowie Sprache, Währung und Partnerkennung. Dabei fallen Verbindungsdaten wie die IP-Adresse an. Stay22 und seine Dienstleister können Cookies oder ähnliche Technologien verwenden. Private Reise-IDs, Namen der Reisenden und Buchungsunterlagen werden dafür nicht übergeben.</p>
        <p>Für die Suche in einer bestimmten Umgebung erhält Stay22 auch den von dir gewählten Ort oder eingegebenen Suchtext sowie die gewählten Suchfilter. Wenn du Reiseorte auf der Karte einblendest, werden deren bekannte Koordinaten und öffentliche oder allgemeine Ortsbezeichnungen übermittelt. Private Notizen und Buchungsreferenzen gehören nicht dazu.</p>
        <p>Bei Änderung der Suchangaben, Ausblenden oder Verlassen der Unterkunftssuche entfernt Jetnity die Einbindung. Bereits übermittelte Angaben werden dadurch nicht zurückgenommen. Fehlt die Einwilligung oder widerrufst du sie, bleibt die Karte gesperrt und ein bereits geladener Rahmen wird entfernt. Die Anzeigeentscheidung wird nicht für spätere Besuche gespeichert. Buchung und Bezahlung erfolgen beim angezeigten Anbieter; eine vermittelte Buchung kann Jetnity eine Provision einbringen.</p>
        <p><a href="https://www.stay22.com/privacy" target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}>Datenschutzhinweise von Stay22</a></p>
      </Dienst>
      <Dienst id="booking">
        <p>Wenn du «Auf Booking.com suchen» wählst, öffnet sich die Partnersuche über CJ. Bei der Unterkunftssuche übergeben wir Reiseziel, gewählte Daten, Erwachsene, Zimmer und Währung. Bei Flügen übergeben wir Flughäfen, Flugtermine, Erwachsene, Reiseklasse, Währung und deine Auswahl zu Direktflügen.</p>
        <p>CJ und Booking.com erhalten eine Partnerkennung, über die eine Buchung Jetnity zugeordnet werden kann. Jetnity kann dafür eine Provision erhalten.</p>
      </Dienst>
      <Dienst id="travelpayouts">
        <p>Auf jetnity.com lädt Jetnity die Travelpayouts-Flugsuche mit gültiger Einwilligung über «Suchen» oder «Aktualisieren» in einem getrennten Rahmen auf einem eigenen Widget-Host. Das Öffnen einer Reise oder des Flugbereichs lädt diese Suche nicht. «Erneut laden» öffnet denselben Suchauftrag nochmals.</p>
        <p>Dabei übergibt Jetnity die gewählten Flughäfen, die Flugtermine, die Anzahl der Reisenden und die Reiseklasse. Zusätzlich gehen technische Suchangaben zu Abflug- und Zielflughäfen an den Widget-Host. Private Reise-IDs, Namen der Reisenden, Budgets, Notizen, gespeicherte Buchungen und Kontodaten werden dafür nicht übergeben.</p>
        <p>Beim Laden des Rahmens und des Anbieter-Widgets fallen technische Verbindungsdaten wie die IP-Adresse an. Der Widget-Host erhält die öffentliche Herkunftsadresse von Jetnity, nicht den vollständigen Seitenpfad. Nach den Datenschutzhinweisen von Travelpayouts zu Widgets und Tools ist die verantwortliche Stelle Go Travel Un Limited, eine Gesellschaft nach dem Recht von Hongkong mit Sitz in Causeway Bay, Hongkong, die unter dem Namen Travelpayouts auftritt. Dieselben Hinweise beschreiben beim Laden eines Widgets die Verarbeitung von IP-Adresse, Browserangaben, Seitenadresse, Widget-Einstellungen und der Partnerkennung, über die eine vermittelte Buchung dem Website-Betreiber zugeordnet werden kann. Travelpayouts und die angezeigten Reiseanbieter können Cookies oder ähnliche Technologien verwenden. Buchung und Bezahlung erfolgen beim angezeigten Anbieter. Eine vermittelte Buchung kann Jetnity eine Provision einbringen.</p>
        <p>Dieselben Anbieterhinweise nennen Speicherkriterien für technische Daten sowie für Klick- und Buchungsdaten und mögliche Speicherorte in der Europäischen Union und in anderen Ländern ausserhalb des Europäischen Wirtschaftsraums. Diese Angaben sind Anbieteraussagen. Jetnity hat die tatsächlichen Verarbeitungsorte, die tatsächliche Aufbewahrungsdauer und die in dieser Einbettung gesetzten Cookies nicht unabhängig gemessen.</p>
        <p>Eine Änderung der Suchangaben lädt den Rahmen erst nach «Aktualisieren» neu. Ein Wechsel in einen anderen Suchbereich blendet die Flugsuche aus; ein bereits geladener Rahmen kann dabei bestehen bleiben. Das Verlassen der Reise entfernt die Einbindung. Bereits übermittelte Angaben werden dadurch nicht zurückgenommen.</p>
        <p>Das Öffnen der Flugsuche gilt nicht als Datenschutzeinwilligung und bedeutet nicht, dass eine Einwilligung bereits erteilt wurde. Ohne eine aktuell gültige Einwilligung lädt Jetnity den Travelpayouts-Rahmen nicht und stellt keine Anfrage an den Anbieter. Fehlt die Einwilligungsprüfung, ist sie ungültig oder wurde die Einwilligung widerrufen, bleibt die Einbettung gesperrt. Ein Widerruf entfernt einen bereits geladenen Rahmen unverzüglich. Erneutes Laden erfolgt nur nach gültiger Einwilligung und einer bewussten Suchaktion wie «Suchen», «Aktualisieren» oder «Erneut laden». Die offiziellen Datenschutz-Einstellungen erscheinen nur, wenn diese Funktion tatsächlich verfügbar ist.</p>
        <p>Auf jetnity.com verwaltet das Cookie-Banner von PrivacyBee deine Auswahl. Über «Datenschutz-Einstellungen» in der Fusszeile oder bei der Flugsuche lässt sich die Einwilligung ändern oder widerrufen. Bereits erfolgte Übertragungen werden durch das Entfernen des Rahmens nicht rückgängig gemacht.</p>
        <p>Für den eingebetteten Vergleich verlangt Jetnity die ausdrückliche Zustimmung zu allen fünf optionalen Kategorien von PrivacyBee. Dazu gehören Analyse (ANALYTICS_STORAGE), Werbespeicherung (AD_STORAGE), Nutzerdaten für Werbung (AD_USER_DATA), personalisierte Werbung (AD_PERSONALIZATION) und Personalisierung (PERSONALIZATION_STORAGE). Bei Ablehnung bleiben die Eingabemaske und die separate Suche über Booking.com verfügbar.</p>
        <p><a href="https://support.travelpayouts.com/hc/en-us/articles/42058019787794-Travelpayouts-Tools-Privacy-Policy" target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}>Datenschutzhinweise von Travelpayouts zu Widgets und Tools</a></p>
      </Dienst>
      <Dienst id="omio">
        <p>Beim Öffnen der Verbindungssuche lädt dein Browser das Ortsverzeichnis von Jetnity. Für den Vergleich fragt er bei Jetnity die Kennungen von Start und Ziel ab. Die Werte stammen aus dem Schweizer Omio-Katalog. Dafür nehmen wir keinen Kontakt mit Omio auf.</p>
        <p>Merkst du dir ein Verkehrsmittel, speichert Jetnity die Auswahl mit Strecke und Datum unter der betreffenden Reise in diesem Browser. Du kannst sie über das Herz wieder entfernen. Die Auswahl wird nicht mit anderen Geräten synchronisiert.</p>
        <p>Der Link öffnet die Omio-Startseite ohne Partnerkennung oder Weiterleitung über Impact. Du gibst die Suchdaten dort selbst ein. Beim Öffnen erhält Omio technische Daten wie deine IP-Adresse und kann eigene Cookies setzen.</p>
      </Dienst>
      <Dienst id="twelvego">
        <p>Jetnity ordnet ausgewählte Orte der Reise lokal zu. Wir rufen keinen Fahrplan von 12Go ab. Erst wenn du den Link öffnest, erhält 12Go technische Daten wie deine IP-Adresse. Bei einer verknüpften Strecke enthält der Link die beiden Zielregionen und die Währung CHF. Reisedatum, Personenzahl, Namen und interne Reise-IDs werden nicht übermittelt.</p>
        <p>Die allgemeine Suche ist ohne Marketing-Einwilligung erreichbar. Die Vermittlung ist derzeit gesperrt. Nur bei freigeschalteter Vermittlung und ausdrücklicher Marketing-Einwilligung kann der Link beim Öffnen eine öffentliche Partnerkennung und eine feste Kennung für den Bereich Verbindungen enthalten. So kann 12Go eine Buchung Jetnity zuordnen und Jetnity eine Provision erhalten. Ein Widerruf gilt für weitere Aufrufe. Auf der Seite von 12Go können eigene Cookies eingesetzt werden.</p>
      </Dienst>
      <Dienst id="streckenkarte">
        <p>
          Die Streckenkarte von OpenStreetMap ist derzeit nicht freigeschaltet. Nach der Freischaltung lädt dein Browser
          Kartenkacheln nur, wenn du «Karte anzeigen» wählst und Jetnity deine ausdrückliche Einwilligung in alle optionalen Kategorien
          bestätigen kann. Dazu müssen die Koordinaten beider Orte vorliegen. OpenStreetMap erhält dabei deine IP-Adresse
          und erfährt, welchen Kartenausschnitt du in welcher Zoomstufe ansiehst. Bei einem Widerruf entfernt Jetnity die Karte.
        </p>
        <p>
          Den Link «Route in Google Maps» kannst du auch ohne Marketing-Einwilligung nutzen.
          Erst wenn du den Link öffnest, erhält Google deine IP-Adresse sowie Start und Ziel.
          Für jeden Ort übergibt Jetnity die Koordinaten, sofern sie vorliegen, sonst den Ortsnamen.
        </p>
      </Dienst>
      <Dienst id="discovercars">
        <p>
          Das offizielle Suchformular von DiscoverCars ist derzeit gesperrt. Nach einer separaten Freigabe wird es erst geladen, wenn du «Suchformular laden» wählst und die erforderliche Einwilligung vorliegt.
          Es läuft auf der Anbieter-Domain in einem getrennten Rahmen. Dabei erhält DiscoverCars Verbindungsdaten wie die IP-Adresse,
          die öffentliche Herkunftsadresse von Jetnity, die Partnerkennung sowie Deutsch und CHF als Anzeigeeinstellungen.
          DiscoverCars kann Cookies oder ähnliche Technologien einsetzen. Gespeicherte Reiseinhalte, Reise-IDs und Teilnehmerangaben
          übermittelt Jetnity dafür nicht. Angaben im Formular gibst du direkt bei DiscoverCars ein.
          Fahrzeugangebote, Mietbedingungen, Buchung und Bezahlung öffnen bei DiscoverCars.
        </p>
        <p>
          Ausblenden, Reisewechsel oder Verlassen des Mietwagenbereichs beendet die Einbindung. Bereits erfolgte Übertragungen werden
          dadurch nicht rückgängig gemacht. Vorhandene Ablehnungen oder Widerrufe in den Datenschutzeinstellungen werden respektiert.
          Die Anzeigeentscheidung wird nicht für andere Reisen oder spätere Besuche gespeichert. Bei einer vermittelten Buchung kann Jetnity eine Provision erhalten.
        </p>
        <p>
          <a href="https://www.discovercars.com/de/privacy" target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}>Datenschutzhinweise von DiscoverCars</a>
        </p>
      </Dienst>
      <Dienst id="aktivitaeten">
        <p>
          Jetnity kann offizielle Widgets von Viator und GetYourGuide für das bestätigte Reiseziel anzeigen.
          Diese Widgets sind derzeit gesperrt. Nach einer eigenen Freigabe laden sie beim Öffnen des Aktivitätenbereichs nur mit gültiger Einwilligung und nur, wenn du sie nicht ausgeblendet hast.
          Das Öffnen einer Reise oder der Aktivitäten gilt nicht als Datenschutzeinwilligung. Eine Ablehnung verhindert das Laden. Ein Widerruf entfernt bereits geladene Widgets.
          Beim Laden erhalten die Anbieter technisch notwendige Verbindungsdaten, beispielsweise die IP-Adresse.
          Ausblenden beendet die weitere Einbindung, macht bereits erfolgte Übertragungen aber nicht rückgängig.
          Die Anzeigepräferenz «Ausblenden» wird für die aktuelle Browsersitzung gespeichert und erteilt keine Zustimmung.
        </p>
      </Dienst>
      <Dienst id="viator">
        <p>
          Das Viator-Widget wird in einem getrennten Rahmen geladen. Jetnity übergibt den bestätigten öffentlichen Zielnamen sowie Deutsch und CHF als Anzeigeeinstellungen.
          Private Reisebezeichnungen, Reisedaten und Teilnehmerangaben werden dafür nicht übergeben. Buchung und Bezahlung erfolgen bei Viator.
        </p>
        <p>
          <a href="https://www.viator.com/support/privacyPolicy" target="_blank" rel="noopener noreferrer"
            className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}>Datenschutzhinweise von Viator</a>
        </p>
      </Dienst>
      <Dienst id="getyourguide">
        <p>
          Jetnity lädt das offizielle Aktivitäten-Widget und den Integration Analyzer von GetYourGuide in einem getrennten Rahmen. Der Analyzer dient GetYourGuide zur Auswertung der Einbindung und ihrer Nutzung. Dabei entsteht eine Verbindung zu GetYourGuide. Jetnity übergibt dafür den bestätigten öffentlichen Ortsnamen und das Land, keine privaten Reisedaten. Buchung und Bezahlung erfolgen bei GetYourGuide.
        </p>
        <p>
          <a
            href="https://www.getyourguide.com/c/privacy-policy"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}
          >
            Datenschutzhinweise von GetYourGuide
          </a>
        </p>
      </Dienst>
      <Dienst id="unsplash">
        <p>
          Damit du einen Eindruck von deinem Reiseziel erhältst, setzen wir nach Freischaltung der Funktion auf Jetnity Ortsfotos des Bilderdienstes Unsplash Inc. ein.
        </p>
        <h3 lang="de" className="pt-2 text-subtitle text-foreground [hyphens:auto]">Einbindung der Bilder</h3>
        <p>
          Die Fotos werden direkt von images.unsplash.com geladen. Dabei erhält der Anbieter technisch bedingt deine IP-Adresse, Informationen zu deinem Browser, den Zeitpunkt des Abrufs und Angaben zum aufgerufenen Foto.
        </p>
        <p>
          Die Adresse der Jetnity-Seite wird beim Bildabruf nicht als Referrer weitergegeben.
        </p>
        <h3 lang="de" className="pt-2 text-subtitle text-foreground [hyphens:auto]">Fotosuche und Bildverwendung</h3>
        <p>
          Die Suche nach passenden Ortsfotos erfolgt über unsere Server anhand öffentlicher Ortsnamen und Länder. Dabei übermitteln wir keine Namen, E-Mail-Adressen, Kontokennungen oder vollständigen Reisepläne.
        </p>
        <p>
          Bei einer meldepflichtigen Bildverwendung übermitteln unsere Server die Fotokennung und die erforderlichen technischen Angaben an Unsplash.
        </p>
        <p>
          Um mehrfache Meldungen zu vermeiden, speichert Jetnity die Kennungen bereits gemeldeter Fotos vorübergehend im Sitzungsspeicher deines Browsers.
        </p>
        <h3 lang="de" className="pt-2 text-subtitle text-foreground [hyphens:auto]">Bildinteraktionen</h3>
        <p>
          Unsplash kann Bildaufrufe und weitere Bildinteraktionen erfassen. Diese Informationen können zur Verbesserung des Angebots, für Forschungszwecke und zur Überprüfung der Einhaltung der Nutzungsbedingungen verwendet werden. Dabei können technische Kennungen mit IP-Adressen verknüpft werden.
        </p>
        <h3 lang="de" className="pt-2 text-subtitle text-foreground [hyphens:auto]">Zweck der Datenbearbeitung</h3>
        <p>
          Unser Interesse an der Einbindung von Ortsfotos liegt in einer anschaulichen, verständlichen und nutzerfreundlichen Reiseplanung. Die unmittelbare Darstellung der Bilder ist ohne vorgängige Einwilligung vorgesehen.
        </p>
        <h3 lang="de" className="pt-2 text-subtitle text-foreground [hyphens:auto]">Datenbearbeitung im Ausland</h3>
        <p>
          Unsplash Inc. ist ein kanadisches Unternehmen mit Sitz in Kanada.
        </p>
        <p>
          Gemäss seiner Datenschutzerklärung kann Unsplash personenbezogene Daten auch ausserhalb deines Wohnsitzlandes bearbeiten und weitere Dienstleister einsetzen. In diesen Ländern können andere Datenschutzbestimmungen gelten.
        </p>
        <p>
          Weitere Informationen zur Datenbearbeitung, zu internationalen Datenübermittlungen, zur Aufbewahrung und zu deinen Datenschutzrechten findest du in der Datenschutzerklärung von Unsplash:
        </p>
        <p>
          <a
            href="https://unsplash.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}
          >
            https://unsplash.com/privacy
          </a>
        </p>
      </Dienst>
    </Rechtsseite>
  )
}
