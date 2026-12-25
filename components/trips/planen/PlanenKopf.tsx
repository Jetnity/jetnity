/** Titel von /planen. Er steht auch schon da, während der Browser nach einer bestehenden Reise sieht. */
export default function PlanenKopf() {
  return (
    <header className="min-w-0">
      <h1 className="text-display text-foreground">Neue Reise planen</h1>
      <p className="mt-2 max-w-prose text-body text-muted-foreground">
        Ein paar Angaben genügen. Flüge, Unterkünfte und Erlebnisse ergänzt du danach in deiner Reise.
      </p>
    </header>
  )
}
