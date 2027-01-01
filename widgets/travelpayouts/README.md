# Official flight widget host

This directory is a separate static website, **not a route on the Jetnity account origin**. The official widget needs storage and therefore cannot operate in an opaque sandbox. Third-party JavaScript must not be granted Jetnity's account origin to work around that restriction.

## Coordinated update after #1435 (approval pending)

Use only the existing static project and origin below. The release package contains the two HTML documents, both stylesheets, all three modules including `einbettung.js`, and the unchanged `vercel.json`. Check the manifest against the approved Git commit and extract only the static payload into the project root. No build, environment changes or new project are needed. Do not upload this guide, test fixtures or evidence.

Deliver the whole widget directory payload atomically before the coordinated app release. Confirm both entry points block direct visits. Check Economy and Business from both app versions. Legacy Premium Economy and First Class URLs must fail before script insertion, including duplicate parameters. Then confirm dynamic height, search, refusal and withdrawal. Never revert this guard while clients can still send the unsupported marks. A bootstrap message alone proves neither results nor a booking. Stop the app release if the static version, checks or permissions differ. Live checks require separate approval.

Public widget ID: `24468`; partner marker: `804084`. Managed in the owner's Travelpayouts account. German, CHF, green Jetnity controls, no hotel popunder, no referral banner. Never add Search API credentials here. Live supplier prices and booking links remain in the official widget; Jetnity does not extract its internal data.

## Contract

- `einbettung.js` accepts a direct child of a top-level HTTPS page on a separate origin. The browser-supplied origin referrer must match one of the three exact `frame-ancestors` in the existing CSP (apex, www and the one named preview). Where available, the actual ancestor list must agree. Both entry points reject missing context, nested frames, direct visits including links from Jetnity and duplicate parameters before adding any third-party script.
- Embedding is not a consent signal. The parent application owns the consent decision. Both app versions set an origin-only referrer. The previous app at `21b3c8406ab2b9062063d4e6a90218d9454ee7e8` consumes readiness/error and ignores height. Its existing fallback before first observing a CMP is unchanged. The coordinated release requires an explicit, current grant of all five optional values and a search action. No query parameter can grant permission.

- Only `flightSearch`, `origin_airports`, and `destination_airports` are accepted. Jetnity validates real calendar dates and the next 330 days before encoding the documented yearless search format. One-way, return and open-jaw searches are supported. Only Economy (no mark) and Business (`c`) are supported here. The 31 December 2026 capture for widget 24468 showed Y for both `w` and `f`. Reject them alongside unknown marks. A new class requires direct evidence at the ticket boundary.
- There is deliberately no second provider search form. The native Jetnity form submits a search snapshot to the tickets container. The provider also offers flexible-date suggestions inside its results; those do not update the native form or the trip. Supplier selection is not a confirmed booking.
- The frame sends only known readiness/error messages and integer content heights. The parent validates the exact source window and origin. Readiness means the bootstrap script loaded. A successful layout also requires a plausible height (`status: "hoehe"`, integer `hoehe` from 80 to 20000, rising integer `seq`). Invalid, stale or foreign messages are ignored. A measured height above 20000 is not clamped down to 20000: the host reports `fehler`, and an otherwise valid overflow height from the same source makes Jetnity show a resize failure and remove the frame. If readiness arrives without a usable height, Jetnity shows a resize failure and does not present a clipped frame as success. Height is measured from the rendered document, including the open shadow root, and is reported again after filters, sorting, expanded details, further offers and viewport changes. The host document uses automatic height and visible overflow so the embedded page does not keep its own vertical scroller. Provider UI owns actual searching, results, no-results and provider errors.
- App and widget host must be released together. An older host that never reports height cannot satisfy the dynamic-height contract.
- Separate-origin iframe with scripts, same-origin storage, forms and user-initiated booking popups. No parent navigation, camera, microphone, location or payment permission. `credentialless` is additional defense on supporting browsers; independent origins remain necessary everywhere.
- Only airports, dates, passenger counts, cabin and public affiliate configuration leave Jetnity. No trip IDs, budgets, notes, names, saved bookings or authenticated session data are passed. Explicit CMP rejection/revocation blocks or removes the frame; a previously observed CMP disappearing does not reopen it.

## Known provider limits

The provider's current public bundle sets `citizenship: "RU"` internally even when German/CHF searches have `market_code: "CH"`. Jetnity does not supply a traveller citizenship, and does not modify/intercept this payload. Its effect on fares remains unverified; do not represent this as a verified traveller nationality or as resolved. The owner authorized publication after reviewing the preview.

Some provider fallback/error copy is English despite German configuration. Filtering can show explicitly labelled relaxed alternatives when no exact match exists. The flexible-date strip and ticket totals may use different price bases; no Jetnity guarantee of a whole-market best price is made. Provider selection/booking callbacks and automatic transfer into the trip are not implemented or claimed. Physical iPhone/Safari and a hosted HTTPS preview remain separate checks.

## Release hosting

Approved static project: `jetnity-flight-widget` (`prj_SrFRWKBWs8rzO5VrHVxhXKicQAqr`). Public origin: `https://jetnity-flight-widget.vercel.app`. Deploy only this directory; never include application environment files or credentials.

## Destination cards (18.11.2026, preview)

`/entdecken.html?ziel=VIE|BCN|LIS` embeds the official Popular Routes widget
(https://support.travelpayouts.com/hc/en-us/articles/205670418-Popular-routes-widget).
German/CHF, marker 804084, four incoming routes, Jetnity green. Native buttons
select only the airport, retaining the user's flight dates/passengers. Provider
price links open Aviasales.com with the widget's indicative dates; these are not
trip-specific live fares. No price extraction or new API credentials.

This entry point remains separate from the flight results document. Its presence in the package does not activate a new app feature.
