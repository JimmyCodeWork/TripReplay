import { readSettings, type Settings, updateSettings } from "./settings.ts";

/** What TripReplay uses the network for, each asked about on its own (docs/ui-design.md §2.2, ADR 0018). */
export type NetworkUse = "maps" | "updates" | "shortLinks";

const SETTING: Record<NetworkUse, keyof Settings & `askNetwork${string}`> = {
  maps: "askNetworkMaps",
  updates: "askNetworkUpdates",
  shortLinks: "askNetworkShortLinks",
};

/** A question waiting for the user's answer, shown by `NetworkPromptHost`. */
export interface PendingPrompt {
  readonly use: NetworkUse;
  /** `remember`: do not ask again for this use, which Settings can undo. */
  readonly answer: (allowed: boolean, remember: boolean) => void;
}

let pending: PendingPrompt | undefined;
const listeners = new Set<() => void>();
const notify = () => {
  for (const listener of listeners) listener();
};

export const networkPrompt = {
  get: (): PendingPrompt | undefined => pending,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

function storage(): Storage | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

/**
 * Asks the user before TripReplay uses the network for `use`, unless they chose not to be asked
 * again for it; resolves whether it may. A question already open is answered no, so that two
 * never stack.
 */
export function askNetwork(use: NetworkUse): Promise<boolean> {
  if (!readSettings(storage())[SETTING[use]]) return Promise.resolve(true);
  pending?.answer(false, false);
  return new Promise((resolve) => {
    const prompt: PendingPrompt = {
      use,
      answer(allowed, remember) {
        if (pending === prompt) {
          pending = undefined;
          notify();
        }
        if (allowed && remember) updateSettings({ [SETTING[use]]: false });
        resolve(allowed);
      },
    };
    pending = prompt;
    notify();
  });
}
