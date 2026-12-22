import type { Asset, AssetId, IsoDate, LonLat, Project, TripId } from "@tripreplay/domain";
import type { FrameDescription, Timeline } from "@tripreplay/timeline";

/**
 * Ports the application layer needs from the outside world (docs/architecture.md §4.2). Adapters
 * implement them; tests use in-memory fakes. Ports for media, audio and the playback clock are
 * added together with their adapters.
 */

export type SaveResult =
  | { readonly kind: "saved"; readonly revision: number }
  /** The stored project has a different revision, for example because another tab saved it. */
  | { readonly kind: "conflict"; readonly storedRevision: number };

/** What the trip list shows of a trip, without loading it for editing; see `summarizeProject`. */
export interface TripSummary {
  readonly id: TripId;
  readonly title: string;
  readonly revision: number;
  readonly stopCount: number;
  /** Date of the first and the last stop; undefined while the trip has no stops. */
  readonly firstDate: IsoDate | undefined;
  readonly lastDate: IsoDate | undefined;
  /** Storage used by the trip's media in bytes. */
  readonly mediaBytes: number;
}

export interface ProjectRepository {
  load(id: TripId): Promise<Project | undefined>;
  /**
   * Saves the project if the stored revision equals `project.trip.revision` (or nothing is stored
   * yet), and stores it with the next revision.
   */
  save(project: Project): Promise<SaveResult>;
  list(): Promise<readonly TripSummary[]>;
  remove(id: TripId): Promise<void>;
}

/** Runs a callback once after a delay; returns a function that cancels it. */
export interface Scheduler {
  schedule(delayMs: number, callback: () => void): () => void;
}

/** Time for playback (docs/architecture.md §4.2): `requestAnimationFrame` in the browser, a fixed step for export. */
export interface Clock {
  /** Milliseconds from an arbitrary origin, increasing. */
  now(): number;
  /** Runs `callback` before the next frame is drawn; returns a function that cancels it. */
  requestFrame(callback: () => void): () => void;
}

/**
 * The preview's sound (docs/architecture.md §4.2): clip sound and music, mixed as each frame
 * describes them (FrameDescription.audio).
 */
export interface AudioPort {
  /**
   * Plays what `audio` describes while `playing`, at its positions and gains and at `rate` times
   * real time (1 when not given), and silences the rest.
   */
  render(audio: FrameDescription["audio"], playing: boolean, rate?: number): void;
  dispose(): void;
}

/** Where the preview draws frames: the map with the route, markers and overlays on top. */
export interface PreviewSurface {
  /** Size of the drawing area in CSS pixels. */
  resize(width: number, height: number): void;
  draw(timeline: Timeline, frame: FrameDescription): void;
  /**
   * Loads what the frames from `fromUs` to the end of `timeline` need, such as map tiles, so that
   * they play without waiting for them, reporting progress from 0 to 1. Without it nothing is loaded
   * in advance.
   */
  prepare?(timeline: Timeline, fromUs: number, options?: PrepareOptions): Promise<void>;
  destroy(): void;
}

export interface PrepareOptions {
  /**
   * Loads the detailed map only where the camera is within this many kilometres of a stop, and
   * elsewhere only the world overview, which is faster; undefined loads it everywhere.
   */
  readonly nearKm?: number | undefined;
  readonly onProgress?: (fraction: number) => void;
  /** Stops loading; the promise then rejects with the signal's reason. */
  readonly signal?: AbortSignal;
}

/**
 * Media files, stored by asset id. `File` is the adapter's readable file type, kept opaque here so
 * that the application layer does not depend on browser types.
 */
export interface AssetStore<File = unknown> {
  /**
   * Stores `byteSize` bytes from `source` under `id`. The file becomes visible only once it is
   * complete, so a failed or interrupted write never leaves a partial file under `id`.
   */
  put(id: AssetId, source: AsyncIterable<Uint8Array>, byteSize: number): Promise<void>;
  open(id: AssetId): Promise<File | undefined>;
  /** Removes the file; succeeds when it does not exist. */
  remove(id: AssetId): Promise<void>;
  list(): Promise<readonly AssetId[]>;
}

/** What the media adapter reads of a file before it is stored: the asset without its id. */
export type MediaInfo = Asset extends infer A ? (A extends Asset ? Omit<A, "id"> : never) : never;

/**
 * Reading and storing imported media (docs/architecture.md §4.2). Adapters throw `MediaFailure`
 * for files they cannot use. `File` is a file the user chose on the device.
 */
export interface MediaPort<File = unknown> {
  /** The file's name, as the import dialog shows it. */
  fileName(file: File): string;
  /** Reads the kind, size, dimensions, capture time and position of a file, and its content hash. */
  inspect(file: File, signal?: AbortSignal): Promise<MediaInfo>;
  /** Copies the file into the media store as asset `id`; it becomes visible only once complete. */
  store(file: File, id: AssetId, signal?: AbortSignal): Promise<void>;
  /** Removes a stored file that no project refers to, as after a cancelled import. */
  discard(id: AssetId): Promise<void>;
  /**
   * Whether the stored file of asset `id` holds exactly the bytes of `file`, compared in parts;
   * false when it is not stored. Absent where stored files cannot be read back.
   */
  sameContent?(file: File, id: AssetId): Promise<boolean>;
  /**
   * A smaller copy of a photo for the recap (docs/adr/0011-smaller-media.md), or undefined when it
   * cannot be made or would not be noticeably smaller. Absent where photos cannot be shrunk.
   */
  shrinkPhoto?(file: File): Promise<ShrunkMedia<File> | undefined>;
  /**
   * A smaller copy of a video, at most 1080p, or undefined when it cannot be made or would not be
   * noticeably smaller; much slower than a photo. Absent where videos cannot be shrunk.
   */
  shrinkVideo?(file: File, signal?: AbortSignal): Promise<ShrunkMedia<File> | undefined>;
}

/** A photo or video made smaller, with what changed of its asset. */
export interface ShrunkMedia<File = unknown> {
  readonly file: File;
  readonly byteSize: number;
  readonly width: number;
  readonly height: number;
  readonly mimeType: string;
}

/** A place found in the downloaded maps. */
export interface PlaceMatch {
  /** Name to show: Traditional Chinese where the map has it, otherwise the local name. */
  readonly label: string;
  /** Local name, for example 京都駅 when the label is 京都車站. */
  readonly name: string;
  /** Category, for example `locality` or `transit/railway_station`. */
  readonly kind: string;
  readonly location: LonLat;
}

/** Finds places by name in the downloaded maps, on the device (ADR 0006); best matches first. */
export interface PlaceSearch {
  search(query: string, limit?: number): Promise<readonly PlaceMatch[]>;
}

/** West, south, east, north in degrees; west is greater than east for a region across the Date Line. */
export type RegionBounds = readonly [west: number, south: number, east: number, north: number];

/**
 * A downloaded or partly downloaded map region, as the application stores it. `Data` belongs to the
 * MapRegions adapter, for example the names of the stored files; the application only keeps it.
 */
export interface StoredRegion<Data = unknown> {
  readonly id: string;
  readonly name: string;
  readonly bounds: RegionBounds;
  readonly release: string;
  readonly size: number;
  readonly data: Data;
  /** False while the download is incomplete. */
  readonly ready: boolean;
  /** A newer release being downloaded while this one stays in use. */
  readonly update?: { readonly release: string; readonly size: number; readonly data: Data };
}

export interface RegionRepository<Data = unknown> {
  list(): Promise<readonly StoredRegion<Data>[]>;
  save(region: StoredRegion<Data>): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface DownloadProgress {
  readonly completedBytes: number;
  readonly totalBytes: number;
}

/** A planned download: its size is known before anything is downloaded. */
export interface PlannedRegion<Data = unknown> {
  readonly size: number;
  readonly data: Data;
  /** Downloads what is not stored yet; rejects when `signal` aborts, keeping what was stored. */
  download(signal: AbortSignal, onProgress: (progress: DownloadProgress) => void): Promise<void>;
}

/** Map files the user opened, checked and ready to be copied into storage as a region. */
export interface PlannedFiles<Data = unknown> extends PlannedRegion<Data> {
  /** A name for the region, taken from the file names. */
  readonly name: string;
  readonly bounds: RegionBounds;
}

/**
 * Downloading and keeping map regions (docs/specification.md §4.1). Adapters throw `RegionFailure`
 * for failures the user can act on. `File` is a file the user opened from the device.
 */
export interface MapRegions<Data = unknown, File = unknown> {
  /** The newest map release offered by the download source. */
  latestRelease(signal?: AbortSignal): Promise<string>;
  plan(release: string, bounds: RegionBounds, regionId: string, signal?: AbortSignal): Promise<PlannedRegion<Data>>;
  /**
   * Checks map files the user opened from the device and plans copying them into storage as region
   * `regionId`; `download` then copies them. Reads only the headers and metadata of the files.
   */
  planFiles(files: readonly File[], regionId: string): Promise<PlannedFiles<Data>>;
  /** Bytes of the region already stored, for the progress of a paused download. */
  storedBytes(data: Data): Promise<number>;
  /** Verifies a completed download and makes the region usable, including its place search. */
  prepare(data: Data, signal?: AbortSignal): Promise<void>;
  /** Makes a stored region usable at start-up; false if its files are gone, as after eviction. */
  open(data: Data): Promise<boolean>;
  remove(data: Data): Promise<void>;
  /** Removes stored map files that belong to none of `keep`, such as those of an abandoned download. */
  removeUnused(keep: readonly Data[]): Promise<void>;
  /** Free storage in bytes, or undefined if the browser does not report it. */
  freeSpace(): Promise<number | undefined>;
}
