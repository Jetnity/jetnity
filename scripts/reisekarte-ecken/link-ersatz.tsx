import type { AnchorHTMLAttributes, ReactNode } from 'react'

/** Nur die lokale Abnahme. Im Produkt bleibt `next/link`. */
export default function Link({
  href,
  children,
  ...rest
}: { href: string; children: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a href={typeof href === 'string' ? href : '#'} {...rest}>
      {children}
    </a>
  )
}
