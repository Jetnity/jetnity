// Echte Komponenten mit synthetischem Auth-Client. Beweist den Ablauf in der
// Oberfläche, nicht die echte Anmeldung.
import { createRoot } from 'react-dom/client'

import CallbackClient from '@/app/auth/callback/CallbackClient'
import { AdminMfaStepUp } from '@/app/(public)/admin/mfa/AdminMfaStepUp'
import UpdatePasswordPage from '@/app/auth/update-password/page'
import WiederherstellungscodesKarte from '@/components/account/WiederherstellungscodesKarte'
import LoginForm from '@/components/auth/LoginForm'
import './fixture'

const { seite, faktor } = window.__zweiFaktorBoot

createRoot(document.getElementById('root')!).render(
  <main className="p-4">
    {seite === 'login' ? <LoginForm oauth={{ google: false, apple: false }} wiederherstellungAktiv /> : null}
    {seite === 'reset' ? <UpdatePasswordPage /> : null}
    {seite === 'admin' ? <AdminMfaStepUp ziel="/admin" lookupFailed={false} /> : null}
    {seite === 'callback' ? <CallbackClient /> : null}
    {seite === 'karte' ? <WiederherstellungscodesKarte faktorId={faktor ? 'f1' : null} /> : null}
  </main>,
)
