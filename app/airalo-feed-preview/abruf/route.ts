// Kein HTTP-Einstieg zum Operatorabruf, auch in einer offenen Preview.
export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } })
}

export const POST = GET
