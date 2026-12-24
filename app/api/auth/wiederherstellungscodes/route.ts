import { codesErzeugen, standLesen } from '@/lib/auth/wiederherstellung-ablauf'
import { wiederherstellungBeantworten } from '@/lib/auth/wiederherstellung-anfrage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET(req: Request) {
  return wiederherstellungBeantworten(req, standLesen)
}

export function POST(req: Request) {
  return wiederherstellungBeantworten(req, (dienst, sitzung) => codesErzeugen(dienst, sitzung))
}
