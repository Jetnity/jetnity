// Keep in sync with frame-ancestors in vercel.json. Both app versions set
// referrerPolicy="origin". The app owns consent and removes the frame on revocation.
const erlaubt = new Set([
  'https://jetnity.com',
  'https://www.jetnity.com',
  'https://jetnity-app-git-feat-travelpayouts-flugsuche-jetnity-e1b93c82.vercel.app',
])

export function jetnityParentOrigin() {
  if (window.parent === window || window.parent !== window.top) return null
  try {
    const referrer = new URL(document.referrer)
    if (location.protocol !== 'https:' || location.origin === referrer.origin) return null
    if (referrer.protocol !== 'https:' || !erlaubt.has(referrer.origin)) return null
    // Where exposed, also require the browser's actual ancestor to agree.
    const ancestors = location.ancestorOrigins
    if (ancestors && (ancestors.length !== 1 || ancestors[0] !== referrer.origin)) return null
    return referrer.origin
  } catch {
    return null
  }
}
