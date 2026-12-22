import { addStop, createProject, type Project, setTimeZone } from "@tripreplay/domain";
import { describe, expect, it } from "vitest";
import {
  applyCommand,
  captureDate,
  createMediaImport,
  distanceKm,
  MediaFailure,
  type MediaInfo,
  type MediaPort,
  prepareMusic,
  suggestStop,
} from "../src/index.ts";

const KYOTO_STATION = { lon: 135.7588, lat: 34.9858 };
const KIYOMIZU = { lon: 135.785, lat: 34.9949 };
const NARA = { lon: 135.8398, lat: 34.6851 };

function kyoto(): Project {
  let p = createProject({ id: "t", title: "Kansai", timeZone: "Asia/Tokyo", themeId: "classic" });
  p = addStop(p, {
    id: "station",
    name: "Kyoto Station",
    description: "",
    date: "2026-04-01",
    location: KYOTO_STATION,
  });
  p = addStop(p, { id: "kiyomizu", name: "Kiyomizu-dera", description: "", date: "2026-04-01", location: KIYOMIZU });
  p = addStop(p, { id: "nara", name: "Nara Park", description: "", date: "2026-04-02", location: NARA });
  return p;
}

const photo = (contentHash: string, extra: Partial<MediaInfo> = {}): MediaInfo =>
  ({
    kind: "photo",
    contentHash,
    fileName: `${contentHash}.jpg`,
    mimeType: "image/jpeg",
    byteSize: 1000,
    width: 4000,
    height: 3000,
    rotation: 0,
    ...extra,
  }) as MediaInfo;

describe("matching", () => {
  it("measures great-circle distances", () => {
    expect(distanceKm(KYOTO_STATION, NARA)).toBeCloseTo(34.24, 1);
    expect(distanceKm(KYOTO_STATION, KYOTO_STATION)).toBe(0);
  });

  it("reads the capture date in the trip's time zone", () => {
    expect(captureDate("2026-04-01T23:30:00", "Asia/Tokyo")).toBe("2026-04-01");
    // 15:30 UTC is already the next day in Tokyo.
    expect(captureDate("2026-04-01T15:30:00Z", "Asia/Tokyo")).toBe("2026-04-02");
    expect(captureDate("2026-04-01T15:30:00+09:00", "Asia/Tokyo")).toBe("2026-04-01");
    expect(captureDate("not a date", "Asia/Tokyo")).toBeUndefined();
  });

  it("suggests the nearest stop of the capture date", () => {
    const p = kyoto();
    const nearKiyomizu = { lon: 135.784, lat: 34.995 };
    expect(suggestStop(p, { captureTime: "2026-04-01T10:00:00", gps: nearKiyomizu })).toEqual({
      stopId: "kiyomizu",
      reason: "location",
    });
    // Taken in Kyoto on the Nara day: the nearest stop of that day, which is within reach.
    expect(suggestStop(p, { captureTime: "2026-04-02T09:00:00", gps: nearKiyomizu })?.stopId).toBe("nara");
    // No date: only a stop close by counts.
    expect(suggestStop(p, { gps: nearKiyomizu })?.stopId).toBe("kiyomizu");
    expect(suggestStop(p, { gps: { lon: 139.7, lat: 35.68 } })).toBeUndefined();
  });

  it("falls back to the first stop of the capture date without a position", () => {
    const p = kyoto();
    expect(suggestStop(p, { captureTime: "2026-04-02T09:00:00" })).toEqual({ stopId: "nara", reason: "date" });
    expect(suggestStop(p, { captureTime: "2026-05-01T09:00:00" })).toBeUndefined();
    expect(suggestStop(p, {})).toBeUndefined();
  });

  it("follows a corrected time zone", () => {
    const utc = "2026-04-01T16:00:00Z";
    expect(suggestStop(kyoto(), { captureTime: utc })?.stopId).toBe("nara");
    expect(suggestStop(setTimeZone(kyoto(), "Europe/London"), { captureTime: utc })?.stopId).toBe("station");
  });
});

/** A media port over named fake files: `bad` is unsupported, `broken` fails to store. */
class FakeMedia implements MediaPort<{ name: string; info?: MediaInfo }> {
  readonly stored = new Set<string>();
  readonly discarded: string[] = [];
  fileName = (file: { name: string }) => file.name;
  async inspect(file: { name: string; info?: MediaInfo }) {
    if (file.name === "bad") throw new MediaFailure("unsupported", "HEIC");
    return file.info ?? photo(file.name);
  }
  async store(file: { name: string }, id: string) {
    if (file.name === "broken") throw new Error("quota");
    this.stored.add(id);
  }
  async discard(id: string) {
    this.stored.delete(id);
    this.discarded.push(id);
  }
  /** Stored assets whose bytes differ from every file, as two long videos alike in their samples. */
  readonly differing = new Set<string>();
  readonly compared: string[] = [];
  async sameContent(_file: { name: string }, id: string) {
    this.compared.push(id);
    return !this.differing.has(id);
  }
}

function setup(files: { name: string; info?: MediaInfo }[], project = kyoto(), selectedStopId?: string) {
  const media = new FakeMedia();
  let next = 0;
  const session = createMediaImport({
    files,
    media,
    project: () => project,
    newId: () => `id${++next}`,
    selectedStopId,
  });
  return { media, session, project };
}

describe("sharing files with other trips", () => {
  const SAMPLED = "sha256-sampled:long";
  const video = (contentHash: string, byteSize: number): MediaInfo =>
    ({
      kind: "video",
      contentHash,
      fileName: "long.mp4",
      mimeType: "video/mp4",
      byteSize,
      width: 1920,
      height: 1080,
      rotation: 0,
      durationUs: 60_000_000,
      hasAudio: true,
    }) as MediaInfo;
  const stored = (info: MediaInfo, id: string) => ({ ...info, id }) as Project["assets"][number];

  function share(
    files: { name: string; info?: MediaInfo }[],
    others: Project["assets"][number][],
    options: { shrinkPhotos?: boolean; differing?: string[] } = {},
  ) {
    const media = new FakeMedia();
    for (const id of options.differing ?? []) media.differing.add(id);
    let next = 0;
    const project = kyoto();
    const session = createMediaImport({
      files,
      media,
      project: () => project,
      newId: () => `id${++next}`,
      selectedStopId: "station",
      otherAssets: async () => others,
      ...(options.shrinkPhotos ? { shrinkPhotos: true } : {}),
    });
    return { media, session, project };
  }

  it("uses another trip's stored file instead of storing the same file again", async () => {
    const { media, session, project } = share([{ name: "a" }], [stored(photo("a"), "other-a")]);
    await session.run();
    expect(session.getState().items[0]).toMatchObject({ status: "ready", asset: { id: "other-a" } });
    expect(media.stored.size).toBe(0);
    // A hash of the whole file decides alone.
    expect(media.compared).toEqual([]);
    const command = await session.finish();
    if (command?.type !== "importMedia") throw new Error("no command");
    expect(command.assets.map((a) => a.id)).toEqual(["other-a"]);
    expect(applyCommand(project, command).clips.at(-1)?.assetId).toBe("other-a");
    // Its file is not removed when the import ends.
    expect(media.discarded).toEqual([]);
  });

  it("compares every byte of a long video before sharing it, and stores it when they differ", async () => {
    const same = share([{ name: "v", info: video(SAMPLED, 900e6) }], [stored(video(SAMPLED, 900e6), "other-v")]);
    await same.session.run();
    expect(same.media.compared).toEqual(["other-v"]);
    expect(same.session.getState().items[0]?.asset?.id).toBe("other-v");

    const alike = share([{ name: "v", info: video(SAMPLED, 900e6) }], [stored(video(SAMPLED, 900e6), "other-v")], {
      differing: ["other-v"],
    });
    await alike.session.run();
    expect(alike.session.getState().items[0]?.asset?.id).toBe("id1");
    expect(alike.media.stored.has("id1")).toBe(true);

    // A different size is never the same file, without reading it.
    const sized = share([{ name: "v", info: video(SAMPLED, 900e6) }], [stored(video(SAMPLED, 800e6), "other-v")]);
    await sized.session.run();
    expect(sized.media.compared).toEqual([]);
    expect(sized.session.getState().items[0]?.asset?.id).toBe("id1");
  });

  it("shares another trip's smaller copy only where the import would make one anyway", async () => {
    const smaller = stored({ ...photo("a"), byteSize: 200 } as MediaInfo, "other-small");
    const plain = share([{ name: "a" }], [smaller]);
    await plain.session.run();
    expect(plain.session.getState().items[0]?.asset?.id).toBe("id1");
    const shrinking = share([{ name: "a" }], [smaller], { shrinkPhotos: true });
    await shrinking.session.run();
    expect(shrinking.session.getState().items[0]?.asset?.id).toBe("other-small");
  });

  it("counts a long video in the trip as a duplicate only when every byte is the same", async () => {
    let project = kyoto();
    const existing = stored(video(SAMPLED, 900e6), "v1");
    project = applyCommand(project, {
      type: "importMedia",
      assets: [existing],
      clips: [{ id: "c1" as never, stopId: "station", assetId: "v1" }],
    });
    const run = async (differing: string[]) => {
      const media = new FakeMedia();
      for (const id of differing) media.differing.add(id);
      const session = createMediaImport<{ name: string; info?: MediaInfo }>({
        files: [{ name: "v", info: video(SAMPLED, 900e6) }],
        media,
        project: () => project,
        newId: () => "new",
      });
      await session.run();
      return session.getState().items[0]?.status;
    };
    expect(await run([])).toBe("duplicate");
    expect(await run(["v1"])).toBe("ready");
  });
});

describe("shrinking photos at import", () => {
  it("stores the smaller copy with its size, and keeps the original's hash for duplicates", async () => {
    const media = new FakeMedia();
    const stored: string[] = [];
    media.store = async (file: { name: string }, id: string) => {
      stored.push(file.name);
      media.stored.add(id);
    };
    const shrink = Object.assign(media, {
      shrinkPhoto: async (file: { name: string }) =>
        file.name === "small"
          ? undefined
          : { file: { name: `${file.name}-small` }, byteSize: 200, width: 2560, height: 1920, mimeType: "image/jpeg" },
    });
    let next = 0;
    const session = createMediaImport({
      files: [{ name: "big" }, { name: "small" }],
      media: shrink,
      project: kyoto,
      newId: () => `id${++next}`,
      shrinkPhotos: true,
    });
    await session.run();
    expect(stored).toEqual(["big-small", "small"]);
    const [big, small] = session.getState().items.map((item) => item.asset);
    expect(big).toMatchObject({ contentHash: "big", byteSize: 200, width: 2560, height: 1920, mimeType: "image/jpeg" });
    expect(small).toMatchObject({ contentHash: "small", byteSize: 1000, width: 4000 });
  });

  it("makes videos smaller only when asked", async () => {
    const video = {
      ...photo("v"),
      kind: "video",
      durationUs: 5_000_000,
      hasAudio: true,
      mimeType: "video/quicktime",
    } as MediaInfo;
    const shrunk: string[] = [];
    const media = Object.assign(new FakeMedia(), {
      shrinkVideo: async (file: { name: string; info?: MediaInfo }) => {
        shrunk.push(file.name);
        const copy: { name: string; info?: MediaInfo } = { name: "small" };
        return { file: copy, byteSize: 100, width: 1920, height: 1080, mimeType: "video/mp4" };
      },
    });
    const run = async (shrinkVideos: boolean) => {
      const session = createMediaImport<{ name: string; info?: MediaInfo }>({
        files: [{ name: "v", info: video }],
        media,
        project: kyoto,
        newId: () => "x",
        shrinkVideos,
      });
      await session.run();
      return session.getState().items[0]?.asset;
    };
    expect(await run(false)).toMatchObject({ byteSize: 1000, mimeType: "video/quicktime" });
    expect(await run(true)).toMatchObject({ byteSize: 100, width: 1920, mimeType: "video/mp4", durationUs: 5_000_000 });
    expect(shrunk).toEqual(["v"]);
  });

  it("stores originals unless asked", async () => {
    const media = Object.assign(new FakeMedia(), {
      shrinkPhoto: async () => {
        throw new Error("not asked");
      },
    });
    const session = createMediaImport({ files: [{ name: "a" }], media, project: kyoto, newId: () => "x" });
    await session.run();
    expect(session.getState().items[0]?.asset).toMatchObject({ byteSize: 1000 });
  });
});

describe("media import", () => {
  it("reads, stores and suggests stops, and adds only what the user accepted", async () => {
    const { media, session, project } = setup([
      { name: "a", info: photo("a", { captureTime: "2026-04-01T15:00:00", gps: KIYOMIZU }) },
      { name: "b", info: photo("b", { captureTime: "2026-04-01T09:00:00", gps: KIYOMIZU }) },
      { name: "c", info: photo("c", { captureTime: "2026-04-02T12:00:00" }) },
      { name: "d" },
    ]);
    await session.run();
    const state = session.getState();
    expect(state).toMatchObject({ phase: "review", completed: 4, total: 4 });
    expect(state.items.map((i) => [i.status, i.suggestion?.stopId, i.accepted])).toEqual([
      ["ready", "kiyomizu", false],
      ["ready", "kiyomizu", false],
      ["ready", "nara", false],
      ["ready", undefined, false],
    ]);
    expect(await setup([]).session.finish()).toBeUndefined();

    session.accept(0);
    session.accept(1);
    session.choose(3, "station");
    const command = await session.finish();
    expect(command?.type).toBe("importMedia");
    if (command?.type !== "importMedia") throw new Error("no command");
    // b was taken before a, so it plays first; d has no time and comes last; c was not accepted,
    // so its file is removed.
    expect(command.clips.map((c) => [c.stopId, c.assetId])).toEqual([
      ["kiyomizu", "id2"],
      ["kiyomizu", "id1"],
      ["station", "id4"],
    ]);
    expect(media.discarded).toEqual(["id3"]);
    const next = applyCommand(project, command);
    expect(next.assets).toHaveLength(3);
    expect(next.clips.filter((c) => c.stopId === "kiyomizu").map((c) => c.assetId)).toEqual(["id2", "id1"]);
  });

  it("takes more files while it is open, and reads them after the others", async () => {
    const { session } = setup([{ name: "a" }], kyoto(), "nara");
    await session.run();
    expect(session.getState()).toMatchObject({ phase: "review", completed: 1, total: 1 });
    // Dropped in after the first one was read: the import reads again, then returns to review.
    session.add([{ name: "b" }, { name: "a" }]);
    expect(session.getState()).toMatchObject({ phase: "reading", total: 3 });
    expect(session.getState().items.map((i) => [i.index, i.fileName, i.status])).toEqual([
      [0, "a", "ready"],
      [1, "b", "waiting"],
      [2, "a", "waiting"],
    ]);
    await session.run();
    const state = session.getState();
    expect(state).toMatchObject({ phase: "review", completed: 3, total: 3 });
    // The second a is the same file as the first: a duplicate. b goes to the selected stop.
    expect(state.items.map((i) => [i.status, i.stopId])).toEqual([
      ["ready", "nara"],
      ["ready", "nara"],
      ["duplicate", undefined],
    ]);
    const command = await session.finish();
    if (command?.type !== "importMedia") throw new Error("no command");
    expect(command.clips).toHaveLength(2);
  });

  it("reads files added while it is still reading", async () => {
    const { session } = setup([{ name: "a" }, { name: "b" }]);
    const reading = session.run();
    session.add([{ name: "c" }]);
    await reading;
    await session.run();
    expect(session.getState()).toMatchObject({ phase: "review", completed: 3, total: 3 });
    expect(session.getState().items.map((i) => i.status)).toEqual(["ready", "ready", "ready"]);
  });

  it("puts every item at the stop selected when the import began, keeping its suggestion", async () => {
    const { session } = setup(
      [{ name: "a", info: photo("a", { captureTime: "2026-04-01T15:00:00", gps: KIYOMIZU }) }, { name: "b" }],
      kyoto(),
      "nara",
    );
    await session.run();
    expect(session.getState().items.map((i) => [i.suggestion?.stopId, i.stopId, i.accepted])).toEqual([
      ["kiyomizu", "nara", true],
      [undefined, "nara", true],
    ]);
    // The suggestion can still be chosen instead.
    session.choose(0, "kiyomizu");
    expect(session.getState().items[0]).toMatchObject({ stopId: "kiyomizu", accepted: true });
    session.refresh();
    expect(session.getState().items[1]).toMatchObject({ stopId: "nara", accepted: true });
    // A stop that no longer exists is not chosen.
    const gone = setup([{ name: "c" }], kyoto(), "removed").session;
    await gone.run();
    expect(gone.getState().items[0]?.stopId).toBeUndefined();
  });

  it("accepts every suggestion at once and keeps manual choices on refresh", async () => {
    const { session } = setup([
      { name: "a", info: photo("a", { captureTime: "2026-04-01T15:00:00Z" }) },
      { name: "b", info: photo("b", { captureTime: "2026-04-01T09:00:00" }) },
    ]);
    await session.run();
    session.choose(1, "nara");
    session.refresh();
    expect(session.getState().items.map((i) => [i.stopId, i.accepted])).toEqual([
      ["nara", false],
      ["nara", true],
    ]);
    session.acceptAll();
    expect(session.getState().items.every((i) => i.accepted)).toBe(true);
    session.choose(0, undefined);
    expect(session.getState().items[0]).toMatchObject({ accepted: false });
    expect(session.getState().items[0]?.stopId).toBeUndefined();
  });

  it("skips duplicates and reports files it cannot use", async () => {
    const project = applyCommand(kyoto(), {
      type: "importMedia",
      assets: [{ ...photo("known"), id: "old" }] as never,
      clips: [{ id: "c-old" as never, stopId: "station" as never, assetId: "old" as never }],
    });
    const { session, media } = setup(
      [{ name: "known" }, { name: "x" }, { name: "x" }, { name: "bad" }, { name: "broken" }],
      project,
    );
    await session.run();
    expect(session.getState().items.map((i) => i.status)).toEqual([
      "duplicate",
      "ready",
      "duplicate",
      "unsupported",
      "failed",
    ]);
    expect(media.stored.size).toBe(1);
  });

  it("brings back a file whose clip was removed, without storing it again", async () => {
    let project = applyCommand(kyoto(), {
      type: "importMedia",
      assets: [{ ...photo("known"), id: "old" }] as never,
      clips: [{ id: "c-old" as never, stopId: "station" as never, assetId: "old" as never }],
    });
    project = applyCommand(project, { type: "removeClip", id: "c-old" as never });
    const { session, media } = setup([{ name: "known" }], project);
    await session.run();
    expect(session.getState().items[0]).toMatchObject({ status: "ready", asset: { id: "old" } });
    expect(media.stored.size).toBe(0);
    session.choose(0, "kiyomizu" as never);
    const command = await session.finish();
    expect(command).toMatchObject({ type: "importMedia", assets: [], clips: [{ stopId: "kiyomizu", assetId: "old" }] });
    const restored = applyCommand(project, command as never);
    expect(restored.clips.map((c) => c.assetId)).toEqual(["old"]);
    expect(restored.assets).toHaveLength(1);
  });

  it("removes every stored file when cancelled", async () => {
    const { session, media } = setup([{ name: "a" }, { name: "b" }]);
    await session.run();
    await session.cancel();
    expect(media.stored.size).toBe(0);
  });
});

describe("prepareMusic", () => {
  const song = {
    name: "song.mp3",
    info: {
      kind: "audio",
      contentHash: "song",
      fileName: "song.mp3",
      mimeType: "audio/mpeg",
      byteSize: 9,
      durationUs: 180_000_000,
    } as MediaInfo,
  };

  it("stores a music file and adds it as a track in one step, reusing a known file", async () => {
    const media = new FakeMedia();
    let next = 0;
    const options = { media, project: kyoto, newId: () => `m${++next}` };
    const command = await prepareMusic(song, options);
    expect(command).toMatchObject({
      type: "addMusic",
      trackId: "m2",
      assetId: "m1",
      asset: { id: "m1", kind: "audio" },
    });
    expect(media.stored.has("m1")).toBe(true);
    const withSong = applyCommand(kyoto(), command);
    expect(withSong.music).toMatchObject([{ id: "m2", assetId: "m1", startUs: 0, outUs: 180_000_000 }]);
    const again = await prepareMusic(song, { ...options, project: () => withSong });
    expect(again).toEqual({ type: "addMusic", trackId: "m3", assetId: "m1" });
    expect(applyCommand(withSong, again).music).toHaveLength(2);
  });

  it("rejects photos, and music in the photo and video import", async () => {
    await expect(
      prepareMusic({ name: "a" }, { media: new FakeMedia(), project: kyoto, newId: () => "x" }),
    ).rejects.toThrow(MediaFailure);
    const { session } = setup([song]);
    await session.run();
    expect(session.getState().items[0]?.status).toBe("unsupported");
  });
});
