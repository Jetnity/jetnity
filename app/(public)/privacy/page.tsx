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
  reisekarte: 'Reisekarte mit Google Maps',
  reisewetter: 'Reisewetter mit OpenWeather',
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
      <Inhaltsverzeichnis titel="Dienste und externe Links" eintraege={Object.entries(DIENSTE).map(([id, titel]) => ({ id, titel }))} />
      <p>Vercel stellt die Website bereit. Supabase unterstützt die Anmeldung und die Speicherung deiner Reise. PrivacyBee stellt die Datenschutzhinweise bereit und verwaltet die Einwilligungen im Cookie-Banner. Diese Grundfunktionen geben keine optionalen Dienste frei.</p>
      <p>Du kannst deine Reise ohne optionale Cookies planen und Einträge selbst erfassen. Deine Wahl im Cookie-Banner gilt für die dort freigegebenen Einbindungen. Über die Reisekarte und das Reisewetter entscheidest du separat direkt an der jeweiligen Funktion. Eine Änderung im Banner ändert diese beiden Entscheidungen nicht. Sie gelten nur für die geöffnete Ansicht und werden weder in einem Cookie noch in deinem Konto gespeichert. Ein Widerruf entfernt die Einbindung und stoppt weitere Anfragen. Schon übermittelte Daten und externe Seiten, die du selbst geöffnet hast, bleiben davon unberührt.</p>
      <Dienst id="stay22">
        <p>Die Stay22-Karte ist derzeit gesperrt. Erst nach einer eigenen Freigabe, mit ausdrücklicher Einwilligung in Marketing und alle weiteren optionalen Kategorien sowie nach deiner Auswahl von «Suchen» lädt Jetnity die offizielle Stay22-Karte mit Unterkunftsangeboten in einem getrennten Rahmen. Stay22 erhält das öffentliche Reiseziel, gegebenenfalls dessen Koordinaten, An- und Abreise, Anzahl der Erwachsenen, Kinder und Zimmer sowie Sprache, Währung und Partnerkennung. Dabei fallen Verbindungsdaten wie die IP-Adresse an. Stay22 und seine Dienstleister können Cookies oder ähnliche Technologien verwenden. Private Reise-IDs, Namen der Reisenden und Buchungsunterlagen werden dafür nicht übergeben.</p>
        <p>Für die Suche in einer bestimmten Umgebung erhält Stay22 auch den von dir gewählten Ort oder eingegebenen Suchtext sowie die gewählten Suchfilter. Wenn du Reiseorte auf der Karte einblendest, werden deren bekannte Koordinaten und öffentliche oder allgemeine Ortsbezeichnungen übermittelt. Private Notizen und Buchungsreferenzen gehören nicht dazu.</p>
        <p>Bei Änderung der Suchangaben, Ausblenden oder Verlassen der Unterkunftssuche entfernt Jetnity die Einbindung. Bereits übermittelte Angaben werden dadurch nicht zurückgenommen. Fehlt die Einwilligung oder widerrufst du sie, bleibt die Karte gesperrt und ein bereits geladener Rahmen wird entfernt. Die Anzeigeentscheidung wird nicht für spätere Besuche gespeichert. Buchung und Bezahlung erfolgen beim angezeigten Anbieter; eine vermittelte Buchung kann Jetnity eine Provision einbringen.</p>
        <p><a href="https://www.stay22.com/privacy" target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}>Datenschutzhinweise von Stay22</a></p>
      </Dienst>
      <Dienst id="reisekarte">
        <p>Mit «Karte laden» gibst du unabhängig von deiner Bannerwahl deine Zustimmung zur interaktiven Reisekarte. Erst dann lädt dein Browser Google Maps. Google erhält deine IP-Adresse, Browserdaten und den Kartenausschnitt. Die Karte zeigt die Positionen deiner Reiseorte. Mit «Kartenzustimmung widerrufen» entfernst du die Karte. Beim Widerruf oder Schliessen der Kartenansicht endet der Datenaustausch.</p>
        <p>Die zusätzliche Routenabfrage ist derzeit gesperrt. Nach einer gesonderten Freigabe würde Jetnity erst mit «Weg anzeigen» über den eigenen Server eine Route bei Google abfragen. Dabei werden die Koordinaten von Start und Ziel und die gewählte Fortbewegungsart übermittelt. Ohne Einwilligung kannst du deine Reiseorte weiter im Plan bearbeiten.</p>
        <p><a href="https://policies.google.com/privacy?hl=de" target="_blank" rel="noopener noreferrer" className={RECHTSLINK}>Datenschutz bei Google</a></p>
      </Dienst>
      <Dienst id="reisewetter">
        <p>Mit «Wetter laden» gibst du unabhängig von deiner Bannerwahl deine Zustimmung zum Reisewetter für den angezeigten Ort. Die Abfrage erfordert eine Anmeldung und ist begrenzt. Mit «Wetterzustimmung widerrufen» kannst du die Abfrage jederzeit beenden.</p>
        <p>Dabei fragt dein Browser ausschliesslich Jetnity. Unser Server übermittelt bei Bedarf die auf zwei Dezimalstellen gerundeten Ortskoordinaten an OpenWeather. Beim Widerruf enden die Wetteranzeige und die automatischen Aktualisierungen.</p>
        <p><a href="https://openweather.co.uk/privacy-policy" target="_blank" rel="noopener noreferrer" className={RECHTSLINK}>Datenschutz bei OpenWeather</a></p>
      </Dienst>
      <Dienst id="travelpayouts">
        <p>Auf jetnity.com lädt Jetnity die Travelpayouts-Flugsuche mit gültiger Einwilligung über «Suchen» oder «Aktualisieren» in einem getrennten Rahmen auf einem eigenen Widget-Host. Das Öffnen einer Reise oder des Flugbereichs lädt diese Suche nicht. «Erneut laden» öffnet denselben Suchauftrag nochmals.</p>
        <p>Dabei übergibt Jetnity die gewählten Flughäfen, die Flugtermine, die Anzahl der Reisenden und die Reiseklasse. Zusätzlich gehen technische Suchangaben zu Abflug- und Zielflughäfen an den Widget-Host. Private Reise-IDs, Namen der Reisenden, Budgets, Notizen, gespeicherte Buchungen und Kontodaten werden dafür nicht übergeben.</p>
        <p>Beim Laden des Rahmens und des Anbieter-Widgets fallen technische Verbindungsdaten wie die IP-Adresse an. Der Widget-Host erhält die öffentliche Herkunftsadresse von Jetnity, nicht den vollständigen Seitenpfad. Nach den Datenschutzhinweisen von Travelpayouts zu Widgets und Tools ist die verantwortliche Stelle Go Travel Un Limited, eine Gesellschaft nach dem Recht von Hongkong mit Sitz in Causeway Bay, Hongkong, die unter dem Namen Travelpayouts auftritt. Dieselben Hinweise beschreiben beim Laden eines Widgets die Verarbeitung von IP-Adresse, Browserangaben, Seitenadresse, Widget-Einstellungen und der Partnerkennung, über die eine vermittelte Buchung dem Website-Betreiber zugeordnet werden kann. Travelpayouts und die angezeigten Reiseanbieter können Cookies oder ähnliche Technologien verwenden. Buchung und Bezahlung erfolgen beim angezeigten Anbieter. Eine vermittelte Buchung kann Jetnity eine Provision einbringen.</p>
        <p>Dieselben Anbieterhinweise nennen Speicherkriterien für technische Daten sowie für Klick- und Buchungsdaten und mögliche Speicherorte in der Europäischen Union und in anderen Ländern ausserhalb des Europäischen Wirtschaftsraums. Diese Angaben sind Anbieteraussagen. Jetnity hat die tatsächlichen Verarbeitungsorte, die tatsächliche Aufbewahrungsdauer und die in dieser Einbettung gesetzten Cookies nicht unabhängig gemessen.</p>
        <p>Eine Änderung der Suchangaben lädt den Rahmen erst nach «Aktualisieren» neu. Ein Wechsel in einen anderen Suchbereich blendet die Flugsuche aus; ein bereits geladener Rahmen kann dabei bestehen bleiben. Das Verlassen der Reise entfernt die Einbindung. Bereits übermittelte Angaben werden dadurch nicht zurückgenommen.</p>
        <p>Das Öffnen der Flugsuche gilt nicht als Datenschutzeinwilligung und bedeutet nicht, dass eine Einwilligung bereits erteilt wurde. Ohne eine aktuell gültige Einwilligung lädt Jetnity den Travelpayouts-Rahmen nicht und stellt keine Anfrage an den Anbieter. Fehlt die Einwilligungsprüfung, ist sie ungültig oder wurde die Einwilligung widerrufen, bleibt die Einbettung gesperrt. Ein Widerruf entfernt einen bereits geladenen Rahmen unverzüglich. Erneutes Laden erfolgt nur nach gültiger Einwilligung und einer bewussten Suchaktion wie «Suchen», «Aktualisieren» oder «Erneut laden». Die offiziellen Datenschutz-Einstellungen erscheinen nur, wenn diese Funktion tatsächlich verfügbar ist.</p>
        <p>Auf jetnity.com verwaltet das Cookie-Banner von PrivacyBee deine Auswahl. Über «Datenschutzeinstellungen öffnen» bei der Flugsuche oder «Datenschutz-Einstellungen» in der Fusszeile lässt sich die Einwilligung ändern oder widerrufen. Bereits erfolgte Übertragungen werden durch das Entfernen des Rahmens nicht rückgängig gemacht.</p>
        <p>Travelpayouts gehört im Dienstverzeichnis zu Marketing. Für den eingebetteten Vergleich verlangt Jetnity die ausdrückliche Zustimmung zu allen fünf optionalen Kategorien von PrivacyBee. Dazu gehören Analyse (ANALYTICS_STORAGE), Werbespeicherung (AD_STORAGE), Nutzerdaten für Werbung (AD_USER_DATA), personalisierte Werbung (AD_PERSONALIZATION) und Personalisierung (PERSONALIZATION_STORAGE). Bei Ablehnung kannst du die Eingabemaske nutzen und Flüge selbst in den Reiseplan eintragen.</p>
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
          Über den allgemeinen Link kannst du DiscoverCars selbst öffnen. Der Link enthält keine Partnerkennung und keine Reisedaten. Beim Öffnen erhält DiscoverCars technische Daten wie deine IP-Adresse und kann eigene Cookies setzen. Du kannst Mietwagen auch selbst eintragen.
        </p>
        <p>
          Das externe Suchformular und die direkte Anbietersuche über unsere Server sind derzeit gesperrt. Eine spätere Freigabe erfordert auch eine Marketing-Einwilligung. Für eine spätere Suche wären Stationen, Mietzeit, Alter, Wohnsitzland und Währung vorgesehen. Ein externes Formular würde im Browser eine Verbindung zu DiscoverCars herstellen.
        </p>
        <p>
          <a href="https://www.discovercars.com/de/privacy" target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}>Datenschutzhinweise von DiscoverCars</a>
        </p>
      </Dienst>
      <Dienst id="aktivitaeten">
        <p>
          Bei ausgewählten Ausflugsideen kannst du einen externen Link öffnen. Erst dann erhält die Zielseite Verbindungsdaten wie deine IP-Adresse. Sie kann eigene Cookies setzen. Für das bestätigte Reiseziel sind ausserdem offizielle Widgets von Viator und GetYourGuide vorgesehen.
          Diese Widgets sind derzeit gesperrt. Nach einer eigenen Freigabe laden sie bei einer Aktivitätensuche nur mit gültiger Einwilligung in Marketing und alle weiteren optionalen Kategorien und nur, wenn du sie nicht ausgeblendet hast.
          Das Öffnen einer Reise oder der Aktivitäten gilt nicht als Datenschutzeinwilligung. Eine Ablehnung verhindert das Laden. Ein Widerruf entfernt bereits geladene Widgets.
          Beim Laden erhalten die Anbieter technisch notwendige Verbindungsdaten, beispielsweise die IP-Adresse.
          Ausblenden beendet die weitere Einbindung, macht bereits erfolgte Übertragungen aber nicht rückgängig.
          Die Anzeigepräferenz «Ausblenden» wird für die aktuelle Browsersitzung gespeichert und erteilt keine Zustimmung.
        </p>
      </Dienst>
      <Dienst id="viator">
        <p>
          Das Viator-Widget und die direkte Angebotssuche über unsere Server sind auf jetnity.com gesperrt. Bei einer künftigen Freigabe würde das Widget in einem getrennten Rahmen laden. Jetnity übergibt den bestätigten öffentlichen Zielnamen sowie Deutsch und CHF als Anzeigeeinstellungen.
          Private Reisebezeichnungen, Reisedaten und Teilnehmerangaben werden dafür nicht übergeben. Buchung und Bezahlung erfolgen bei Viator.
        </p>
        <p>
          <a href="https://www.viator.com/support/privacyPolicy" target="_blank" rel="noopener noreferrer"
            className={`inline-flex min-h-11 max-w-full items-center ${RECHTSLINK}`}>Datenschutzhinweise von Viator</a>
        </p>
      </Dienst>
      <Dienst id="getyourguide">
        <p>
          Das Aktivitäten-Widget und der Integration Analyzer von GetYourGuide sind derzeit gesperrt. Nach einer Freigabe würden beide im selben getrennten Rahmen laden. Der Analyzer benötigt zusätzlich deine Einwilligung in Statistik. Er dient GetYourGuide zur Auswertung der Einbindung und ihrer Nutzung. Dabei entsteht eine Verbindung zu GetYourGuide. Jetnity übergibt dafür den bestätigten öffentlichen Ortsnamen und das Land, keine privaten Reisedaten. Buchung und Bezahlung erfolgen bei GetYourGuide.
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
          Die Ortsfotos von Unsplash sind derzeit deaktiviert. Auf der Datenquellenseite kannst du die Quelle und die Lizenz selbst öffnen. Die Links übermitteln dabei eine Herkunftsangabe für Jetnity an Unsplash. Stattdessen siehst du ein neutrales Motiv. Jetnity ruft dafür keine Fotos ab und meldet keine Bildverwendung.
        </p>
        <p>
          Nach einer Freigabe würde Jetnity über den eigenen Server mit öffentlichen Ortsnamen und Ländern nach Fotos suchen. Der Browser würde das ausgewählte Foto direkt von images.unsplash.com laden. Unsplash erhielte Angaben zum Foto, deine IP-Adresse, Browserdaten und den Zeitpunkt des Abrufs. Die Adresse der Jetnity-Seite würde dabei nicht als Referrer übertragen.
        </p>
        <p>
          Für die Meldung einer Bildverwendung würde unser Server eine Fotokennung übermitteln. Der Sitzungsspeicher des Browsers würde helfen, doppelte Meldungen zu vermeiden.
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
