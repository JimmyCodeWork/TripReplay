import {
  createEditor,
  createMediaImport,
  createPlayback,
  createTimelineCache,
  type Editor,
  MediaFailure,
  type MediaImport,
  prepareMusic,
  type RegionEntry,
  type SaveStatus,
  type Scheduler,
  type Timeline,
  WORLD_REGION,
} from "@tripreplay/app";
import { createAudioMixer } from "@tripreplay/audio";
import type { Locale, Translate } from "@tripreplay/i18n";
import {
  ImportDialog,
  ItineraryPanel,
  JournalPanel,
  MediaPanel,
  MusicPanel,
  RecapPlayer,
  recapTexts,
  ThemePanel,
} from "@tripreplay/ui";
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ExportVideo } from "./ExportVideo.tsx";
import { McpConnection } from "./McpConnection.tsx";
import { NATIVE } from "./platform.ts";
import { createPreviewMedia } from "./preview-media.ts";
import { animationClock, createRecapSurface } from "./recap-surface.ts";
import { useSystemReducedMotion } from "./SettingsDialog.tsx";
import type { Services } from "./services.ts";
import { updateSettings, useSettings } from "./settings.ts";
import { openShortLink } from "./short-link.ts";
import { agentBridge } from "./web-mcp.ts";

const scheduler: Scheduler = {
  schedule(delayMs, callback) {
    const handle = setTimeout(callback, delayMs);
    return () => clearTimeout(handle);
  },
};

function saveText(status: SaveStatus, t: Translate): string {
  switch (status.kind) {
    case "saved":
      return t("save.saved");
    case "pending":
      return t("save.pending");
    case "saving":
      return t("save.saving");
    case "error":
      return t("save.error", { message: status.message });
    case "conflict":
      return t("save.conflict");
  }
}

function contains({ bounds: [west, south, east, north] }: RegionEntry, { lon, lat }: { lon: number; lat: number }) {
  const inLon = west <= east ? lon >= west && lon <= east : lon >= west || lon <= east;
  return inLon && lat >= south && lat <= north;
}

/**
 * The ready regions that contain the trip's stops, the one with the most first: the preview draws
 * them together, so that a trip from Taiwan to Kyūshū shows both. Also how many stops none of
 * them contains.
 */
function regionsFor(regions: readonly RegionEntry[], stops: readonly { location: { lon: number; lat: number } }[]) {
  // The world overview contains every stop but only at a few zoom levels; it is drawn under the regions.
  const ready = regions.filter((region) => region.status.kind === "ready" && region.id !== WORLD_REGION.id);
  const used = ready
    .map((region) => ({ region, count: stops.filter((stop) => contains(region, stop.location)).length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ region }) => region);
  const uncovered = stops.filter((stop) => !used.some((region) => contains(region, stop.location))).length;
  const overview = regions.some((region) => region.id === WORLD_REGION.id && region.status.kind === "ready");
  return { ids: [...used.map((region) => region.id), ...(overview ? [WORLD_REGION.id] : [])], uncovered };
}

const TABS = ["itinerary", "media", "journal", "music", "themes"] as const;
type Tab = (typeof TABS)[number];

/** Labels of the agent tools for people, by the names agents call them by. */
const AGENT_TOOL_TITLES = {
  get_trip: "agent.tool.getTrip",
  rename_trip: "agent.tool.renameTrip",
  add_stop: "agent.tool.addStop",
  update_stop: "agent.tool.updateStop",
  set_day_note: "agent.tool.setDayNote",
  set_media_note: "agent.tool.setMediaNote",
  set_photo_duration: "agent.tool.setPhotoDuration",
  set_timing: "agent.tool.setTiming",
} as const;

/**
 * Offers the open trip to the browser's AI agent through WebMCP while the user has turned it on in
 * Settings (docs/adr/0010-agent-tools.md), where the browser offers WebMCP.
 */
function useAgentTools(editor: Editor, services: Services, t: Translate) {
  const bridge = useMemo(
    () =>
      agentBridge(
        (name) => (name in AGENT_TOOL_TITLES ? t(AGENT_TOOL_TITLES[name as keyof typeof AGENT_TOOL_TITLES]) : name),
        services.newId,
      ),
    [services, t],
  );
  const on = useSettings().agentTools;
  useEffect(() => {
    if (!bridge || !on) return;
    bridge.set({ project: () => editor.getState().project, dispatch: (command) => editor.dispatch(command) });
    return () => bridge.set(undefined);
  }, [bridge, editor, on]);
}

interface EditorViewProps {
  readonly editor: Editor;
  readonly services: Services;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onClose: () => void;
}

function EditorView({ editor, services, locale, t, onClose }: EditorViewProps) {
  const state = useSyncExternalStore(editor.subscribe, editor.getState);
  useAgentTools(editor, services, t);
  const settings = useSettings();
  const { shrinkPhotos, shrinkVideos } = settings;
  const regions = useSyncExternalStore(services.regions.subscribe, services.regions.getState);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const { project } = state;
  const selected = project.stops.find((stop) => stop.id === selectedId) ?? project.stops[0];
  const covering = regionsFor(regions, project.stops);
  // The ids as one string, so that the map is created again only when they change.
  const regionIds = covering.ids.join("\n");

  const playback = useMemo(() => createPlayback({ clock: animationClock }), []);
  useEffect(() => () => playback.dispose(), [playback]);
  const compileTimeline = useMemo(() => createTimelineCache(), []);
  const systemReducedMotion = useSystemReducedMotion();
  const reducedMotion = settings.reducedMotion ?? systemReducedMotion;
  // Only for checking the itinerary in the preview; it is not kept, so that the full recap returns.
  const [itineraryOnly, setItineraryOnly] = useState(false);
  const timeline = compileTimeline(project, { reducedMotion, itineraryOnly });
  const labels = useMemo(() => recapTexts(locale, t), [locale, t]);
  const media = useMemo(
    () => createPreviewMedia(services.assets, () => editor.getState().project.assets),
    [services, editor],
  );
  useEffect(() => () => media.dispose(), [media]);

  // Clip sound and music follow the playback, frame by frame (docs/ui-design.md §3.3, Music).
  useEffect(() => {
    const music = new Map<string, HTMLAudioElement>();
    const mixer = createAudioMixer({
      context: () => new AudioContext(),
      element: (state) => {
        if (state.kind === "clip") return media.videoElement(state.assetId);
        let audio = music.get(state.trackId);
        if (!audio) {
          const element = document.createElement("audio");
          element.preload = "auto";
          void media.url(state.assetId).then((src) => {
            if (src) element.src = src;
          });
          audio = element;
          music.set(state.trackId, element);
        }
        return audio;
      },
    });
    const render = () => {
      const { playing, rate } = playback.getState();
      media.setRate(rate);
      mixer.render(playback.frame()?.audio ?? [], playing, rate);
    };
    const unsubscribe = playback.subscribe(render);
    return () => {
      unsubscribe();
      mixer.dispose();
      for (const audio of music.values()) audio.removeAttribute("src");
    };
  }, [playback, media]);
  const mapFiles = useCallback(async () => {
    const files = await Promise.all(
      regionIds
        .split("\n")
        .filter(Boolean)
        .map((id) => services.maps.regionFiles(id)),
    );
    return files.filter((f) => f !== undefined);
  }, [services, regionIds]);
  const createSurface = useCallback(
    async (container: HTMLElement) => createRecapSurface(container, await mapFiles(), labels, media),
    [mapFiles, labels, media],
  );
  const [exporting, setExporting] = useState<Timeline | undefined>();

  const [tab, setTab] = useState<Tab>("itinerary");
  /** The day the itinerary shows, kept while other tabs are shown; undefined for all days. */
  const [itineraryDay, setItineraryDay] = useState<string | undefined>();
  const fileInput = useRef<HTMLInputElement>(null);
  const musicInput = useRef<HTMLInputElement>(null);
  const [musicError, setMusicError] = useState<string | undefined>();
  const addMusic = async (file: File) => {
    setMusicError(undefined);
    try {
      const command = await prepareMusic(file, {
        media: services.media,
        project: () => editor.getState().project,
        newId: services.newId,
      });
      editor.dispatch(command);
    } catch (error) {
      setMusicError(t("music.failed", { reason: error instanceof MediaFailure ? error.reason : "failed" }));
    }
  };
  const [importing, setImporting] = useState<MediaImport<File> | undefined>();
  const startImport = (files: File[]) => {
    if (files.length === 0) return;
    const session = createMediaImport({
      files,
      media: services.media,
      project: () => editor.getState().project,
      newId: services.newId,
      selectedStopId: selected?.id,
      shrinkPhotos,
      shrinkVideos,
      // Files already stored with another trip are shared with it instead of stored again.
      otherAssets: async () => {
        const assets = [];
        for (const summary of await services.projects.list()) {
          if (summary.id === editor.getState().project.trip.id) continue;
          assets.push(...((await services.projects.load(summary.id))?.assets ?? []));
        }
        return assets;
      },
    });
    playback.pause();
    setImporting(session);
    void session.run();
  };
  const finishImport = async () => {
    const command = await importing?.finish();
    if (command) editor.dispatch(command);
    setImporting(undefined);
    setTab("media");
  };
  const cancelImport = async () => {
    await importing?.cancel();
    setImporting(undefined);
  };

  /** Selecting a stop moves the preview to its title (docs/ui-design.md §3.3). */
  const select = (id: string) => {
    setSelectedId(id);
    const index = timeline.stops.findIndex((stop) => stop.id === id);
    const title = timeline.segments.find((s) => s.kind === "title" && s.stopIndex === index);
    playback.pause();
    if (title) playback.seek(title.startUs + (title.endUs - title.startUs) / 2);
  };

  /** Arrow keys, Home and End move between the tabs, as in the WAI-ARIA tabs pattern. */
  const onTabKey = (event: ReactKeyboardEvent<HTMLElement>) => {
    const index = TABS.indexOf(tab);
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: TABS.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const name = TABS[(next + TABS.length) % TABS.length] as Tab;
    setTab(name);
    document.getElementById(`tab-${name}`)?.focus();
  };

  // Files dragged from the desktop onto the workspace: photos and videos are imported like with
  // "Import media", to the selected stop, and an audio file is added as music. While the import
  // dialog is open, more photos and videos dropped are added to that import.
  const [dragging, setDragging] = useState(false);
  const dropRef = useRef<{
    startImport: (files: File[]) => void;
    addMusic: (file: File) => Promise<void>;
    importing: MediaImport<File> | undefined;
    busy: boolean;
  }>({ startImport, addMusic, importing: undefined, busy: false });
  dropRef.current = { startImport, addMusic, importing, busy: exporting !== undefined };
  useEffect(() => {
    let depth = 0;
    const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") === true;
    const enter = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth += 1;
      if (!dropRef.current.busy) setDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const over = (event: DragEvent) => {
      // Without this the browser would open the file in place of TripReplay.
      if (carriesFiles(event)) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      if (dropRef.current.busy) return;
      const files = [...(event.dataTransfer?.files ?? [])];
      const media = files.filter((file) => file.type.startsWith("image/") || file.type.startsWith("video/"));
      const music = files.find((file) => file.type.startsWith("audio/"));
      const current = dropRef.current.importing;
      if (current) {
        current.add(media);
        return;
      }
      if (media.length > 0) dropRef.current.startImport(media);
      else if (music) void dropRef.current.addMusic(music);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      event.preventDefault();
      if (event.shiftKey) editor.redo();
      else editor.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor]);

  return (
    <div className="workspace">
      {dragging && (
        <div className="drop-zone" aria-hidden="true">
          <p>{t(importing ? "media.dropAddHint" : "media.dropHint")}</p>
        </div>
      )}
      <div className="workspace-bar">
        <button
          type="button"
          className="header-button"
          onClick={() => {
            void editor.flush().then(onClose);
          }}
        >
          ← {t("common.back")}
        </button>
        <h2 className="workspace-title">{project.trip.title}</h2>
        <span className="workspace-history">
          <button
            type="button"
            className="header-button"
            disabled={!state.canUndo}
            title={`${t("workspace.undo")} (Ctrl+Z)`}
            onClick={() => editor.undo()}
          >
            ↶ {t("workspace.undo")}
          </button>
          <button
            type="button"
            className="header-button"
            disabled={!state.canRedo}
            title={`${t("workspace.redo")} (Ctrl+Shift+Z)`}
            onClick={() => editor.redo()}
          >
            ↷ {t("workspace.redo")}
          </button>
        </span>
        {!NATIVE && <McpConnection editor={editor} newId={services.newId} t={t} />}
        <span className="workspace-save" role="status">
          {saveText(state.save, t)}
        </span>
      </div>
      <div className="workspace-main">
        <aside className="workspace-panel" data-keep-in-place>
          <div className="workspace-tabs" role="tablist" aria-label={t("workspace.tabs")} onKeyDown={onTabKey}>
            {TABS.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                id={`tab-${name}`}
                aria-selected={tab === name}
                {...(tab === name ? { "aria-controls": `panel-${name}` } : {})}
                tabIndex={tab === name ? 0 : -1}
                className="workspace-tab"
                onClick={() => setTab(name)}
              >
                {t(`workspace.tab.${name}`)}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === "journal" && (
              <JournalPanel
                project={project}
                dispatch={editor.dispatch}
                selectedStopId={selected?.id}
                onSelect={select}
                mediaUrl={media.url}
                view={settings.journalView}
                locale={locale}
                t={t}
              />
            )}
            {tab === "themes" && <ThemePanel project={project} dispatch={editor.dispatch} t={t} />}
            {tab === "music" && (
              <MusicPanel
                project={project}
                dispatch={editor.dispatch}
                onImport={() => musicInput.current?.click()}
                error={musicError}
                t={t}
              />
            )}
            {tab === "itinerary" && (
              <ItineraryPanel
                project={project}
                dispatch={editor.dispatch}
                search={services.maps.placeSearch}
                newId={services.newId}
                selectedStopId={selected?.id}
                onSelect={select}
                onOpen={(to, id) => {
                  select(id);
                  setTab(to);
                }}
                shownDay={itineraryDay}
                onShowDay={setItineraryDay}
                openShortLink={openShortLink}
                locale={locale}
                t={t}
              />
            )}
            {tab === "media" && (
              <MediaPanel
                project={project}
                selectedStopId={selected?.id}
                onSelect={select}
                dispatch={editor.dispatch}
                mediaUrl={media.url}
                onImport={() => fileInput.current?.click()}
                shrinkPhotos={shrinkPhotos}
                onShrinkPhotosChange={(on) => updateSettings({ shrinkPhotos: on })}
                shrinkVideos={services.media.shrinkVideo ? shrinkVideos : undefined}
                onShrinkVideosChange={(on) => updateSettings({ shrinkVideos: on })}
                locale={locale}
                t={t}
              />
            )}
          </div>
          <input
            ref={musicInput}
            type="file"
            accept="audio/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void addMusic(file);
            }}
          />
          <input
            ref={fileInput}
            type="file"
            accept="image/*,video/*"
            multiple
            hidden
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = "";
              startImport(files);
            }}
          />
        </aside>
        <div className="workspace-preview">
          <RecapPlayer
            timeline={timeline}
            playback={playback}
            createSurface={createSurface}
            onAspectRatio={(aspectRatio) => editor.dispatch({ type: "setAspectRatio", aspectRatio })}
            onEdit={(command) => editor.dispatch(command)}
            onItineraryOnly={setItineraryOnly}
            preload={settings.preloadMap}
            preloadNearKm={settings.preloadNearKm}
            locale={locale}
            fullScreen={NATIVE ? "page" : "browser"}
            onExport={() => {
              playback.pause();
              // The export keeps the recap as it is now, whatever is edited meanwhile.
              setExporting(timeline);
            }}
            {...(covering.uncovered === 0
              ? {}
              : { notice: t(covering.ids.length === 0 ? "player.noMap" : "player.partialMap") })}
            t={t}
          />
        </div>
      </div>
      {exporting && (
        <ExportVideo
          services={services}
          timeline={exporting}
          title={project.trip.title}
          assets={project.assets}
          labels={labels}
          files={mapFiles}
          onClose={() => setExporting(undefined)}
          locale={locale}
          t={t}
        />
      )}
      {importing && (
        <ImportDialog
          session={importing}
          project={project}
          onTimeZone={(timeZone) => {
            editor.dispatch({ type: "setTimeZone", timeZone });
            importing.refresh();
          }}
          onFinish={() => void finishImport()}
          onCancel={() => void cancelImport()}
          locale={locale}
          t={t}
        />
      )}
    </div>
  );
}

export interface WorkspaceProps {
  readonly tripId: string;
  readonly services: Services;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onClose: () => void;
}

/** The trip workspace (docs/ui-design.md §3): edits one trip with autosave, undo and redo. */
export function Workspace({ tripId, services, locale, t, onClose }: WorkspaceProps) {
  const [editor, setEditor] = useState<Editor | undefined>();

  useEffect(() => {
    let current: Editor | undefined;
    let cancelled = false;
    void services.projects.load(tripId).then((project) => {
      if (!project || cancelled) return;
      current = createEditor({ project, repository: services.projects, scheduler });
      setEditor(current);
    });
    // Saves pending changes when the page is hidden, which may be the last chance on mobile.
    const onHide = () => {
      if (document.visibilityState === "hidden") void current?.flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onHide);
      void current?.flush().finally(() => current?.dispose());
    };
  }, [tripId, services]);

  if (!editor) return <p className="app-message">{t("app.loading")}</p>;
  return <EditorView editor={editor} services={services} locale={locale} t={t} onClose={onClose} />;
}
