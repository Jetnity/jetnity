import type { Metadata } from 'next'

import { RECHTSLINK, Rechtsabschnitt, Rechtsseite } from '@/components/legal/Rechtsseite'
import { KANONISCHE_PUBLIC_ORIGIN } from '@/lib/seo/oeffentlicher-origin'
import { MARKEN_VORSCHAU } from '@/lib/seo/vorschaubild-herkunft'
import { UNSPLASH_LIZENZ_URL } from '@/lib/travel-images/foto'

export const metadata: Metadata = {
  title: 'Datenquellen & Lizenzen',
  description: 'Quellen und Lizenzhinweise zu den Ortsdaten, Verbindungen, den Fotos von Unsplash und dem Vorschaubild beim Teilen von Links.',
  alternates: { canonical: `${KANONISCHE_PUBLIC_ORIGIN}/datenquellen` },
}

export default function DatenquellenPage() {
  return (
    <Rechtsseite>
      <h1 className="text-display text-foreground">Datenquellen &amp; Lizenzen</h1>
      <Rechtsabschnitt id="geonames" titel="Ortsdaten: GeoNames" className="mt-10">
        <p>
          Jetnity verwendet geografische Daten von{' '}
          <a href="https://www.geonames.org/" className={RECHTSLINK}>GeoNames</a>.
          Diese stehen unter der Lizenz{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" className={RECHTSLINK}>
            Creative Commons Namensnennung 4.0 International (CC BY 4.0)
          </a>.
        </p>
        <p>
          Für die Ortssuche bereitet Jetnity die Daten auf, vereinheitlicht
          Bezeichnungen und ergänzt Suchbegriffe sowie Zuordnungen.
          GeoNames unterstützt oder prüft Jetnity dadurch nicht.
        </p>
        <p>
          Die Daten werden ohne Gewähr bereitgestellt. Weitere Informationen
          findest du bei{' '}
          <a href="https://www.geonames.org/about.html" className={RECHTSLINK}>GeoNames</a>
          {' '}und im{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/legalcode.de" className={RECHTSLINK}>Lizenztext</a>.
        </p>
      </Rechtsabschnitt>
      <Rechtsabschnitt id="verbindungen" titel="Verbindungen mit Omio und 12Go">
        <p>Orte, Verkehrsmittel, Richtpreise in CHF und Fahrtdauern stammen aus dem Schweizer Omio-Katalog. Jetnity vergleicht die Werte je Fahrtrichtung. Der tiefste Preis und die kürzeste Dauer können zu unterschiedlichen Fahrten gehören. Die Preisbasis ist nicht bestätigt. Nur wenn der Datenstand höchstens sieben Kalendertage zurückliegt, zeigen wir Richtpreise an.</p>
        <p>Der Vergleich enthält keine Live-Auskunft zu Abfahrten oder freien Plätzen. Der Link zu Omio öffnet die allgemeine Suche. Für ausgewählte Orte in Thailand verwendet Jetnity geprüfte GeoNames-Zuordnungen und verlinkt auf die Suche von 12Go. Jetnity ruft dabei keine Fahrplandaten von 12Go ab. Verfügbarkeit, Preise und Buchungsbedingungen prüfst du beim jeweiligen Anbieter.</p>
      </Rechtsabschnitt>
      <Rechtsabschnitt id="unsplash" titel="Fotos von Unsplash">
        <p>
          Die Ortsfotos sind derzeit gesperrt. Die Links zur Quelle und zur Lizenz enthalten eine Herkunftsangabe für Jetnity. Unsplash erhält sie beim Öffnen. Die folgenden Angaben gelten für eine spätere Freigabe. Unsplash ist die einzige Fotoquelle für Ortsbilder auf der Startseite, bei den Reiseideen, im Kopf
          einer Reise, bei den Zielen und in den Karten. Die Fotos stammen von{' '}
          <a href="https://unsplash.com/?utm_source=jetnity&utm_medium=referral" className={RECHTSLINK}>Unsplash</a>.
          Die Fotografinnen und Fotografen stellen sie unter der{' '}
          <a href={UNSPLASH_LIZENZ_URL} className={RECHTSLINK}>Unsplash-Lizenz</a> zur Verfügung. Unsplash
          unterstützt oder prüft Jetnity nicht.
        </p>
        <p>
          Am Bild steht nur ein kleines Symbol ⓘ. Tippst du darauf oder fährst du mit der Maus darüber, erscheinen
          Fotografin oder Fotograf und Unsplash, jeweils mit Link. Die Darstellung kann einen Bildausschnitt zeigen.
        </p>
        <p>
          Jetnity sucht ausschliesslich den Ort, den die Reise oder die Reiseidee belegt, nie einen vom Browser gesendeten
          Namen. Ein Foto erscheint nur, wenn seine eigenen Angaben zu diesem Ort passen. Sonst, und bei jedem Ausfall von
          Unsplash, zeigt Jetnity still ein ruhiges, neutrales Motiv in Markengrün: kein Ortsfoto und keine andere
          Bildquelle, damit nie ein leerer oder falscher Ort erscheint.
        </p>
        <p>
          Dein Browser lädt das Foto direkt von Unsplash; dabei erhält Unsplash technisch bedingt Verbindungsdaten wie
          deine IP-Adresse, aber keine Angabe zu deiner Reise und nicht die Adresse der Jetnity-Seite. Sobald ein Foto
          tatsächlich angezeigt wird, meldet dein Browser das an Jetnity und der Server von Jetnity meldet es an Unsplash
          («Download»-Meldung). Diese Meldung enthält nur das Foto, nie Angaben zu Besucherinnen und Besuchern. Der Zugang
          zu Unsplash liegt nur auf dem Server. Bis zur Freigabe zeigt Jetnity in allen Umgebungen nur das neutrale Motiv.
        </p>
      </Rechtsabschnitt>
      <Rechtsabschnitt id="linkvorschau" titel="Vorschaubild beim Teilen von Links (kein Foto)">
        <p>
          Wenn du einen Link zu Jetnity teilst, zeigt die Vorschau die Wortmarke von Jetnity auf tiefgrünem Grund, mit
          dem Satz «{MARKEN_VORSCHAU.satz}». Das ist kein Foto, keine künstlich erzeugte Illustration und kein Bild eines Ortes. Es
          erscheint nirgends in der Oberfläche von Jetnity, nur in der Linkvorschau.
        </p>
        <p>
          Das Bild entsteht aus der vorhandenen Wortmarke und den Markenfarben des neutralen Motivs. Es wird nicht neu
          generiert. SHA-256: <span className="break-all">{MARKEN_VORSCHAU.sha256}</span>.
        </p>
      </Rechtsabschnitt>
    </Rechtsseite>
  )
}
