import type { BackgroundMessage } from "@/lib/messages";

const OVERLAY_ID = "keep-me-up-overlay";

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  main() {
    browser.runtime.onMessage.addListener((msg: BackgroundMessage) => {
      if (msg.type === "SHOW_OVERLAY") showOverlay(msg.phrase);
      if (msg.type === "HIDE_OVERLAY") hideOverlay();
    });
  },
});

function pauseMedia() {
  document.querySelectorAll<HTMLMediaElement>("video, audio").forEach((m) => {
    try {
      m.pause();
    } catch {
      /* ignore */
    }
  });
}

function showOverlay(phrase: string) {
  if (document.getElementById(OVERLAY_ID)) {
    // Already shown — just keep media paused.
    pauseMedia();
    return;
  }
  pauseMedia();

  const overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.setAttribute(
    "style",
    [
      "position:fixed",
      "inset:0",
      "z-index:2147483647",
      "background:#0f172a",
      "color:#f8fafc",
      "display:flex",
      "flex-direction:column",
      "align-items:center",
      "justify-content:center",
      "gap:20px",
      "padding:24px",
      "font-family:system-ui,sans-serif",
      "text-align:center",
    ].join(";"),
  );

  const title = document.createElement("h1");
  title.textContent = "⏳ Recentre-toi";
  title.setAttribute("style", "font-size:28px;margin:0");

  const ask = document.createElement("p");
  ask.textContent = "Recopie cette phrase pour débloquer :";
  ask.setAttribute("style", "margin:0;opacity:.8");

  const target = document.createElement("blockquote");
  target.textContent = phrase;
  target.setAttribute(
    "style",
    "font-size:18px;font-style:italic;max-width:600px;margin:0",
  );

  const input = document.createElement("textarea");
  input.setAttribute("rows", "2");
  input.setAttribute(
    "style",
    "width:min(600px,90vw);font-size:16px;padding:10px;border-radius:8px;border:none",
  );

  const feedback = document.createElement("p");
  feedback.setAttribute("style", "min-height:20px;margin:0;color:#fca5a5");

  input.addEventListener("input", () => {
    if (input.value.trim() === phrase.trim()) {
      feedback.textContent = "";
      void browser.runtime.sendMessage({ type: "UNLOCK" });
    }
  });

  overlay.append(title, ask, target, input, feedback);
  document.documentElement.appendChild(overlay);
  input.focus();

  // Keep media paused if the page tries to resume it while blocked.
  overlay.dataset.guard = "1";
  const guard = setInterval(() => {
    if (!document.getElementById(OVERLAY_ID)) {
      clearInterval(guard);
      return;
    }
    pauseMedia();
  }, 1000);
}

function hideOverlay() {
  document.getElementById(OVERLAY_ID)?.remove();
}
