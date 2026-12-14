import {
  CATALOG_COUNTRIES,
  type MediaCount,
  REGION_CATALOG,
  shrinkTrip,
  tripMedia,
  WORLD_REGION,
} from "@tripreplay/app";
import type { Locale, Translate } from "@tripreplay/i18n";
import { LEGACY_PACKAGE_EXTENSION, PACKAGE_EXTENSION } from "@tripreplay/storage";
import { formatBytes, MapsDialog, PlaceSearchBox, TripList } from "@tripreplay/ui";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { type BackupProgress, backupBaseName, backupTrip, inspectBackup, restoreBackup } from "./backup.ts";
import { MapPreview } from "./MapPreview.tsx";
import { NetworkPromptHost } from "./NetworkPromptHost.tsx";
import { NoMapDialog } from "./NoMapDialog.tsx";
import { askNetwork } from "./network-prompt.ts";
import { PACKAGED } from "./platform.ts";
import { SettingsDialog } from "./SettingsDialog.tsx";
import type { Services } from "./services.ts";
import { openShortLink } from "./short-link.ts";
import { Workspace } from "./Workspace.tsx";

export interface AppProps {
  readonly services: Services;
  readonly locale: Locale;
  readonly t: Translate;
}

const FAVORITE_REGIONS_KEY = "tripreplay.favoriteRegions";

/** The regions marked as favorites in the maps dialog, remembered in this browser. */
function useFavoriteRegions(): [readonly string[], (id: string) => void] {
  const [favorites, setFavorites] = useState<readonly string[]>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(FAVORITE_REGIONS_KEY) ?? "[]");
      return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
    } catch {
      return [];
    }
  });
  const toggle = useCallback((id: string) => {
    setFavorites((current) => {
      const next = current.includes(id) ? current.filter((f) => f !== id) : [...current, id];
      try {
        localStorage.setItem(FAVORITE_REGIONS_KEY, JSON.stringify(next));
      } catch {
        // Storage can be unavailable, for example in a private window; favorites then last for this visit.
      }
      return next;
    });
  }, []);
  return [favorites, toggle];
}

/**
 * The device's position for "Use current location" in the maps dialog. It is read once, coarsely,
 * and never leaves the device; it is undefined where the browser has no geolocation.
 */
const locate =
  typeof navigator !== "undefined" && "geolocation" in navigator
    ? () =>
        new Promise<{ lon: number; lat: number }>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(
            ({ coords }) => resolve({ lon: coords.longitude, lat: coords.latitude }),
            reject,
            { enableHighAccuracy: false, timeout: 20_000, maximumAge: 10 * 60_000 },
          ),
        )
    : undefined;

type Screen = { readonly kind: "trips" } | { readonly kind: "trip"; readonly id: string } | { readonly kind: "maps" };

function MapsScreen({ services, locale, t }: AppProps) {
  const { regions, maps } = services;
  const entries = useSyncExternalStore(regions.subscribe, regions.getState);
  const ready = entries.filter((entry) => entry.status.kind === "ready");
  const [focus, setFocus] = useState<{ readonly lon: number; readonly lat: number } | undefined>();
  const [shownId, setShownId] = useState<string | undefined>();
  const shown =
    ready.find((entry) => entry.id === shownId) ?? ready.find((entry) => entry.id !== WORLD_REGION.id) ?? ready[0];
  const [favorites, toggleFavorite] = useFavoriteRegions();
  return (
    <div className="maps-screen">
      <section className="app-preview">
        <PlaceSearchBox
          search={maps.placeSearch}
          openShortLink={openShortLink}
          t={t}
          onSelect={({ location }) => {
            // Show the ready region that contains the place, so that its map is drawn.
            const containing = ready.find(
              ({ bounds: [w, s, e, n] }) =>
                location.lon >= w && location.lon <= e && location.lat >= s && location.lat <= n,
            );
            if (containing) setShownId(containing.id);
            setFocus(location);
          }}
        />
        <MapPreview maps={maps} region={shown} focus={focus} t={t} />
      </section>
      <MapsDialog
        manager={regions}
        catalog={REGION_CATALOG}
        countries={CATALOG_COUNTRIES}
        favorites={favorites}
        onToggleFavorite={toggleFavorite}
        locate={locate}
        overview={WORLD_REGION}
        onMobileData={onMobileData}
        confirmNetwork={() => askNetwork("maps")}
        locale={locale}
        t={t}
      />
    </div>
  );
}

/**
 * Whether the device is on mobile data, where the browser tells: the Network Information API,
 * which Chrome and the Android System WebView offer on Android. Elsewhere, the general advice in
 * Maps stands alone.
 */
function onMobileData(): boolean {
  const connection = (navigator as Navigator & { connection?: { type?: string } }).connection;
  return connection?.type === "cellular";
}

/** The screens of docs/ui-design.md §1: the trip list, the trip workspace and the maps dialog. */
export function App({ services, locale, t }: AppProps) {
  const { trips } = services;
  const list = useSyncExternalStore(trips.subscribe, trips.getState);
  const [screen, setScreen] = useState<Screen>({ kind: "trips" });
  /** Whether the notice that no map is downloaded is shown, once each time a trip opens without one. */
  const [noMap, setNoMap] = useState(false);
  const openTrip = (id: string) => {
    setScreen({ kind: "trip", id });
    setNoMap(!services.regions.getState().some((entry) => entry.status.kind === "ready"));
  };
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [status, setStatus] = useState<string | undefined>();
  /** A backup whose trip is already stored, waiting for the user to restore it as a copy or not. */
  const [conflict, setConflict] = useState<{ readonly file: File; readonly title: string } | undefined>();
  const restoreInput = useRef<HTMLInputElement>(null);
  /** A trip whose media is about to be made smaller, waiting for the user to confirm. */
  const [shrinking, setShrinking] = useState<
    | { readonly id: string; readonly title: string; readonly photos: MediaCount; readonly videos: MediaCount }
    | undefined
  >();
  /** Whether videos are made smaller too, in a backup or a trip; off unless chosen, as it is slow. */
  const [withVideos, setWithVideos] = useState(false);

  const failed = (key: "backup.failed" | "restore.failed") => (error: unknown) =>
    setStatus(t(key, { message: error instanceof Error ? error.message : String(error) }));
  /** A trip to back up, waiting for the user to choose full-size or smaller photos. */
  const [backingUp, setBackingUp] = useState<{ readonly id: string; readonly title: string } | undefined>();
  /** The name the backup is saved under, without its ending; the trip title and date at first. */
  const [backupName, setBackupName] = useState("");
  const askBackup = (id: string) => {
    setStatus(undefined);
    setWithVideos(false);
    const title = list.find((trip) => trip.id === id)?.title ?? "";
    setBackupName(backupBaseName(title));
    setBackingUp({ id, title });
  };
  const backup = (id: string, smaller: boolean) => {
    setBackingUp(undefined);
    setStatus(t("backup.working"));
    const shrink = smaller ? (withVideos ? "photosAndVideos" : "photos") : undefined;
    // The status follows the backup, changed only when the shown numbers change.
    let shown = "";
    const onProgress = (progress: BackupProgress) => {
      const text =
        progress.phase === "shrinking"
          ? t("backup.shrinking", { done: progress.done, total: progress.total })
          : t("backup.writing", {
              written: formatBytes(locale, progress.written),
              total: formatBytes(locale, progress.total),
              percent: progress.total > 0 ? Math.min(99, Math.floor((progress.written / progress.total) * 100)) : 0,
            });
      if (text !== shown) {
        shown = text;
        setStatus(text);
      }
    };
    backupTrip(services, id, t("backup.fileType"), {
      ...(shrink ? { shrink } : {}),
      onProgress,
      fileName: backupName,
    }).then((saved) => setStatus(saved ? t("backup.done") : undefined), failed("backup.failed"));
  };
  const restore = (file: File, asCopy?: { title: string }) => {
    setConflict(undefined);
    setStatus(t("restore.working"));
    restoreBackup(services, file, asCopy).then(
      (project) => setStatus(t("restore.done", { title: project.trip.title })),
      failed("restore.failed"),
    );
  };
  const shrinkFailed = (error: unknown) =>
    setStatus(t("shrink.failed", { message: error instanceof Error ? error.message : String(error) }));
  const askShrink = (id: string) => {
    setStatus(undefined);
    services.projects.load(id).then((project) => {
      if (!project) return;
      const { photos, videos } = tripMedia(project);
      setWithVideos(false);
      if (photos.count === 0 && videos.count === 0) setStatus(t("shrink.none"));
      else setShrinking({ id, title: project.trip.title, photos, videos });
    }, shrinkFailed);
  };
  const shrink = (target: { readonly id: string; readonly photos: MediaCount; readonly videos: MediaCount }) => {
    setShrinking(undefined);
    const total = target.photos.count + (withVideos ? target.videos.count : 0);
    setStatus(t("shrink.working", { done: 0, total }));
    shrinkTrip(target.id, {
      repository: services.projects,
      media: services.media,
      videos: withVideos,
      read: async (asset) => {
        const blob = await services.assets.open(asset.id);
        return blob && new File([blob], asset.fileName, { type: asset.mimeType });
      },
      newId: services.newId,
      onProgress: (done, total) => setStatus(t("shrink.working", { done, total })),
    }).then((result) => {
      setStatus(
        result.shrunk === 0
          ? t("shrink.none")
          : t("shrink.done", {
              count: result.shrunk,
              before: formatBytes(locale, result.before),
              after: formatBytes(locale, result.after),
            }),
      );
      void trips.refresh();
    }, shrinkFailed);
  };
  const chooseBackup = (file: File) => {
    setStatus(undefined);
    inspectBackup(services, file).then(({ project, exists }) => {
      if (exists) setConflict({ file, title: project.trip.title });
      else restore(file);
    }, failed("restore.failed"));
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>{t("app.name")}</h1>
        <nav className="app-nav">
          <button
            type="button"
            className="header-button"
            aria-current={screen.kind === "trips"}
            onClick={() => {
              void trips.refresh();
              setScreen({ kind: "trips" });
            }}
          >
            {t("header.trips")}
          </button>
          <button
            type="button"
            className="header-button"
            aria-current={screen.kind === "maps"}
            onClick={() => setScreen({ kind: "maps" })}
          >
            {t("header.maps")}
          </button>
          <SettingsDialog services={services} locale={locale} t={t} />
        </nav>
      </header>
      {screen.kind === "trips" && (
        <TripList
          trips={list}
          locale={locale}
          t={t}
          onOpen={openTrip}
          onCreate={() => {
            void trips.create(t("tripList.newTitle"), timeZone).then(openTrip);
          }}
          onRename={(id, title) => void trips.rename(id, title)}
          onDuplicate={(id) => {
            const title = list.find((trip) => trip.id === id)?.title ?? "";
            void trips.duplicate(id, t("tripList.copyTitle", { title }));
          }}
          onDelete={(id) => void trips.remove(id)}
          onBackup={askBackup}
          onShrink={askShrink}
          onRestore={() => restoreInput.current?.click()}
          status={status}
        />
      )}
      {screen.kind === "trips" && backingUp && (
        <div className="app-alert" role="alert">
          <p>{t("backup.choose", { title: backingUp.title })}</p>
          <label className="app-alert-option">
            <input type="checkbox" checked={withVideos} onChange={(event) => setWithVideos(event.target.checked)} />
            {t("backup.withVideos")}
          </label>
          <label className="app-alert-option app-file-name">
            {t("backup.fileName")}
            <input
              type="text"
              value={backupName}
              spellCheck={false}
              onChange={(event) => setBackupName(event.target.value)}
            />
            <span aria-hidden="true">{PACKAGE_EXTENSION}</span>
          </label>
          <div className="app-alert-actions">
            <button type="button" className="header-button" onClick={() => backup(backingUp.id, false)}>
              {t("backup.full")}
            </button>
            <button type="button" className="header-button" onClick={() => backup(backingUp.id, true)}>
              {t("backup.smaller")}
            </button>
            <button type="button" className="header-button" onClick={() => setBackingUp(undefined)}>
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}
      {screen.kind === "trips" && shrinking && (
        <div className="app-alert" role="alert">
          <p>
            {t("shrink.confirm", {
              title: shrinking.title,
              photos: shrinking.photos.count,
              photoSize: formatBytes(locale, shrinking.photos.bytes),
              videos: shrinking.videos.count,
              videoSize: formatBytes(locale, shrinking.videos.bytes),
            })}
          </p>
          {shrinking.videos.count > 0 && (
            <label className="app-alert-option">
              <input type="checkbox" checked={withVideos} onChange={(event) => setWithVideos(event.target.checked)} />
              {t("shrink.withVideos")}
            </label>
          )}
          <div className="app-alert-actions">
            <button
              type="button"
              className="header-button"
              disabled={shrinking.photos.count === 0 && !withVideos}
              onClick={() => shrink(shrinking)}
            >
              {t("shrink.start")}
            </button>
            <button type="button" className="header-button" onClick={() => setShrinking(undefined)}>
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}
      {screen.kind === "trips" && conflict && (
        <div className="app-alert" role="alert">
          <p>{t("restore.exists", { title: conflict.title })}</p>
          <div className="app-alert-actions">
            <button
              type="button"
              className="header-button"
              onClick={() => restore(conflict.file, { title: t("restore.copyTitle", { title: conflict.title }) })}
            >
              {t("restore.asCopy")}
            </button>
            <button type="button" className="header-button" onClick={() => setConflict(undefined)}>
              {t("common.cancel")}
            </button>
          </div>
        </div>
      )}
      <input
        ref={restoreInput}
        type="file"
        accept={`.zip,${LEGACY_PACKAGE_EXTENSION},application/zip`}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) chooseBackup(file);
        }}
      />
      {screen.kind === "trip" && (
        <Workspace
          key={screen.id}
          tripId={screen.id}
          services={services}
          locale={locale}
          t={t}
          onClose={() => {
            void trips.refresh();
            setScreen({ kind: "trips" });
          }}
        />
      )}
      {screen.kind === "trip" && noMap && (
        <NoMapDialog
          onClose={() => setNoMap(false)}
          onDownload={() => {
            setNoMap(false);
            setScreen({ kind: "maps" });
          }}
          t={t}
        />
      )}
      {screen.kind === "maps" && <MapsScreen services={services} locale={locale} t={t} />}
      <NetworkPromptHost t={t} />
      <footer className="app-footer">
        {PACKAGED ? (
          <NoticesButton t={t} />
        ) : (
          <a href="./THIRD-PARTY-NOTICES.txt" target="_blank" rel="noopener">
            {t("app.notices")}
          </a>
        )}
      </footer>
    </div>
  );
}

/**
 * The open-source licenses in the Android and Windows applications, whose WebViews do not open
 * the page's links in a window of their own: the notices file of the package, shown in a dialog (docs/license-policy.md §5).
 */
function NoticesButton({ t }: { readonly t: Translate }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState<string | undefined>();
  useEffect(() => {
    if (text !== undefined) dialog.current?.showModal();
  }, [text]);
  return (
    <>
      <button
        type="button"
        className="link-button"
        onClick={() =>
          void fetch("./THIRD-PARTY-NOTICES.txt")
            .then((response) => response.text())
            .then(setText)
        }
      >
        {t("app.notices")}
      </button>
      {text !== undefined && (
        <dialog ref={dialog} className="notices" aria-label={t("app.notices")} onClose={() => setText(undefined)}>
          <button type="button" className="header-button" onClick={() => dialog.current?.close()}>
            {t("common.close")}
          </button>
          <pre>{text}</pre>
        </dialog>
      )}
    </>
  );
}
