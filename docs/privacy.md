# Privacy Statement

English | [繁體中文](zh-TW/privacy.md)

| | |
|---|---|
| Date | 2026-11-14 |
| Applies to | TripReplay 1.0, the Web application and the Android and Windows applications |

TripReplay processes your trips, photos, videos, journal and music only on your device. It has no account, no analytics, no advertising and no server of its own. This statement lists every network request the application makes, and what it stores on your device.

## 1. Network Requests

The application makes the following requests, and no others. The built page carries a Content Security Policy that lets the browser block any other destination ([Releasing §1](releasing.md#1-what-the-build-produces)).

| When | Destination | What is sent | What the destination can learn |
|---|---|---|---|
| You open TripReplay, when the browser checks for a new version, and when you select **Check for updates** in **Settings** | The website you opened TripReplay from: for the project's site, GitHub Pages (`jimmycodework.github.io`, operated by GitHub); none when you run TripReplay on your own computer at `localhost` | Ordinary requests for the application's files (HTML, scripts, styles, icons, `sw.js`) | That someone opened the application, with the usual request information: IP address, time and browser (user agent) |
| You select **Download**, **Update** or **Check for updates** in **Maps** | Overture Maps' public storage, `overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com` (operated on Amazon Web Services) | A listing of the available map releases, and HTTP range requests for the parts of the map archives that cover the chosen region, or the first zoom levels of the whole world for the world overview | Your IP address, the time and browser, and which areas were downloaded, since the requested parts correspond to those areas |
| In the Android and Windows applications only: you select **Check for updates** in **Settings** | GitHub's API, `api.github.com` (operated by GitHub) | One request for the list of TripReplay's releases | Your IP address, the time and the application's user agent, and so that someone checked for a TripReplay update |
| In the Android and Windows applications only: you paste a short map link, such as `maps.app.goo.gl/…`, and select **Open this short link to find the place** | The link's service: Google (`maps.app.goo.gl`, `goo.gl`, `g.co`, then `www.google.com`) or Apple (`maps.apple`) | A request for the link, following its redirects to the full link | Your IP address, the time and the application's user agent, and the link, so the place it leads to |

In particular:

- **No trip data leaves the device.** Trips, stops, journal entries, photos, videos, music, their metadata (such as GPS positions and capture times) and backups are never sent anywhere by TripReplay. If you let the browser's own AI agent use the open trip in **Settings**, it can read that trip's text (§3).
- **Your location stays on the device.** "Use current location" in **Maps** reads the device's position once, only when you select it, to find the regions you are in. It is not stored or sent anywhere.
- **Place search runs on the device**, in the downloaded maps. Searches, pasted coordinates and pasted map links are not sent anywhere; a short map link, which only its service can resolve, is opened only when you select **Open this short link to find the place** in the Android or Windows application (§1); the Web application cannot open it.
- **You are asked before the network is used.** Before downloading or updating maps, checking for updates or opening a short map link, TripReplay says that it needs the internet and what it connects to, and waits for **Use the internet**. **Don't ask again** turns a question off; **Settings → Internet** turns it back on. The size of a map is always shown before it is downloaded.
- **No other services are contacted**: no fonts, map styles, telemetry or crash reports. Updates are checked only when you select **Check for updates**; nothing is checked on its own, apart from the browser's check of `sw.js` below.
- Once the application is installed or cached, it starts from the copy on your device. The browser still checks the website for a new version of `sw.js` when a connection is available.

The website's operator, GitHub and Overture Maps decide themselves what they log and for how long; TripReplay has no control over that. TripReplay itself sets no cookies.

## 2. Stored on Your Device

Everything TripReplay stores is kept by your browser for the website you opened it from, and can be removed with the browser's site data settings.

| Storage | Content |
|---|---|
| IndexedDB | Trips (itinerary, journal, settings) and the records of downloaded maps |
| Origin private file system | Map files, and copies of the photos, videos and music you added |
| Cache storage | The application's own files, so that it starts without a connection |
| Local storage | Your settings: the display language, "Reduce motion", "Load map first" and where it loads the detailed map, how the journal is shown, your favorite map regions, whether imports make photos and videos smaller, whether the browser's built-in agent tool may use the open trip, and whether the MCP server is on, with its pairing code |

The browser may clear this data, for example when the device is short of space ([Browser Support §3](browser-support.md#3-known-issues)). Back up trips you want to keep ([User Guide §9](user-guide.md#9-back-up-and-restore)).

## 3. The Browser's AI Agent

Some browsers have an AI agent built in, which websites can offer tools to through WebMCP ([ADR 0010](adr/0010-agent-tools.md)). Where the browser offers it, **Settings** offers **Let the browser's built-in agent tool use the open trip**. It is off until you turn it on, and the choice is kept in the browser.

While it is on and a trip is open, the agent can:

- read the trip's text: its title, dates, day lines, stops with their names, locations and journal entries, and the file names, notes and durations of its photos and videos;
- rename the trip, add and change stops, and set day lines, notes, photo durations and the recap timing. Each change can be undone.

The agent cannot read photos, videos or music, remove anything, import files or open other trips.

TripReplay sends nothing itself, but what the agent reads goes to the agent, and usually to the service behind it, under that service's privacy policy. Turn it on only while you work on trips whose text you are willing to share with it, and off when you are done.

The **Turn on the MCP server** setting of the Web application works the same way for agents such as Claude Desktop, through the TripReplay MCP server that the agent runs on your computer ([ADR 0012](adr/0012-mcp-server.md)). It is off until you turn it on. While it is on, TripReplay connects to `127.0.0.1:4174`, on your own computer only, with the pairing code you entered; the code is kept in the browser's local storage. The server passes the agent's requests to TripReplay and its answers back, and sends nothing anywhere else.

## 4. The Android Application

The Android application ([ADR 0008](adr/0008-android-in-1-0.md)) contains the same application and makes the same map requests. It differs in these points:

- Its files are in the package, so it makes no request to a website. It looks for a new version only when you select **Check for updates**, by asking GitHub for the list of releases (§1); new versions come with a new APK.
- It asks Android for network access, which the map downloads need, and for location, which only "Use current location" uses and asks for when you first select it. Approximate location is enough.
- It stores its data in the application's own storage on the device, separate from any browser. Uninstalling the application deletes that data.
- Android's automatic backup is turned off for the application, so trips and media are not copied to a Google account. Use TripReplay's own backup (§2) instead.
- It does not offer tools to an AI agent: the Android System WebView has no WebMCP.

## 5. The Windows Application

The Windows application ([ADR 0016](adr/0016-windows-application.md)) contains the same application and makes the same map requests, shown in Microsoft Edge WebView2. It differs in these points:

- Its files are in the installed folder, so it makes no request to a website. It looks for a new version only when you select **Check for updates**, by asking GitHub for the list of releases (§1); new versions come with a new installer.
- It stores its data in its own WebView2 profile under `%LOCALAPPDATA%\TripReplay`, separate from any browser. Uninstalling the application keeps that data; delete the folder to remove it.
- The WebView2 Runtime is part of Windows. Microsoft updates it, and it may send diagnostic data to Microsoft, under the diagnostic data settings of Windows, as Edge does.
- Links to other sites open in your default browser.

## 6. Files You Choose

TripReplay reads only the files you choose: photos, videos, music, map files and backups. It copies them into its storage on your device; with **Make imported photos smaller** or **Make imported videos smaller** on, it stores smaller copies instead, without metadata other than the capture time and position it keeps with the trip and, for videos, the rotation. A backup file that you save contains a whole trip with its media, including their GPS positions; share it only with people who may see them.

## 7. Links

The **Open-source licenses** link opens a file of the application itself. Links in this documentation, such as the issue tracker, lead to other websites with their own privacy policies.

## 8. Changes and Contact

Changes to this statement are recorded in the [changelog](../CHANGELOG.md). Report a privacy problem as described in the [Security Policy](../SECURITY.md).
