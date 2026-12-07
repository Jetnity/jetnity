import type { Metadata } from 'next'
import { KANONISCHE_PUBLIC_ORIGIN } from '@/lib/seo/oeffentlicher-origin'
import { MARKEN_VORSCHAU } from '@/lib/seo/vorschaubild-herkunft'
import { UNSPLASH_LIZENZ_URL } from '@/lib/travel-images/foto'

const LINK_KLASSE =
  'font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export const metadata: Metadata = {
  title: 'Datenquellen & Lizenzen',
  description: 'Quellen und Lizenzhinweise zu den Ortsdaten, den Fotos von Unsplash und dem Vorschaubild beim Teilen von Links.',
  alternates: { canonical: `${KANONISCHE_PUBLIC_ORIGIN}/datenquellen` },
}

export default function DatenquellenPage() {
  return (
    <main className="px-5 text-foreground sm:px-8">
      <article className="mx-auto w-full max-w-prose space-y-8 py-12 text-body sm:py-16">
        <header>
          <p className="text-kicker uppercase text-muted-foreground">Rechtliches</p>
          <h1 className="mt-1 text-display text-foreground">Datenquellen &amp; Lizenzen</h1>
        </header>
        <section aria-labelledby="geonames-title" className="space-y-4 rounded-card border border-border bg-card p-5 text-body text-muted-foreground shadow-card sm:p-6">
          <h2 id="geonames-title" className="text-title text-foreground">Ortsdaten: GeoNames</h2>
          <p>
            Jetnity verwendet geografische Daten von{' '}
            <a href="https://www.geonames.org/" className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">GeoNames</a>.
            Diese stehen unter der Lizenz{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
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
            <a href="https://www.geonames.org/about.html" className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">GeoNames</a>
            {' '}und im{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/legalcode.de" className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Lizenztext</a>.
          </p>
        </section>
        <section id="unsplash" aria-labelledby="unsplash-title" className="space-y-4 rounded-card border border-border bg-card p-5 text-body text-muted-foreground shadow-card sm:p-6">
          <h2 id="unsplash-title" className="text-title text-foreground">Fotos von Unsplash</h2>
          <p>
            Unsplash ist die einzige Fotoquelle für Ortsbilder in Jetnity: auf der Startseite, bei den Reiseideen, im Kopf
            einer Reise, bei den Etappen und in den Karten. Die Fotos stammen von{' '}
            <a href="https://unsplash.com/?utm_source=jetnity&utm_medium=referral" className={LINK_KLASSE}>Unsplash</a>.
            Die Fotografinnen und Fotografen stellen sie unter der{' '}
            <a href={UNSPLASH_LIZENZ_URL} className={LINK_KLASSE}>Unsplash-Lizenz</a> zur Verfügung. Unsplash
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
            zu Unsplash liegt nur auf dem Server. Diese Anbindung ist derzeit nur in Vorschau- und Entwicklungsumgebungen aktiv; in der Produktivumgebung zeigt Jetnity bis zur Freigabe nur das neutrale Motiv.
          </p>
        </section>
        <section id="linkvorschau" aria-labelledby="linkvorschau-title" className="space-y-4 rounded-card border border-border bg-card p-5 text-body text-muted-foreground shadow-card sm:p-6">
          <h2 id="linkvorschau-title" className="text-title text-foreground">Vorschaubild beim Teilen von Links (kein Foto)</h2>
          <p>
            Wenn du einen Link zu Jetnity teilst, zeigt die Vorschau die Wortmarke von Jetnity auf tiefgrünem Grund, mit
            dem Satz «{MARKEN_VORSCHAU.satz}». Das ist kein Foto, keine KI-Illustration und kein Bild eines Ortes. Es
            erscheint nirgends in der Oberfläche von Jetnity, nur in der Linkvorschau.
          </p>
          <p>
            Das Bild entsteht aus der vorhandenen Wortmarke und den Markenfarben des neutralen Motivs. Es wird nicht neu
            generiert. SHA-256: <span className="break-all">{MARKEN_VORSCHAU.sha256}</span>.
          </p>
        </section>
      </article>
    </main>
  )
}
