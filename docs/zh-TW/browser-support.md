# 瀏覽器支援與已知問題

[English](../browser-support.md) | 繁體中文

> 本文件為英文版之翻譯；如有歧異，以英文版為準。

| | |
|---|---|
| 日期 | 2026-10-30 |
| 適用版本 | TripReplay 1.0 網頁應用程式，以及 Android 與 Windows 應用程式 |

本頁於每次發行時更新（[1.0 定義 §6.4](release-1.0.md#64-文件與支援)）。

## 1. 支援的瀏覽器

TripReplay 1.0 支援下列瀏覽器的目前版本與前一個主要版本（[1.0 定義 §3](release-1.0.md#3-平台)）。它需要 WebGL 2、IndexedDB 及來源私有檔案系統；缺少這些功能的瀏覽器會顯示說明訊息，而不會開啟應用程式。

| 瀏覽器 | 裝置 | 狀態 |
|---|---|---|
| Chrome | Windows、macOS、Linux、ChromeOS、Android | 支援。自動化瀏覽器測試及每次發行的端對端檢查都在 Chromium 中執行 |
| Edge | Windows、macOS | 支援。使用與 Chrome 相同的引擎 |
| Firefox | Windows、macOS、Linux | 支援目標。尚未納入自動化測試；請見 §3 |
| Safari | macOS、iPadOS、iOS | 支援目標。尚未納入自動化測試；請見 §3。在 iPhone 與 iPad 上，所有瀏覽器都使用 Safari 的引擎，因此 Safari 的說明同樣適用 |

在桌上型與筆記型電腦上能得到最佳體驗。平板與手機可透過其瀏覽器使用；在窄螢幕上，工作區會改為單欄版面。

### Android 應用程式

Android 應用程式（[ADR 0008](adr/0008-android-in-1-0.md)）可在 Android 7.0 以上執行，並以 Android System WebView（即 Chrome 的引擎）顯示 TripReplay；請透過 Google Play 保持其為最新版本。它的行為與在 Chrome 中使用 Web 應用程式相同，差異在於：備份會儲存到您選擇的位置、「全螢幕」會填滿應用程式視窗，且除了 APK 之外不需要另外安裝。其建置版本於裝置上以人工測試；自動化測試則在 Chromium 中執行相同的頁面。

### Windows 應用程式

Windows 應用程式（[ADR 0016](adr/0016-windows-application.md)）可在 64 位元的 Windows 10 與 11 上執行，並以 Microsoft Edge WebView2 顯示 TripReplay；WebView2 由 Windows 保持在最新版本。它的行為與在 Edge 中使用 Web 應用程式相同，差異在於：它有自己的旅行資料、「全螢幕」會去掉視窗框並填滿螢幕，且除了安裝檔之外不需要另外安裝。其建置版本於 Windows 上以人工測試；自動化測試則在 Chromium 中執行相同的頁面。

## 2. 各瀏覽器的差異

| 功能 | Chrome、Edge | Firefox | Safari |
|---|---|---|---|
| 安裝為應用程式 | 網址列中的安裝按鈕或瀏覽器選單 | 桌面版不提供。Android 上請使用瀏覽器的安裝選項（若有） | macOS：「**檔案 → 加入 Dock**」。iPhone 與 iPad：「**分享 → 加入主畫面**」 |
| 儲存備份 | 詢問儲存位置並直接寫入檔案 | 存到下載資料夾 | 存到下載資料夾 |
| 影片匯出 | H.264 影像與 AAC 聲音（Linux 上的 Chrome：VP9 與 Opus） | VP9 或 AV1 影像與 Opus 聲音；多數播放器可播放，但部分較舊的內建播放器不支援 | H.264 影像與 AAC 聲音 |
| 代理工具（WebMCP，[ADR 0010](adr/0010-agent-tools.md)） | 截至 2026 年 11 月，桌面版 Chrome 149 至 156，須網站參與 WebMCP 來源試用，或開啟 `chrome://flags/#enable-webmcp-testing` | 不支援 | 不支援 |
| 縮小影片（[ADR 0011](adr/0011-smaller-media.md)） | 瀏覽器能解碼該影片格式時；HEVC（iPhone）需有硬體支援 | 瀏覽器能解碼該影片格式時 | 瀏覽器能解碼該影片格式時 |
| 全螢幕播放 | 支援 | 支援 | Mac 與 iPad：支援。iPhone：瀏覽器不允許網頁進入全螢幕；請將手機轉為橫向並使用預覽 |
| HEIC 照片（iPhone 的預設格式） | 無法顯示；請見 §3 | 無法顯示；請見 §3 | 可顯示 |
| HEVC（H.265）影片 | 裝置能解碼 HEVC 時可播放 | 視系統與版本而定 | 支援 |
| 保留已儲存的資料 | 裝置空間不足時，瀏覽器可能清除 | 裝置空間不足時，瀏覽器可能清除 | 一段時間未使用後也可能被清除，除非已將 TripReplay 加入主畫面或 Dock |

## 3. 已知問題

| 問題 | 因應方式 |
|---|---|
| **Firefox 與 Safari 尚未納入自動化測試。** 每次發行時會以人工檢查；若發現任何問題，請回報 | 若功能無法正常運作，請改用 Chrome 或 Edge，並[回報問題](https://github.com/JimmyCodeWork/TripReplay/issues) |
| **瀏覽器可能清除已儲存的資料。** 在所有測試過的裝置上，瀏覽器都未核准 TripReplay 的永久儲存要求。Safari 可能刪除一段時間未使用之網站的資料 | 請備份想保留的旅行（[使用指南 §9](user-guide.md#9-備份與還原)）。在 Safari 中，請將 TripReplay 加入主畫面或 Dock |
| **iPhone 與 iPad 的儲存空間較少。** 在測試的 iPad 上，Safari 為每個網站提供約 1 GB；一個區域的地圖就可能佔用將近一半 | 只下載需要的區域，旅行結束後刪除地圖。每次下載與匯入前，TripReplay 都會確認可用空間 |
| **Safari 以外的瀏覽器無法顯示 HEIC 照片。** 匯入時會標示為「不是此瀏覽器可顯示的照片或影片」 | 請在 Safari 中匯入，或先轉換為 JPEG。在 iPhone 上，「**設定 → 相機 → 格式 → 最相容**」可讓新拍的照片存為 JPEG |
| **在 Firefox 與 Safari 中備份大型旅行**時，備份會先寫入瀏覽器儲存空間中的暫存檔再下載，因此短時間內需要與備份同等大小的瀏覽器可用空間；無法使用該儲存空間時，則會在記憶體中組合。iPad 上的瀏覽器可能只允許使用 1 GB，大型旅行可能放不下兩份 | 請在 Chrome 或 Edge 中備份大型旅行（它們會直接寫入檔案），或選擇「**縮小照片**」以取得小得多的檔案 |
| **地圖短網址**（例如 `maps.app.goo.gl`）必須詢問其服務才能解讀，而網站無法這樣做 | 請開啟連結後複製完整連結，或直接貼上座標；Android 與 Windows 應用程式可開啟短網址 |
| **安裝 Android 應用程式時需要授權。** Android 會對應用程式商店以外的應用程式提出警告 | 請只從專案的[發行版本](https://github.com/JimmyCodeWork/TripReplay/releases)下載 APK，並在 Android 詢問時允許瀏覽器或檔案管理員安裝 |
| **執行 Windows 安裝檔前，Windows SmartScreen 會發出警告。** 安裝檔尚未簽章 | 請只從專案的[發行版本](https://github.com/JimmyCodeWork/TripReplay/releases)下載，並選擇「**其他資訊 → 仍要執行**」 |
| **Windows 應用程式無法啟動：找不到 WebView2。** 部分 Windows 10 版本沒有 WebView2 Runtime | 從 Microsoft 安裝 Evergreen WebView2 Runtime；應用程式會顯示下載連結 |
| **Android 應用程式的「全螢幕」會保留系統列。** 它會填滿應用程式視窗，但狀態列與導覽列仍會顯示 | 將裝置轉為橫向可獲得較大的畫面 |
| **匯出影片需要一些時間，且應用程式必須在前景。** 每一格都要等待地圖繪製完成，應用程式切到背景時匯出會停止 | 請讓 TripReplay 保持開啟直到匯出完成；較慢的裝置請選擇 720p |
