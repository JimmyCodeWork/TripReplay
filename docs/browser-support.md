# Browser Support and Known Issues

English | [繁體中文](zh-TW/browser-support.md)

| | |
|---|---|
| Date | 2026-10-30 |
| Applies to | TripReplay 1.0, the Web application and the Android and Windows applications |

This page is kept current for each release ([1.0 Definition §6.4](release-1.0.md#64-documentation-and-support)).

## 1. Supported Browsers

TripReplay 1.0 supports the current and the previous major version of the following browsers ([1.0 Definition §3](release-1.0.md#3-platform)). It needs WebGL 2, IndexedDB and the origin private file system; a browser without them shows a message instead of the application.

| Browser | Devices | Status |
|---|---|---|
| Chrome | Windows, macOS, Linux, ChromeOS, Android | Supported. The automated browser tests and the end-to-end checks of each release run in Chromium |
| Edge | Windows, macOS | Supported. Uses the same engine as Chrome |
| Firefox | Windows, macOS, Linux | Supported target. Not yet covered by the automated tests; see §3 |
| Safari | macOS, iPadOS, iOS | Supported target. Not yet covered by the automated tests; see §3. On iPhone and iPad every browser uses Safari's engine, so the Safari notes apply to them too |

Desktop and laptop computers give the best experience. Tablets and phones work in their browsers; the workspace switches to a single column on narrow screens.

### Android application

The Android application ([ADR 0008](adr/0008-android-in-1-0.md)) runs on Android 7.0 or later and shows TripReplay in the Android System WebView, which is Chrome's engine; keep it up to date through Google Play. It behaves like the Web application in Chrome, except that backups are saved where you choose, "Full screen" fills the application window, and it has no install step besides the APK. Its builds are tested on devices by hand; the automated tests run the same page in Chromium.

### Windows application

The Windows application ([ADR 0016](adr/0016-windows-application.md)) runs on 64-bit Windows 10 and 11 and shows TripReplay in Microsoft Edge WebView2, which Windows keeps up to date. It behaves like the Web application in Edge, except that it keeps its own trips, "Full screen" fills the screen without the window frame, and it has no install step besides the installer. Its builds are tested on Windows by hand; the automated tests run the same page in Chromium.

## 2. Differences Between Browsers

| Feature | Chrome, Edge | Firefox | Safari |
|---|---|---|---|
| Install as an app | Install button in the address bar, or the browser menu | Not offered on desktop. On Android, use the browser's install option, if available | macOS: **File → Add to Dock**. iPhone and iPad: **Share → Add to Home Screen** |
| Saving a backup | Asks where to save the file and writes it directly | Saved to the downloads folder | Saved to the downloads folder |
| Video export | H.264 video with AAC sound (Chrome on Linux: VP9 with Opus) | VP9 or AV1 video with Opus sound; plays in most players, but not in some older built-in ones | H.264 video with AAC sound |
| AI agent (WebMCP, [ADR 0010](adr/0010-agent-tools.md)) | As of November 2026, desktop Chrome 149 to 156 when the website takes part in the WebMCP origin trial, or with `chrome://flags/#enable-webmcp-testing` turned on | No | No |
| Making videos smaller ([ADR 0011](adr/0011-smaller-media.md)) | Where the browser decodes the video's format; HEVC (iPhone) only with hardware support | Where the browser decodes the video's format | Where the browser decodes the video's format |
| Full-screen playback | Yes | Yes | Mac and iPad: yes. iPhone: browsers do not allow pages to go full screen; turn the phone sideways and use the preview |
| HEIC photos (the iPhone's default format) | Not shown; see §3 | Not shown; see §3 | Shown |
| HEVC (H.265) videos | Where the device can decode HEVC | Depends on the system and version | Yes |
| Keeping stored data | The browser may clear it when the device is short of space | The browser may clear it when the device is short of space | Can also be cleared after some days without use, unless TripReplay is added to the Home Screen or Dock |

## 3. Known Issues

| Issue | What to do |
|---|---|
| **Firefox and Safari are not yet covered by the automated tests.** They are checked by hand for each release; please report any problem you find | Use Chrome or Edge if something does not work, and [report it](https://github.com/JimmyCodeWork/TripReplay/issues) |
| **Stored data can be cleared by the browser.** Browsers have not granted TripReplay's request for persistent storage on any device tested. Safari can delete the data of a website that has not been used for some days | Back up trips you want to keep ([User Guide §9](user-guide.md#9-back-up-and-restore)). In Safari, add TripReplay to the Home Screen or Dock |
| **Little storage on iPhone and iPad.** Safari offered about 1 GB per website on the iPad tested; one region map can take almost half of that | Download only the regions you need, and delete maps after the trip. TripReplay checks the free space before every download and import |
| **HEIC photos are not shown outside Safari.** The import lists them as "Not a photo or video this browser can show" | Import them in Safari, or convert them to JPEG first. On iPhone, **Settings → Camera → Formats → Most Compatible** takes new photos as JPEG |
| **Large backups in Firefox and Safari** are first written to a temporary file in the browser's storage, then downloaded, so they need as much free browser storage as the backup, for a moment; where that storage is not available, they are assembled in memory. On iPad, where the browser may allow as little as 1 GB, a large trip may not fit twice | Back up large trips in Chrome or Edge, which write the file directly, or choose **Smaller photos** for a much smaller file |
| **Short map links**, such as `maps.app.goo.gl`, cannot be read without asking their service, which a website may not do | Open the link and copy the full link, or paste the coordinates; the Android and Windows applications open short links |
| **Installing the Android application asks for permission.** Android warns about applications from outside an app store | Download the APK only from the project's [releases](https://github.com/JimmyCodeWork/TripReplay/releases), and allow the browser or file manager to install it when Android asks |
| **Windows SmartScreen warns before the Windows installer runs.** The installer is not signed yet | Download it only from the project's [releases](https://github.com/JimmyCodeWork/TripReplay/releases), and choose **More info → Run anyway** |
| **The Windows application does not start: WebView2 is missing.** Some editions of Windows 10 do not have the WebView2 Runtime | Install the Evergreen WebView2 Runtime from Microsoft; the application shows the link |
| **"Full screen" in the Android application keeps the system bars.** It fills the application window, but the status and navigation bars stay visible | Turn the device sideways for a larger picture |
| **Exporting a video takes a while and needs the application in front.** Each frame waits for the map to be drawn, and the export stops when the application goes to the background | Keep TripReplay open until the export finishes; choose 720p on slower devices |
