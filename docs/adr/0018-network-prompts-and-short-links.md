# 0018. Asking Before Using the Network, and Opening Short Map Links

English | [繁體中文](../zh-TW/adr/0018-network-prompts-and-short-links.md)

| | |
|---|---|
| Status | Accepted. Amends decision 3 of [ADR 0006](0006-local-only-operation.md): when the user asks, the Android and Windows applications open a short map link at its service to find the place it points to |
| Date | 2026-12-14 |

## Context

TripReplay works without a connection once its maps are downloaded ([ADR 0006](0006-local-only-operation.md)). A few actions still need one: downloading and updating maps, checking for updates ([ADR 0017](0017-manual-update-check.md)), and now opening short map links. Users may be on a metered or roaming connection, and an action that silently starts a transfer, or fails without saying it needs the network, is surprising. The maintainer asked that TripReplay say when an action needs the network, ask first, and offer "don't ask again", changeable in Settings.

A short map link, such as `maps.app.goo.gl/…` copied from Google Maps' Share button, holds no position: only its service knows where it points. Until now TripReplay said so and asked for the full link.

## Decision

1. **Ask before using the network.** Downloading or updating maps, checking for updates and opening a short map link each show a dialog that says the action needs an internet connection and what it contacts, with **Use the internet** and **Cancel**, and a **Don't ask again (you can change this in Settings)** check box. Each of the three is asked about separately.
2. **Settings → Internet** holds the three choices, **Ask before downloading and updating maps**, **Ask before checking for updates** and **Ask before opening short map links**, all on by default. The last appears only in the Android and Windows applications.
3. **The map size is always confirmed.** Turning off the question for maps does not skip the dialog that shows how large a region is before it downloads; map files are large.
4. **Short map links open in the Android and Windows applications.** On the user's request, and after the question above, the application requests the link and follows its redirects to the full link, which TripReplay then reads like any pasted link (`parseLocation` in `app`): coordinates, or a place name searched in the downloaded maps. Android uses Capacitor's native HTTP; Windows asks its C# host over a WebView2 message, which accepts only `https` links to `maps.app.goo.gl`, `goo.gl`, `g.co` and `maps.apple` and follows at most ten redirects. Only the link is sent; no trip data.
5. **The Web application does not open short links.** A browser cannot read where another site redirects to without that site's permission (CORS), and TripReplay runs no service to do it. It keeps asking for the full link.

## Alternatives Considered

- **One switch for all network use.** Simpler, but a user who wants map updates without asking may still want to be asked before a link is opened at Google.
- **Resolving short links through a project-run service.** It would work in browsers too, but every link would pass through a server the project must run, which ADR 0006 avoids.
- **Opening the link in the browser.** It leaves TripReplay and still needs the user to copy the full link back.

## Consequences

- Users know before an action uses the network and can turn each question off.
- The Android and Windows applications can contact Google or Apple once per short link the user opens. The [Privacy Statement](../privacy.md) lists it.
- Short links stay unsupported in the Web application.
