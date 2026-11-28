import type { Metadata } from 'next'
import { KANONISCHE_PUBLIC_ORIGIN } from '@/lib/seo/oeffentlicher-origin'
import {
  datumDeutsch,
  KI_QUELLBILD,
  KI_URHEBER,
  KI_VORSCHAUBILD,
  type KiIllustrationsnachweis,
  type KiVorschaubildnachweis,
} from '@/lib/seo/vorschaubild-herkunft'

const KI_NACHWEISE: readonly (KiIllustrationsnachweis | KiVorschaubildnachweis)[] = [KI_QUELLBILD, KI_VORSCHAUBILD]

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
            <a href="https://unsplash.com/license" className={LINK_KLASSE}>Unsplash-Lizenz</a> zur Verfügung. Unsplash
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
            Dein Browser lädt das Foto direkt von Unsplash; dabei erhält Unsplash technisch bedingt deine IP-Adresse, aber
            keine Angabe zu deiner Reise. Dass ein Foto gezeigt wurde, meldet der Server von Jetnity an Unsplash. Diese
            Meldung enthält nur das Foto, nie Angaben zu Besucherinnen und Besuchern. Der Zugang zu Unsplash liegt nur auf
            dem Server. Diese Anbindung ist derzeit nur in Vorschau- und Entwicklungsumgebungen aktiv; in der Produktivumgebung zeigt Jetnity bis zur Freigabe nur das neutrale Motiv.
          </p>
        </section>
        <section id="linkvorschau" aria-labelledby="linkvorschau-title" className="space-y-4 rounded-card border border-border bg-card p-5 text-body text-muted-foreground shadow-card sm:p-6">
          <h2 id="linkvorschau-title" className="text-title text-foreground">Vorschaubild beim Teilen von Links (kein Foto)</h2>
          <p>
            Wenn du einen Link zu Jetnity teilst, zeigt die Vorschau eine mit KI erzeugte Illustration. Sie ist kein Foto
            und zeigt keine echte Aufnahme des genannten Ortes; sie erscheint nirgends in der Oberfläche von Jetnity, nur
            in der Linkvorschau.
          </p>
          <p>
            Herkunft: {KI_URHEBER}. Quelle dieser Angabe ist die Erklärung des Product Owners; Prompts,
            Generierungs-Kennungen und Original-Adressen sind nicht erfasst. Es gilt keine Creative-Commons-Lizenz.
          </p>
          <p>
            Grundlage sind die Nutzungsbedingungen von OpenAI, Abschnitt «Ownership of content»:{' '}
            <a href={KI_QUELLBILD.herkunft.bedingungen.archiv} className={LINK_KLASSE}>Archivfassung vom 11.12.2024</a>
            {' und '}
            <a href={KI_QUELLBILD.herkunft.bedingungen.aktuell} className={LINK_KLASSE}>aktuelle Fassung (Stand 16.01.2026)</a>.
            Danach gehört das Ergebnis im Verhältnis zu OpenAI und soweit gesetzlich zulässig der nutzenden Person. Eine
            Garantie für exklusive Rechte oder für die Freiheit von Rechten Dritter gibt es nicht.
          </p>
          <ul className="space-y-3 text-meta">
            {KI_NACHWEISE.map((nachweis) => (
              <li key={nachweis.datei} className="space-y-0.5" data-illustration={nachweis.datei}>
                <p className="font-medium text-foreground">{nachweis.bildtitel}</p>
                <p>
                  {nachweis.datei} · {nachweis.urheber}
                </p>
                {'ableitung' in nachweis ? (
                  <>
                    <p>
                      Abgeleitet aus {nachweis.ableitung.quelle} (SHA-256 {nachweis.ableitung.quelleSha256.slice(0, 12)}…), kein neues Original.{' '}
                      {nachweis.bearbeitung}
                    </p>
                    <p>
                      {nachweis.ableitung.breite} × {nachweis.ableitung.hoehe} px, {nachweis.ableitung.mime}, {nachweis.ableitung.bytes} Bytes.
                    </p>
                  </>
                ) : (
                  <p>
                    Ersteintrag im Repository {datumDeutsch(nachweis.herkunft.ersteintrag.datum)} (Commit{' '}
                    {nachweis.herkunft.ersteintrag.commit.slice(0, 9)}), kein verifiziertes Erstellungsdatum.
                  </p>
                )}
                <p className="break-all">SHA-256: {nachweis.herkunft.sha256}</p>
                {'ableitung' in nachweis ? <p>{nachweis.herkunft.binaerhinweis}</p> : null}
              </li>
            ))}
          </ul>
          <p>{KI_QUELLBILD.herkunft.binaerhinweis}</p>
        </section>
      </article>
    </main>
  )
}
