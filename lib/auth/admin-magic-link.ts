// Admin-Magic-Link: bestehender Callback, kein neues Konto, kein Consumer-next.

export const ADMIN_CALLBACK_WEITER = 'admin'
export const ADMIN_NACH_CALLBACK = '/admin'

export function adminMagicLinkRedirect(site: string): string {
  return `${site}/auth/callback?weiter=${ADMIN_CALLBACK_WEITER}`
}

export function istAdminCallbackWeiter(wert: string | null | undefined): boolean {
  return wert === ADMIN_CALLBACK_WEITER
}
