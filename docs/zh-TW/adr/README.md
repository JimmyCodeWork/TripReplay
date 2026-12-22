# 架構決策紀錄

[English](../../adr/README.md) | 繁體中文

> 本文件為英文版之翻譯；如有歧異，以英文版為準。

本目錄記錄重大的架構與政策決策。每份紀錄說明背景、決策及其影響；紀錄一經接受即不再改寫，如需變更，則以新紀錄取代。

| ADR | 標題 | 狀態 |
|---|---|---|
| [0001](0001-dependency-license-scope.md) | 相依套件授權範圍 | 已接受 |
| [0002](0002-public-domain-and-data-licenses.md) | 允許 SQLite 與 CDLA-Permissive-2.0 | 已接受 |
| [0003](0003-language-and-toolchain.md) | 主要程式語言與工具鏈 | 已接受 |
| [0004](0004-web-first-release.md) | 1.0 以 Web 與畫面先行，並自行託管 OpenStreetMap 圖磚 | 已接受；地圖託管已由 0006 取代，平台已由 0008 修訂 |
| [0005](0005-modular-architecture.md) | 模組化的分層應用程式架構 | 已接受 |
| [0006](0006-local-only-operation.md) | 完全地端執行：下載地圖與裝置上的地點搜尋 | 已接受；已由 0012、0017 與 0018 修訂 |
| [0007](0007-architecture-gate.md) | 架構決策關卡：渲染器、地圖管線與支援的瀏覽器 | 已接受 |
| [0008](0008-android-in-1-0.md) | 1.0 提供以 Capacitor 建置的 Android 應用程式 | 已接受；已由 0016 修訂 |
| [0009](0009-export-in-1-0.md) | 1.0 提供以 WebCodecs 與 mp4-muxer 實作的 MP4 匯出 | 已接受 |
| [0010](0010-agent-tools.md) | 透過 WebMCP 為瀏覽器的 AI 代理提供工具 | 已接受 |
| [0011](0011-smaller-media.md) | 照片與影片的縮小副本 | 已接受 |
| [0012](0012-mcp-server.md) | 供 AI 代理使用、依使用者選擇連線的本機 MCP Server | 已接受 |
| [0013](0013-world-overview.md) | 可下載、畫在區域下方的全球概覽 | 已接受；已由 0014 與 0015 修訂 |
| [0014](0014-load-map-before-playing.md) | 播放前先讀取地圖 | 已接受 |
| [0015](0015-overview-alone-when-zoomed-out.md) | 拉遠時只顯示全球概覽 | 已接受 |
| [0016](0016-windows-application.md) | 以 WebView2 與 NSIS 安裝檔提供 Windows 應用程式 | 已接受 |
| [0017](0017-manual-update-check.md) | 手動檢查更新 | 已接受 |
| [0018](0018-network-prompts-and-short-links.md) | 使用網路前先詢問，以及開啟地圖短網址 | 已接受 |

## 撰寫紀錄

1. 將 [`template.md`](../../adr/template.md) 複製為 `NNNN-short-title.md`，並使用下一個編號。
2. 於 `docs/zh-TW/adr/` 下以相同檔名加入繁體中文翻譯。
3. 以狀態 `Proposed`（提議中）開啟 Pull Request；合併後狀態改為 `Accepted`（已接受）。
