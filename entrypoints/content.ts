import type { BackgroundMessage } from "@/lib/messages";

const HOST_ID = "keep-me-up-overlay";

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

// Styles live INSIDE the shadow root, so the host page's CSS cannot reach them
// (no !important needed) and ours cannot leak out.
const SHADOW_CSS = `
:host { all: initial; }
* { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
.backdrop {
  position: fixed; inset: 0; display: flex; align-items: center; justify-content: center;
  padding: 24px; background: rgba(244,244,246,.72);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
}
.card {
  width: min(440px, 92vw); background: #fff; border-radius: 20px;
  padding: 36px 32px; text-align: center;
  box-shadow: 0 12px 40px rgba(17,24,39,.16), 0 2px 8px rgba(17,24,39,.08);
  border: 1px solid rgba(17,24,39,.06);
}
.badge {
  width: 72px; height: 72px; margin: 0 auto 20px; border-radius: 50%;
  background: #eef2ff; display: flex; align-items: center; justify-content: center;
}
.label {
  margin: 0 0 6px; font-size: 12px; font-weight: 600; letter-spacing: .12em;
  text-transform: uppercase; color: #6b7280;
}
.phrase { margin: 0 0 22px; font-size: 19px; line-height: 1.5; font-weight: 600; color: #111827; }
textarea {
  width: 100%; min-height: 64px; resize: none; font: inherit; font-size: 15px;
  line-height: 1.5; color: #111827; padding: 12px 14px; border: 1.5px solid #e5e7eb;
  border-radius: 12px; background: #fff; outline: none; transition: border-color .15s;
}
textarea:focus { border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79,70,229,.12); }
.hint { margin: 12px 0 0; font-size: 13px; color: #9ca3af; min-height: 18px; }
.hint.ok { color: #059669; }`;

function showOverlay(phrase: string) {
  pauseMedia();
  if (document.getElementById(HOST_ID)) return;

  // Host element lives in the page; everything visible lives in its shadow root.
  const host = document.createElement("div");
  host.id = HOST_ID;
  host.style.cssText =
    "position:fixed;inset:0;z-index:2147483647;margin:0;padding:0;border:0;";
  const shadow = host.attachShadow({ mode: "open" });

  shadow.innerHTML = `
    <style>${SHADOW_CSS}</style>
    <div class="backdrop">
      <div class="card">
        <div class="badge">${TARGET_ICON}</div>
        <p class="label">Recentre-toi</p>
        <p class="phrase"></p>
        <textarea rows="2" placeholder="Recopie la phrase pour continuer…"
                  autocomplete="off" spellcheck="false"></textarea>
        <p class="hint">Recopie la phrase ci-dessus, à l'identique.</p>
      </div>
    </div>`;

  const phraseEl = shadow.querySelector(".phrase") as HTMLElement;
  const input = shadow.querySelector("textarea") as HTMLTextAreaElement;
  const hint = shadow.querySelector(".hint") as HTMLElement;
  phraseEl.textContent = phrase;

  // Prevent the host page (e.g. YouTube keyboard shortcuts) from swallowing keys.
  for (const type of ["keydown", "keyup", "keypress"]) {
    input.addEventListener(type, (e) => e.stopPropagation());
  }

  input.addEventListener("input", () => {
    if (input.value.trim() === phrase.trim()) {
      hint.textContent = "Débloqué.";
      hint.classList.add("ok");
      void browser.runtime.sendMessage({ type: "UNLOCK" });
    }
  });

  document.documentElement.appendChild(host);
  // Focus after the element is in the DOM (next frame for reliability).
  requestAnimationFrame(() => input.focus());

  // Keep media paused if the page tries to resume it while blocked.
  const guard = setInterval(() => {
    if (!document.getElementById(HOST_ID)) {
      clearInterval(guard);
      return;
    }
    pauseMedia();
  }, 1000);
}

function hideOverlay() {
  document.getElementById(HOST_ID)?.remove();
}
