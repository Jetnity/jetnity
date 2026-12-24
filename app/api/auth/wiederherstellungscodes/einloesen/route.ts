import { codeEinloesen } from '@/lib/auth/wiederherstellung-ablauf'
import { wiederherstellungBeantworten } from '@/lib/auth/wiederherstellung-anfrage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_ZEICHEN = 256

async function codeAusAnfrage(req: Request): Promise<unknown> {
  if (Number(req.headers.get('content-length') ?? '0') > MAX_ZEICHEN) return null
  try {
    const text = await req.text()
    if (text.length > MAX_ZEICHEN) return null
    return (JSON.parse(text) as { code?: unknown } | null)?.code
  } catch {
    return null
  }
}

export function POST(req: Request) {
  return wiederherstellungBeantworten(req, async (dienst, sitzung) =>
    codeEinloesen(dienst, sitzung, await codeAusAnfrage(req)),
  )
}
