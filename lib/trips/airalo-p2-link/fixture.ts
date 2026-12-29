// Synthetische Feed- und Link-Fixtures. Keine echten Feed-, Konto- oder Affiliate-Daten.

export { AIRALO_P2_SYNTHETISCHES_ZIEL } from '@/lib/trips/airalo-p2-link/ziel'

export const AIRALO_P2_SYNTHETISCHES_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>AIRALO-P2 Fixture</title>
    <item>
      <g:id>synth-jp-3gb-7</g:id>
      <g:title>Synthetic Mobile JP 3 GB 7 Days</g:title>
      <g:link>https://www.airalo.com/japan-esim</g:link>
      <g:price>11.50 USD</g:price>
      <g:brand>Airalo</g:brand>
      <g:availability>in stock</g:availability>
      <g:sale_price>9.50 USD</g:sale_price>
    </item>
    <item>
      <g:id>synth-th-5gb-30</g:id>
      <g:title>Synthetic Mobile TH 5 GB 30 Days</g:title>
      <g:link>https://www.airalo.com/thailand-esim</g:link>
      <g:price>16.00 EUR</g:price>
      <g:brand>Airalo</g:brand>
      <g:availability>in stock</g:availability>
    </item>
    <item>
      <g:id>synth-expired</g:id>
      <g:title>Synthetic Mobile JP 1 GB 3 Days</g:title>
      <g:link>https://www.airalo.com/japan-esim</g:link>
      <g:price>4.50 USD</g:price>
      <g:sale_price>3.50 USD</g:sale_price>
      <g:sale_price_effective_date>2026-01-01/2026-01-31</g:sale_price_effective_date>
      <g:brand>Airalo</g:brand>
      <g:availability>in stock</g:availability>
    </item>
    <item>
      <g:id>synth-ungueltig-preis</g:id>
      <g:title>Broken</g:title>
      <g:link>https://www.airalo.com/japan-esim</g:link>
      <g:price>11.50 ZZZ</g:price>
      <g:brand>Airalo</g:brand>
    </item>
    <item>
      <g:id>synth-konflikt</g:id>
      <g:title>Conflict A 1 GB 1 Day</g:title>
      <g:link>https://www.airalo.com/japan-esim</g:link>
      <g:price>5.00 USD</g:price>
      <g:brand>Airalo</g:brand>
    </item>
    <item>
      <g:id>synth-konflikt</g:id>
      <g:title>Conflict B 1 GB 1 Day</g:title>
      <g:link>https://www.airalo.com/japan-esim</g:link>
      <g:price>8.00 USD</g:price>
      <g:brand>Airalo</g:brand>
    </item>
  </channel>
</rss>`

export const AIRALO_P2_XXE_XML = `<?xml version="1.0"?>
<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>
<rss><channel><item><g:id>x</g:id></item></channel></rss>`
