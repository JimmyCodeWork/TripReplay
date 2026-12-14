# Architecture Decision Records

English | [繁體中文](../zh-TW/adr/README.md)

This directory records significant architecture and policy decisions. Each record describes the context, the decision and its consequences, and is never rewritten after acceptance; a later record supersedes it instead.

| ADR | Title | Status |
|---|---|---|
| [0001](0001-dependency-license-scope.md) | Dependency license scope | Accepted |
| [0002](0002-public-domain-and-data-licenses.md) | Permit SQLite and CDLA-Permissive-2.0 | Accepted |
| [0003](0003-language-and-toolchain.md) | Primary language and toolchain | Accepted |
| [0004](0004-web-first-release.md) | Web-first, screen-first 1.0 with self-hosted OpenStreetMap tiles | Accepted; map hosting superseded by 0006, platform amended by 0008 |
| [0005](0005-modular-architecture.md) | Modular, layered application architecture | Accepted |
| [0006](0006-local-only-operation.md) | Local-only operation: downloaded maps and on-device place search | Accepted; amended by 0012, 0017 and 0018 |
| [0007](0007-architecture-gate.md) | Architecture gate: renderer, map pipeline and supported browsers | Accepted |
| [0008](0008-android-in-1-0.md) | An Android application in 1.0, built with Capacitor | Accepted; amended by 0016 |
| [0009](0009-export-in-1-0.md) | MP4 export in 1.0, with WebCodecs and mp4-muxer | Accepted |
| [0010](0010-agent-tools.md) | Tools for the browser's AI agent, offered through WebMCP | Accepted |
| [0011](0011-smaller-media.md) | Smaller copies of photos and videos | Accepted |
| [0012](0012-mcp-server.md) | A local MCP server for AI agents, connected by choice | Accepted |
| [0013](0013-world-overview.md) | A downloadable world overview under the regions | Accepted; amended by 0014 and 0015 |
| [0014](0014-load-map-before-playing.md) | Load the map before playing | Accepted |
| [0015](0015-overview-alone-when-zoomed-out.md) | The world overview alone when zoomed out | Accepted |
| [0016](0016-windows-application.md) | A Windows application with WebView2 and an NSIS installer | Accepted |
| [0017](0017-manual-update-check.md) | A manual update check | Accepted |
| [0018](0018-network-prompts-and-short-links.md) | Asking before using the network, and opening short map links | Accepted |

## Writing a Record

1. Copy [`template.md`](template.md) to `NNNN-short-title.md`, using the next number.
2. Add the Traditional Chinese translation under `docs/zh-TW/adr/` with the same file name.
3. Open a pull request with the status set to `Proposed`. The status changes to `Accepted` when the pull request is merged.
