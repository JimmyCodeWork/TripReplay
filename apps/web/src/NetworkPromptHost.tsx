import type { MessageKey, Translate } from "@tripreplay/i18n";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { type NetworkUse, networkPrompt } from "./network-prompt.ts";
import { PACKAGED } from "./platform.ts";

const TEXT: Record<NetworkUse, MessageKey> = {
  maps: "network.maps",
  updates: "network.updates",
  shortLinks: "network.shortLinks",
};

/**
 * The question asked before TripReplay uses the network (network-prompt.ts): what it connects to
 * and what that service can learn, with "Don't ask again", which Settings can undo.
 */
export function NetworkPromptHost({ t }: { readonly t: Translate }) {
  const pending = useSyncExternalStore(networkPrompt.subscribe, networkPrompt.get);
  const dialog = useRef<HTMLDialogElement>(null);
  const [remember, setRemember] = useState(false);
  const titleId = useId();
  useEffect(() => {
    if (!pending) return;
    setRemember(false);
    dialog.current?.showModal?.();
  }, [pending]);
  if (!pending) return null;
  const text = pending.use === "updates" && PACKAGED ? t("network.updatesFromGitHub") : t(TEXT[pending.use]);
  return (
    <dialog
      ref={dialog}
      className="app-dialog"
      aria-labelledby={titleId}
      onClose={(event) => {
        event.stopPropagation();
        // Escape and the dialog's own closing mean no, unless "Use" answered first.
        pending.answer(false, false);
      }}
    >
      <h2 id={titleId}>{t("network.title")}</h2>
      <p>{text}</p>
      <label className="app-alert-option">
        <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
        {t("network.remember")}
      </label>
      <div className="app-alert-actions">
        <button type="button" className="header-button" onClick={() => dialog.current?.close()}>
          {t("common.cancel")}
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() => {
            pending.answer(true, remember);
            dialog.current?.close();
          }}
        >
          {t("network.use")}
        </button>
      </div>
    </dialog>
  );
}
