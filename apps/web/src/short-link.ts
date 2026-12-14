// Opening map short links, such as maps.app.goo.gl, in the installed applications
// (docs/adr/0018-network-prompts-and-short-links.md). A short link names no place itself: only its
// service knows where it leads, so the link is requested from that service, which answers with the
// full link, after the user agreed to use the network. The page cannot do this itself across sites,
// so the Android application uses Capacitor's native HTTP and the Windows application its host
// program. The Web application has no such way, and asks for the full link instead.

import { askNetwork } from "./network-prompt.ts";
import { DESKTOP, NATIVE } from "./platform.ts";

/** How long the service may take to answer. */
const TIMEOUT_MS = 20_000;

async function openInAndroid(url: string): Promise<string> {
  const { CapacitorHttp } = await import("@capacitor/core");
  const response = await CapacitorHttp.request({
    url,
    method: "GET",
    connectTimeout: TIMEOUT_MS,
    readTimeout: TIMEOUT_MS,
  });
  if (!response.url || response.url === url) throw new Error("The short link did not lead anywhere");
  return response.url;
}

/** The Windows host's messages, as WebView2 passes them; absent in a browser. */
interface HostChannel {
  postMessage(message: unknown): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
  removeEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
}

function openInWindows(url: string): Promise<string> {
  const host = (window as unknown as { chrome?: { webview?: HostChannel } }).chrome?.webview;
  if (!host) return Promise.reject(new Error("The Windows host is not there"));
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const done = (event: { data: unknown }) => {
      const answer = event.data as { type?: string; id?: string; url?: string | null };
      if (answer?.type !== "shortLinkOpened" || answer.id !== id) return;
      host.removeEventListener("message", done);
      clearTimeout(timer);
      if (answer.url) resolve(answer.url);
      else reject(new Error("The short link could not be opened"));
    };
    const timer = setTimeout(() => {
      host.removeEventListener("message", done);
      reject(new Error("The short link took too long"));
    }, TIMEOUT_MS);
    host.addEventListener("message", done);
    host.postMessage({ type: "openShortLink", id, url });
  });
}

/**
 * Opens a short link after asking the user, and gives the full link it leads to; undefined when
 * the user declined, a rejection when it could not be opened. Undefined in the Web application.
 */
export const openShortLink: ((url: string) => Promise<string | undefined>) | undefined =
  NATIVE || DESKTOP
    ? async (url) => {
        if (!(await askNetwork("shortLinks"))) return undefined;
        return NATIVE ? openInAndroid(url) : openInWindows(url);
      }
    : undefined;
