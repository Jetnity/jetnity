// Retired destinations and held partner redirects remain readable history only.
export function blockedOfferUrl(value: string): boolean {
  try {
    const url = new URL(value)
    const host = url.hostname.replace(/\.+$/, '')
    const params = [...url.searchParams.keys()]
    if (/(?:^|\.)discovercars\.com$/.test(host) && params.some(k => /^(a_aid|aff_code)$/i.test(k))) return true
    if (/(?:^|\.)12go\.asia$/.test(host) && params.some(k => /^(z|sub_id)$/i.test(k))) return true
    if (/(?:^|\.)(?:viator|getyourguide)\.com$/.test(host) && params.some(k => /^(partner_?id|pid|aid)$/i.test(k))) return true
    if (/(?:^|\.)stay22\.com$/.test(host) && params.some(k => /^aid$/i.test(k))) return true
    return /(?:^|\.)(?:booking\.com|booking\.net|booki\.ng|bstatic\.com|cj\.com|cjtrack\.com|(?:anrdoezrs|dpbolvw|jdoqocy|kqzyfj|tkqlhce)\.net)$/.test(host)
  } catch { return false }
}
