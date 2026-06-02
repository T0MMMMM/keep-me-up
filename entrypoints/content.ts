import type { BackgroundMessage } from "@/lib/messages";

const OVERLAY_ID = "keep-me-up-overlay";
const STYLE_ID = "keep-me-up-style";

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

// Concentric "target / refocus" icon (Lucide-style stroke, no emoji).
const TARGET_ICON = `
<svg viewBox="0 0 24 24" width="40" height="40" fill="none"
     stroke="#4f46e5" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="9"></circle>
  <circle cx="12" cy="12" r="5"></circle>
  <circle cx="12" cy="12" r="1.4" fill="#4f46e5" stroke="none"></circle>
</svg>`;

// Scoped styles, high-specificity + !important so host-page CSS can't bleed in.
const CSS = `
#${OVERLAY_ID}{position:fixed!important;inset:0!important;z-index:2147483647!important;
  display:flex!important;align-items:center!important;justify-content:center!important;
  padding:24px!important;margin:0!important;
  background:rgba(244,244,246,.72)!important;backdrop-filter:blur(8px)!important;
  -webkit-backdrop-filter:blur(8px)!important;
  font-family:system-ui,-apple-system,"Segoe UI",sans-serif!important;}
#${OVERLAY_ID} *{box-sizing:border-box!important;}
#${OVERLAY_ID} .kmu-card{width:min(440px,92vw)!important;background:#fff!important;
  border-radius:20px!important;padding:36px 32px!important;text-align:center!important;
  box-shadow:0 12px 40px rgba(17,24,39,.16),0 2px 8px rgba(17,24,39,.08)!important;
  border:1px solid rgba(17,24,39,.06)!important;}
#${OVERLAY_ID} .kmu-badge{width:72px!important;height:72px!important;margin:0 auto 20px!important;
  display:flex!important;align-items:center!important;justify-content:center!important;
  border-radius:50%!important;background:#eef2ff!important;}
#${OVERLAY_ID} .kmu-label{margin:0 0 6px!important;font-size:12px!important;font-weight:600!important;
  letter-spacing:.12em!important;text-transform:uppercase!important;color:#6b7280!important;}
#${OVERLAY_ID} .kmu-phrase{margin:0 0 22px!important;font-size:19px!important;line-height:1.5!important;
  font-weight:600!important;color:#111827!important;}
#${OVERLAY_ID} textarea{width:100%!important;min-height:64px!important;resize:none!important;
  font-family:inherit!important;font-size:15px!important;line-height:1.5!important;color:#111827!important;
  padding:12px 14px!important;border:1.5px solid #e5e7eb!important;border-radius:12px!important;
  background:#fff!important;outline:none!important;transition:border-color .15s!important;}
#${OVERLAY_ID} textarea:focus{border-color:#4f46e5!important;box-shadow:0 0 0 3px rgba(79,70,229,.12)!important;}
#${OVERLAY_ID} .kmu-hint{margin:12px 0 0!important;font-size:13px!important;color:#9ca3af!important;
  min-height:18px!important;}
#${OVERLAY_ID} .kmu-hint.kmu-ok{color:#059669!important;}`;

function showOverlay(phrase: string) {
  pauseMedia();
  if (document.getElementById(OVERLAY_ID)) return;

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.documentElement.appendChild(style);
  }

  const overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;

  const card = document.createElement("div");
  card.className = "kmu-card";

  const badge = document.createElement("div");
  badge.className = "kmu-badge";
  badge.innerHTML = TARGET_ICON;

  const label = document.createElement("p");
  label.className = "kmu-label";
  label.textContent = "Recentre-toi";

  const target = document.createElement("p");
  target.className = "kmu-phrase";
  target.textContent = phrase;

  const input = document.createElement("textarea");
  input.setAttribute("rows", "2");
  input.setAttribute("placeholder", "Recopie la phrase pour continuer…");
  input.setAttribute("autocomplete", "off");
  input.setAttribute("spellcheck", "false");

  const hint = document.createElement("p");
  hint.className = "kmu-hint";
  hint.textContent = "Recopie la phrase ci-dessus, à l'identique.";

  input.addEventListener("input", () => {
    if (input.value.trim() === phrase.trim()) {
      hint.textContent = "Débloqué.";
      hint.classList.add("kmu-ok");
      void browser.runtime.sendMessage({ type: "UNLOCK" });
    }
  });

  card.append(badge, label, target, input, hint);
  overlay.append(card);
  document.documentElement.appendChild(overlay);
  input.focus();

  // Keep media paused if the page tries to resume it while blocked.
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
