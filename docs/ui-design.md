# Screen Design

English | [繁體中文](zh-TW/ui-design.md)

| | |
|---|---|
| Version | 0.2 (draft) |
| Date | 2026-10-24 |
| Status | Design. Describes the screens of version 1.0 ([1.0 Definition](release-1.0.md)). |

## 1. Structure

Version 1.0 has three screens and a small number of dialogs:

```mermaid
flowchart LR
    List[Trip list] -- open --> WS[Trip workspace]
    WS -- play --> Player[Full-screen player]
    WS --> Import[Import and matching dialog]
    WS --> Settings[Settings dialog]
    List --> Restore[Restore backup dialog]
    List --> Settings
    List --> Maps[Maps dialog]
    WS --> Maps
```

Editing and preview share **one workspace**, so every change is visible immediately without switching screens.

## 2. Trip List

- A grid of trip cards. Each card shows a route thumbnail rendered from the trip's closing overview, the trip name, dates, number of stops and storage used.
- A "⋯" menu on each card: rename, duplicate, back up, delete.
- A "New trip" button in the heading and as the last card.
- With no trips, a single call to action: "Create your first trip".
- The header offers "Trips", "Maps" and "Settings"; the trip list offers "Restore backup", and each card "Back up". A backup is one project package file ([Project Package Format](project-package.md)); where the browser can, it is written straight to the chosen file. A backup whose trip is already on the device can be restored as a copy. **Back up** asks for **Full size** or **Smaller photos**, with a **Make videos smaller too** checkbox and a **File name** field with the trip's name and today's date (".tripreplay.zip" is added); with smaller media, the backup holds copies under new asset ids, and the trip on the device is not changed. Each card also offers **Shrink media**, which shows the number of photos and videos and the space they take, offers **Make videos smaller too**, asks to confirm, reports progress, and then the space before and after ([ADR 0011](adr/0011-smaller-media.md)).

### 2.1 Maps dialog

Maps are downloaded once and then used on the device ([ADR 0006](adr/0006-local-only-operation.md)).

- A list of regions (countries, or parts of large countries), each with its size and state: not downloaded, downloading with progress, ready with the space used, or update available.
- A "Country or area" drop-down chooses which regions are listed: **Popular countries** (the default), **Favorites**, **Downloaded**, **Current location**, then each country, the popular ones first and the others under "More countries" in the language's sort order.
- A star beside each region marks it as a favorite; favorites are remembered in the browser.
- Under the introduction, advice to download over Wi-Fi where possible. When the browser reports a cellular connection (the Network Information API, on Android), the confirmation of a download adds that the device seems to be on mobile data and recommends Wi-Fi; the download is not blocked.
- "Use current location" reads the device's position once, coarsely, and lists the regions that contain it; the position is used only on the device. It is offered where the browser has geolocation. When permission is refused or the position cannot be found, the list says so.
- One button per region: "Download", "Pause" or "Resume", "Update", "Delete". The size and the free space are shown before a download starts.
- "Open map files" adds a map already on the device: the PMTiles files of the Overture Maps themes base, transportation and divisions, opened together, and places for points of interest. The files are copied into storage; the region is listed by the name of its base file and can only be deleted, not updated.
- Above the regions, a **World overview** row ([ADR 0013](adr/0013-world-overview.md)): zoom levels 0 to 3 of the whole world, about 60 MB, with the same buttons as a region but no star, and a note that it is drawn under the regions. It does not count as covering stops.
- On first use, and whenever a stop lies outside the downloaded regions, the application opens this dialog with the matching region preselected.
- A note states that the download source can see which regions are downloaded, and nothing else.

### 2.2 Settings dialog

**Settings** in the header opens a dialog with the choices that apply to every trip, kept in the browser. They are few, so they are grouped under headings on one page rather than in tabs or separate pages:

| Group | Setting | Default | Mark |
|---|---|---|---|
| Language | **Display language**: Same as the browser, English, 繁體中文 or 日本語, each named in itself; applies at once | Same as the browser | |
| Playback and map | **Reduce motion** (§6) | The system setting | ? |
| | **Load map first** ([ADR 0014](adr/0014-load-map-before-playing.md)) | On | ? |
| | **Load the detailed map**: within 10, 25, 50 or 100 km of the stops, or along the whole path; disabled while **Load map first** is off | Within 25 km | ! |
| Editing | **Show the journal**: one stop at a time, or one day at a time | One stop at a time | ? |
| Import | **Make imported photos smaller** ([ADR 0011](adr/0011-smaller-media.md)) | On | ? |
| | **Make imported videos smaller (1080p, slower)**, where the browser can encode videos | Off | ! |
| Internet | **Ask before downloading and updating maps** ([ADR 0018](adr/0018-network-prompts-and-short-links.md)) | On | ? |
| | **Ask before checking for updates** | On | |
| | **Ask before opening short map links**, in the Android and Windows applications only | On | |
| Agent tools | **Let the browser's built-in agent tool use the open trip**, where the browser offers WebMCP ([ADR 0010](adr/0010-agent-tools.md)) | Off | ! |
| | **Turn on the MCP server**, in the Web application only ([ADR 0012](adr/0012-mcp-server.md)), with **Change pairing code** while a code is kept | Off | ! |
| Storage | Not a setting: the space TripReplay uses against what the browser allows, with a meter; the maps, the trips' photos, videos and music (each file once) and the rest; and whether the browser may clear the data. Measured each time Settings opens | | ? |
| About | Not a setting: **Version x.y.z** and **Check for updates**, which checks only when selected. The Web application asks its service worker for a new version of the site and offers **Reload** once it is in use; the Android and Windows applications ask GitHub for the releases and offer **Open the download page** for a newer one. Pre-releases are offered only to a pre-release | | ? |

A small **?** beside a setting explains what it does; a small **!** marks a cost or a consequence to know first, such as slow encoding or text sent to an agent's service. Selecting either opens a small dialog with its text, titled with the setting's name, in the application's colors so that it reads in light and dark mode; it has an accessible name such as "About Load map first". A group whose settings the device does not offer is left out.

The two import settings also stay as checkboxes in the **Media** tab, where they are used, and change the same setting.

**Asking before using the network** ([ADR 0018](adr/0018-network-prompts-and-short-links.md)). Before downloading, updating or checking maps for updates, checking for updates and opening a short map link, while the matching **Internet** setting is on, a dialog titled "This needs the internet" says what TripReplay connects to and what that service learns, with a **Don't ask again (you can change this in Settings)** checkbox and "Cancel" and "Use the internet". Cancel, Escape or closing it leaves everything as it was; with the checkbox, "Use the internet" also turns the setting off. The map size confirmation (§2.1) follows in either case.

## 3. Trip Workspace

Each time a trip opens while no map at all is downloaded, a dialog titled **No map downloaded yet** says what is missing without one: the recap is drawn on a plain background, and place names cannot be searched. **Download later** closes it and stays in the trip, which can be edited without a map; **Download maps** goes to Maps.

### 3.1 Desktop layout

```
┌──────────────────────────────────────────────────────────────┐
│ ← Trip name                  [16:9 | 9:16]  [▶ Play]  [⚙]    │
├──────────────────┬───────────────────────────────────────────┤
│ Itinerary│Media│  │                                           │
│ Music│Themes      │              Preview                      │
│                  │                                           │
│ Day 1 · 4/1      │                                           │
│  ① Kyoto Sta. ⠿  │                                           │
│  ② Fushimi    ⠿  │                          map attribution  │
├──────────────────┴───────────────────────────────────────────┤
│ ▶  00:42 / 03:10                                             │
│ Opening│→│Title│Photo│Photo│→│Title│Video│ … │Closing         │
│ ♪ Background music ════════════════════════════              │
└──────────────────────────────────────────────────────────────┘
```

- **Side panel** (320 px) with four tabs, described in §3.3. It scrolls on its own, with the wheel over it, and stays in view while the page scrolls, so that the preview beside it stays in view too; at its end the page scrolls on, for example to the timeline.
- **Preview** fills the remaining area at the selected aspect ratio.
- **Timeline** spans the full width at the bottom.

### 3.2 Mobile layout

Below 820 px wide, the same parts stack vertically: preview (about half the screen height, more for 9:16), timeline, then the tabbed panel. Nothing is hidden; only the arrangement changes.

On every layout, what the user chooses stays under the finger: when a click or a choice opens or closes something above it (a stop's actions) or shortens the page below it (one day of the itinerary, the fields under the timeline), the page scrolls by as much as the chosen element moved. Room kept at the end of a page that became too short is given back as the user scrolls up. Dialogs and areas that scroll on their own, and moves that bring something into view on purpose, are left as they are. The browser's own scroll anchoring is turned off for the page, as it keeps another element in place instead, often one below the chosen element.

### 3.3 Side panel tabs

| Tab | Content |
|---|---|
| Itinerary | Stops grouped by day, each with a number and a name. A "Reorder" button beside the title shows a drag handle on each stop, so that a stray touch never reorders, and reads "Done" until pressed again. Drag the handle to reorder, including across days; the place is marked by a line. With more than one day, chips ("All days", "Day 1", …) show one day at a time, and choosing a day sets the date of new stops; the chosen day stays when another tab is shown and the itinerary comes back. Selecting a stop moves the preview to that stop and expands its actions under it: "Media (n)" and "Journal" open those tabs at the stop, then Copy, Rename, Remove, Move up and Move down, the last two for the keyboard. Stops are added by searching place names in the downloaded maps, by "Drop a pin", or by pasting coordinates or a map link (for example from Google Maps). A pasted short map link, such as `maps.app.goo.gl/…`, is offered as "Open this short link to find the place" in the Android and Windows applications, which open it after the network question and show the place it leads to, or say that it could not be opened; the Web application explains that it needs the full link. Places already in the trip whose name matches are offered first in the search, marked "In this trip". Copy opens a small form with the copy's date and its place, at the start of that day or after one of its stops (by default right after the original on its own day, after the last stop on another day), for a hotel of several nights or a station passed again; the copy has no journal entry. |
| Media | "Import media" button, or photos and videos dragged onto the workspace, which shows a drop note over the window and imports them the same way (an audio file dragged in is added as music); while the import dialog is open, photos and videos dropped join that import, read after the others; a "Stop" list, grouped by day, with **Previous stop** and **Next stop** buttons as in the Journal tab, chooses whose media is shown; thumbnails of that stop's media in order. Selecting a thumbnail opens the photo or video at the size of the window, on a dark background, with its file name, its position ("2 of 6"), **Previous** and **Next** (also the arrow keys) through the stop's media, and **Close** (also Escape or the backdrop); a video starts playing at once, with its controls, from its trimmed start to its trimmed end, as in the recap. A **Make imported photos smaller** checkbox, on until turned off, and a **Make imported videos smaller (1080p, slower)** checkbox, off until turned on and shown only where the browser can encode video, choose whether imports store smaller copies; both are kept in the browser ([ADR 0011](adr/0011-smaller-media.md)). Selecting a photo shows its duration and an "On the way" checkbox (§6); selecting a video shows trim handles, volume and a **Mute** checkbox, which silences it in the preview and the export and keeps its volume. With "Reorder" on, beside "Import media", items reorder by dragging their handle (⠿). Each item's "Edit" button opens a row with a "Move to…" list of the other stops, grouped by day, which moves it to the end of that stop's media, then Move up, Move down (for the keyboard) and Remove from stop. |
| Journal | The trip as a diary. By default one stop at a time, chosen like in the Media tab from a "Stop" list grouped by day, with **Previous stop** and **Next stop** buttons, and its day's line above it; with **Show the journal** set to one day at a time in Settings (§2.2), one day at a time with the same day chips as the itinerary, starting at the selected stop's day. Either keeps the tab short however long the journal grows: each day with a line of up to 200 characters that the recap shows as the day begins, each stop with its journal entry, and each photo or video with a short note (at most 500 characters) that becomes its caption. An entry is saved as one undoable change when the field loses focus, or with Ctrl+Enter or Cmd+Enter. Selecting a stop's name moves the preview to that stop. |
| Music | Imported tracks; fade-in, fade-out, and "Lower music during clips with sound"; volume. |
| Themes | Theme cards with a small preview; selecting one applies it immediately. The previews follow the trip's aspect ratio; choosing a theme leaves the aspect ratio as it is. |

### 3.4 Timeline

- One row of segments in order: opening, travel (→), stop title, photos, videos, closing. Width is proportional to duration; segment colors distinguish the types.
- A separate row shows the background music, with darker regions where it is lowered under clips with sound.
- A scale above the segments marks the time, every 1, 2, 5, 10, 15 or 30 seconds or more, with at most eight marks in view.
- **Zoom:** − and + buttons above the timeline halve or double its width, from the whole recap up to the zoom at which 5 seconds fill the width; they appear only for a recap long enough to zoom. A zoomed timeline scrolls sideways by swiping, and an overview bar under it shows the whole recap with the part in view as a window that can be dragged, or moved by clicking beside it. Zooming keeps the playhead where it was in view; during playback the timeline scrolls to keep the playhead in view.
- Clicking or dragging on the timeline moves the playhead; space toggles playback.
- A **Playback speed** choice beside the play button plays the preview at 0.5×, 1×, 1.5×, 2×, 3× or 4×, with the sound of clips and music at the same speed; exported videos always play at 1×.
- **Days:** on a trip of several days, the same day chips as the itinerary (§3.3) above the timeline show one day at a time. The opening belongs to the first day and the closing to the last; the strips, the time scale and the music then span only that day's parts, zoom applies within it, and choosing a day moves the playhead a moment into its first part. Stepping to a part of another day shows that day.
- **Stepping:** above the timeline, "« Previous day", "‹ Previous part", "Next part ›" and "Next day »" move the playhead a moment into that part and select it, so its numbers show below, without aiming at a thin segment. A day starts with the move to its first stop; the first day starts with the opening. The parts are counted from the selected one, or from the one at the playhead.
- **Durations are edited by dragging, or as numbers:**

| Segment | Drag behavior |
|---|---|
| Photo | Drag the right edge to change its duration, snapping to 0.5 s, from 1 s to 15 s |
| Video | Drag either edge to trim the start or end, within the clip's length |
| Music | Drag the clip to move it; drag either end to trim |
| Opening, travel, title, closing | Not dragged; edited as numbers for the whole trip, from 0.5 s to 15 s in steps of 0.5 s. A stop's title and the move to it can also have a length of their own |

- Clicking a segment also selects it: a panel under the timeline names it with its start and end, and offers its values in seconds — a photo's duration, a video's in and out points, a music track's start, or the length of the phase for the whole trip. For a stop title or a move, a field above sets the length for that stop alone ("This stop's title", "Move to this stop"); it replaces the trip's length and the lengthening for its journal entry or its day's line, and "Use the trip's length" removes it. A value is applied when the field loses focus or with Enter. **Close** hides the panel.
- **Reset timing**, at the start of the row above the timeline, returns the opening, travel, stop title and closing lengths to the theme's and every photo to 3 s, as one command; video trims, music and day lines are kept.
- Each change is a single command and can be undone with the **Undo** and **Redo** buttons in the workspace bar, beside the save status, or with Ctrl+Z and Ctrl+Shift+Z. The buttons are disabled when there is nothing to undo or redo.
- With the browser's AI agent allowed in Settings (§2.2), the open trip is offered to it through tools that read the trip and edit its text ([ADR 0010](adr/0010-agent-tools.md)); each change the agent makes is also one step to undo.
- With MCP on in Settings, in the Web application, the open trip is connected to the TripReplay MCP server on the computer ([ADR 0012](adr/0012-mcp-server.md)). A row under the bar, marked **MCP**, asks for the pairing code the agent shows, then reports whether TripReplay is waiting for the server, connected, refused or replaced by another window, with **Change pairing code**.
- The selected stop's segments are highlighted; selecting a segment selects its stop and media in the side panel.

## 4. Import and Matching Dialog

1. The user selects files; a progress bar shows metadata being read.
2. **Suggested matches** list each item with its capture time and the suggested stop in a drop-down. Each suggestion must be accepted individually or with "Accept all"; nothing is applied silently.
3. **Cannot determine** lists items without GPS data or capture time, each with a stop selector for manual assignment. When the import starts from a stop selected in the Media tab, every item starts at that stop, already chosen; an item whose suggestion differs offers "Use the suggestion" to move it there.
4. The trip's **time zone** is shown with a "Change" action, so that a wrong camera clock can be corrected for all items at once.
5. "Finish import" adds the accepted and manually assigned items; "Cancel" adds nothing.

A file already in the trip is skipped as a duplicate. A file that another trip already stores is not stored again: the trip shares that trip's stored file, and its storage is counted once. A file is the same as a stored one when its SHA-256 hash of the whole file matches; for files over 64 MB, whose hash comes from samples, every byte is also compared, so that a different file is never taken for a stored one. Another trip's smaller copy of the file is shared only where the import would make a smaller copy anyway.

## 5. Full-Screen Player

- Only the recap is shown, at the selected aspect ratio, letterboxed on black. The timeline and its fields are left out, and the recap takes the height that the controls leave, so the controls stay on screen whatever their number of lines.
- Controls (play or pause, progress, time, exit) fade out after 2.5 seconds without pointer movement and return on movement.
- Escape exits. The map attribution remains visible throughout.

### 5.1 Export dialog

"Export video", under the preview, opens a dialog ([ADR 0009](adr/0009-export-in-1-0.md)):

1. **Quality**: 1080p (sharper) or 720p (faster, smaller file), in the trip's aspect ratio. **File size**: larger (about 12 Mbit/s at 1080p), standard (about 8 Mbit/s) or smaller (about 4 Mbit/s), with the expected size of the video. The dialog probes the encoders and states the format that will be produced, such as "H.264 video with AAC sound", that the video will be silent where no audio encoder exists, or that this browser cannot export.
2. "Start export" shows the progress: mixing the sound, then "Drawing frame n of N" with a progress bar. "Cancel" stops it and removes the partial file. A note asks to keep the application in front; going to the background stops the export with an explanation.
3. When done, the dialog shows the file size, a **File name** field with the trip's name and today's date, which can be changed (".mp4" is added), and "Save video", which opens the save dialog, the downloads folder, or the system save screen in the Android application. In a browser, "Download" beside it hands the file to the browser's downloads folder. A save dialog that fails, or that the browser closes at once without showing it, also falls back to a download, so that saving never does nothing; the dialog then says the video is downloading. Closing the dialog removes the temporary file, saved or not.

The export uses the recap as it was when the dialog opened; edits made meanwhile do not change it.

## 6. The Recap

| Phase | Default duration | What the viewer sees |
|---|---|---|
| Opening | 3 s | Overview of the whole trip with all stops marked; trip name and dates fade in |
| New day | 1.5 s, longer with a line | Before the move to the first stop of a new day, and of the first day when it has a line, a part of its own: the scene darkens like nightfall and brightens again, and the day ("Day 2") and its date are shown in the middle, with the day's line from the journal under them in the journal serif. The camera and the line stay where they are; the move starts after it. A day with a line lasts long enough to read it: 2 s plus 0.12 s per character, up to 8 s |
| Travel | 2 s | The camera flies to the next stop, zooming out for long distances; the route draws itself along the way, with an arrow at its head. The leg being drawn and the markers of its ends are drawn above the earlier line and markers, so that a line crossing earlier ones stays in view. A stop's marker appears only once the camera arrives there, not ahead of time |
| Stop title | 1 s, longer with a journal entry | The camera settles on the stop; its name and day appear, and the first 80 characters of its journal entry in up to three centered lines in the theme's journal serif, starting a new line where the entry does, on a soft dark glow. A fine rule parts around the stop's marker (or shows a diamond in the route color) between the date and the entry, and the lines rise into place one after another, all within the first half of the title. The title lasts at least 1.5 s plus 0.12 s per character of the entry, up to 10 s |
| Photos on the way | 3 s each, during the travel | Photos marked "On the way" in the Media tab are shown during the travel to their stop instead of after its title, each on a small card beside the line (lower right in 16:9, lower middle in 9:16), or, with "In the middle" checked under "On the way", in the middle in the frame of the stop's media, with its note, fading in and out with a moment of the line alone before, between and after them. The travel is lengthened to fit them, even past its own length. When such a photo has a location, the line bends through where it was taken, in the order of the stop's media, and reaches that point while the photo is shown; without one, the line is drawn evenly during the move. Videos cannot be on the way |
| Photo | 3 s each | A framed photo over the map with a slow push-in, and its note in up to two centered lines of the journal serif over the bottom of the picture, on a shade that deepens downwards, appearing shortly after the photo; the stop name stays in a corner |
| Video | Trimmed length | A framed video with its original sound, its note over the picture like a photo's, and a progress bar |
| Closing | 3 s | The camera returns to the overview with the complete route; trip summary fades in |

Every centered title of the recap, the trip's at the opening and the closing, a stop's with or without a journal entry, and a new day's, lies on the same soft dark glow, which fades out in every direction, so that titles look alike and read over any map. A note on a photo or video has its own shade instead, deepening towards the bottom of the picture.

The opening, travel, stop title and closing lengths come from the theme unless the trip sets its own (§3.4).

With "Reduce motion" enabled, camera moves and push-ins are replaced by cross-fades, and journal lines and notes fade in without rising. **Reduce motion** in Settings (§2.2) starts as the system setting and keeps the user's choice in the browser.

The **Itinerary only** button under the preview compiles the recap without photos and videos, those on the way included: the opening, the moves, the stop titles with their journal, the closing and the music remain, to check the itinerary. It is not kept, so the full recap returns when the trip is opened again; an export made meanwhile is of what the preview shows.

With **Load map first** on in Settings (§2.2), **Play** first moves the map through the camera's path from the current position, waiting at each view until its tiles are drawn ([ADR 0014](adr/0014-load-map-before-playing.md)); farther than the chosen distance from every stop, only the world overview is loaded. Meanwhile a note over the preview shows the progress in percent and **Play** reads **Cancel**. A recap is loaded once; it is loaded again only after it, the distance or the size of the preview changes. When the preview changes size while playing, such as on entering full screen, playback pauses, loads the map for the new size from where it is, and goes on.

## 7. Themes

| Theme | Look | Intended use |
|---|---|---|
| Classic | Light map, dark red route, white titles with shadow | General use |
| Night | Dark map, glowing yellow route | Evening viewing and projection |
| Ocean | Sand-colored map, blue route, large white titles | Sharing on phones |

Every theme has a layout for 16:9 and one for 9:16; portrait or landscape is set by the aspect ratio alone. The Ocean theme keeps the id `portrait` from when it also switched the recap to 9:16.

The application interface itself follows the system light or dark setting, independently of the recap theme.

## 8. Accessibility

- Every action is available by keyboard: tabs, stop list, timeline (arrow keys move the playhead and resize the focused segment), dialogs.
- Drag-and-drop operations have keyboard equivalents: move up or down for stops, and duration fields for segments.
- Screen-reader labels for every control; the preview announces the current stop.
- WCAG 2.2 AA contrast in both interface color schemes.
