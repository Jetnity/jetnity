// app/(admin)/layout.tsx
//
// Zentraler Schutz für den Administrationsbereich.
//
// Der Gate sitzt im Layout der Routengruppe, nicht in den einzelnen Seiten:
// Damit ist jede Seite unter `(admin)` geschützt, auch eine neu angelegte.
// Vorher trug jede Seite ihren eigenen Aufruf – wer ihn vergass, lieferte eine
// offene Seite aus.
//
// Die Admin-Loginseite liegt bewusst unter `(public)`, damit sie nicht in
// diesen Gate läuft.

import type { Metadata } from 'next'

import AdminSessionProvider from '@/components/admin/AdminSessionProvider'
import NotzugangHinweis from '@/components/admin/NotzugangHinweis'
import { enforceActiveAdminAccountPage } from '@/lib/admin/kontostatus-schutz-server'
import { requireAdminPage } from '@/lib/auth/admin-guard'
import { NICHT_INDEXIEREN } from '@/lib/seo/index-grenze'

export const metadata: Metadata = {
  robots: NICHT_INDEXIEREN,
}

export const dynamic = 'force-dynamic'

export default async function AdminAreaLayout({ children }: { children: React.ReactNode }) {
  const { grant, role, user } = await requireAdminPage({ surface: 'admin-bereich' })
  await enforceActiveAdminAccountPage(user.id, grant)

  return (
    <AdminSessionProvider role={role} grant={grant}>
      {/* Über der gesamten Shell, nicht in einer Seite: Die Einschränkung gilt
          für jede Seite des Bereichs, nicht für eine bestimmte. */}
      {grant === 'break-glass' ? <NotzugangHinweis /> : null}
      {children}
    </AdminSessionProvider>
  )
}
