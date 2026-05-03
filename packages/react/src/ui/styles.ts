// CSS-variable-based theme + component styles for wisp UI.
// Injected once on first render. Devs override any --wisp-* var to restyle.

const STYLE_ID = "wisp-styles";

export const CSS = `
:root {
  /* Surfaces */
  --wisp-bg:           #ffffff;
  --wisp-bg-elevated:  rgba(255, 255, 255, 0.85);
  --wisp-fg:           #0b1020;
  --wisp-muted:        #64748b;
  --wisp-subtle:       #f1f5f9;
  --wisp-border:       rgba(15, 23, 42, 0.08);
  --wisp-border-strong:rgba(15, 23, 42, 0.14);

  /* Brand */
  --wisp-accent:       #6d6dff;
  --wisp-accent-2:     #b27bff;
  --wisp-accent-fg:    #ffffff;
  --wisp-accent-glow:  rgba(109, 109, 255, 0.45);
  --wisp-status:       #34d399;

  /* Motion + form */
  --wisp-radius:       18px;
  --wisp-radius-sm:    10px;
  --wisp-shadow-sm:    0 1px 2px rgba(15, 23, 42, 0.06);
  --wisp-shadow-md:    0 8px 24px -8px rgba(15, 23, 42, 0.18),
                       0 2px 8px -2px rgba(15, 23, 42, 0.08);
  --wisp-shadow-lg:    0 24px 64px -16px rgba(15, 23, 42, 0.32),
                       0 8px 24px -8px rgba(15, 23, 42, 0.16),
                       0 0 0 1px rgba(255, 255, 255, 0.06) inset;
  --wisp-bubble-shadow:0 18px 40px -10px rgba(99, 102, 241, 0.5),
                       0 8px 16px -4px rgba(15, 23, 42, 0.18);

  --wisp-font:         ui-sans-serif, system-ui, -apple-system, "Inter",
                       "Segoe UI", Roboto, sans-serif;
  --wisp-font-mono:    ui-monospace, SFMono-Regular, Menlo, "JetBrains Mono", monospace;
  --wisp-ease:         cubic-bezier(0.32, 0.72, 0, 1);
}

@media (prefers-color-scheme: dark) {
  :root {
    --wisp-bg:           #0a0d18;
    --wisp-bg-elevated:  rgba(15, 19, 33, 0.85);
    --wisp-fg:           #f4f6fb;
    --wisp-muted:        #8a93a6;
    --wisp-subtle:       #131829;
    --wisp-border:       rgba(255, 255, 255, 0.06);
    --wisp-border-strong:rgba(255, 255, 255, 0.12);
    --wisp-accent:       #9b9bff;
    --wisp-accent-2:     #c89bff;
    --wisp-accent-fg:    #0a0d18;
    --wisp-accent-glow:  rgba(155, 155, 255, 0.5);
    --wisp-status:       #4ade80;
    --wisp-shadow-lg:    0 24px 64px -12px rgba(0, 0, 0, 0.7),
                         0 8px 24px -8px rgba(0, 0, 0, 0.5),
                         0 0 0 1px rgba(255, 255, 255, 0.04) inset;
    --wisp-bubble-shadow:0 18px 40px -10px rgba(155, 155, 255, 0.45),
                         0 8px 16px -4px rgba(0, 0, 0, 0.5);
  }
}

[data-wisp-theme="light"] {
  --wisp-bg: #ffffff; --wisp-bg-elevated: rgba(255,255,255,0.85);
  --wisp-fg: #0b1020; --wisp-muted: #64748b; --wisp-subtle: #f1f5f9;
  --wisp-border: rgba(15,23,42,0.08); --wisp-border-strong: rgba(15,23,42,0.14);
  --wisp-accent: #6d6dff; --wisp-accent-2: #b27bff; --wisp-accent-fg: #ffffff;
  --wisp-accent-glow: rgba(109,109,255,0.45); --wisp-status: #34d399;
  --wisp-shadow-lg: 0 24px 64px -16px rgba(15,23,42,0.32),
                    0 8px 24px -8px rgba(15,23,42,0.16),
                    0 0 0 1px rgba(255,255,255,0.06) inset;
  --wisp-bubble-shadow: 0 18px 40px -10px rgba(99,102,241,0.5),
                        0 8px 16px -4px rgba(15,23,42,0.18);
}
[data-wisp-theme="dark"] {
  --wisp-bg: #0a0d18; --wisp-bg-elevated: rgba(15,19,33,0.85);
  --wisp-fg: #f4f6fb; --wisp-muted: #8a93a6; --wisp-subtle: #131829;
  --wisp-border: rgba(255,255,255,0.06); --wisp-border-strong: rgba(255,255,255,0.12);
  --wisp-accent: #9b9bff; --wisp-accent-2: #c89bff; --wisp-accent-fg: #0a0d18;
  --wisp-accent-glow: rgba(155,155,255,0.5); --wisp-status: #4ade80;
  --wisp-shadow-lg: 0 24px 64px -12px rgba(0,0,0,0.7),
                    0 8px 24px -8px rgba(0,0,0,0.5),
                    0 0 0 1px rgba(255,255,255,0.04) inset;
  --wisp-bubble-shadow: 0 18px 40px -10px rgba(155,155,255,0.45),
                        0 8px 16px -4px rgba(0,0,0,0.5);
}

/* ─── Trigger bubble ──────────────────────────────────────────────────────── */

.wisp-trigger {
  position: fixed; z-index: 2147483000;
  width: 56px; height: 56px;
  border: none; border-radius: 9999px;
  background:
    radial-gradient(120% 120% at 30% 20%, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 55%),
    linear-gradient(135deg, var(--wisp-accent) 0%, var(--wisp-accent-2) 100%);
  color: var(--wisp-accent-fg);
  display: inline-flex; align-items: center; justify-content: center;
  box-shadow: var(--wisp-bubble-shadow);
  cursor: pointer;
  font-family: var(--wisp-font);
  transition: transform 220ms var(--wisp-ease),
              box-shadow 220ms var(--wisp-ease),
              filter 220ms var(--wisp-ease);
  animation: wisp-breathe 4.5s ease-in-out infinite;
}
.wisp-trigger::before {
  /* outer halo */
  content: ""; position: absolute; inset: -4px;
  border-radius: 9999px; pointer-events: none;
  background: radial-gradient(closest-side, var(--wisp-accent-glow) 0%, transparent 70%);
  opacity: 0; transition: opacity 280ms var(--wisp-ease);
}
.wisp-trigger:hover { transform: translateY(-2px) scale(1.03); }
.wisp-trigger:hover::before { opacity: 0.9; }
.wisp-trigger:active { transform: translateY(0) scale(0.98); }
.wisp-trigger:focus-visible {
  outline: none;
  box-shadow: var(--wisp-bubble-shadow),
              0 0 0 3px var(--wisp-bg),
              0 0 0 5px var(--wisp-accent);
}
.wisp-trigger[data-pos="bottom-right"] { right: 22px; bottom: 22px; }
.wisp-trigger[data-pos="bottom-left"]  { left:  22px; bottom: 22px; }
.wisp-trigger[data-pos="top-right"]    { right: 22px; top:    22px; }
.wisp-trigger[data-pos="top-left"]     { left:  22px; top:    22px; }

.wisp-trigger__icon {
  display: inline-flex;
  transition: transform 360ms var(--wisp-ease);
}
.wisp-trigger:hover .wisp-trigger__icon { transform: rotate(18deg); }

.wisp-trigger__status {
  position: absolute; right: 6px; bottom: 6px;
  width: 10px; height: 10px; border-radius: 9999px;
  background: var(--wisp-status);
  box-shadow: 0 0 0 2px var(--wisp-bg);
}
.wisp-trigger__status::after {
  content: ""; position: absolute; inset: -3px;
  border-radius: 9999px; background: var(--wisp-status);
  opacity: 0.45; animation: wisp-pulse 1.6s ease-out infinite;
}

@keyframes wisp-breathe {
  0%, 100% { box-shadow: var(--wisp-bubble-shadow); }
  50%      { box-shadow: var(--wisp-bubble-shadow),
                         0 0 0 6px var(--wisp-accent-glow); }
}
@keyframes wisp-pulse {
  0%   { transform: scale(0.6); opacity: 0.5; }
  100% { transform: scale(1.7); opacity: 0; }
}

/* ─── Panel ───────────────────────────────────────────────────────────────── */

.wisp-overlay {
  position: fixed; inset: 0;
  background: rgba(8, 10, 24, 0.4);
  backdrop-filter: blur(2px);
  z-index: 2147483001;
  animation: wisp-fade-in 220ms var(--wisp-ease);
}
.wisp-panel {
  position: fixed; z-index: 2147483002;
  width: min(420px, calc(100vw - 24px));
  height: min(640px, calc(100vh - 48px));
  background: var(--wisp-bg-elevated);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  color: var(--wisp-fg);
  border: 1px solid var(--wisp-border-strong);
  border-radius: var(--wisp-radius);
  box-shadow: var(--wisp-shadow-lg);
  display: flex; flex-direction: column; overflow: hidden;
  font-family: var(--wisp-font);
  animation: wisp-panel-in 360ms var(--wisp-ease);
  transform-origin: bottom right;
}
.wisp-panel[data-pos="bottom-right"] { right: 22px; bottom: 92px; transform-origin: bottom right; }
.wisp-panel[data-pos="bottom-left"]  { left:  22px; bottom: 92px; transform-origin: bottom left; }
.wisp-panel[data-pos="top-right"]    { right: 22px; top:    92px; transform-origin: top right; }
.wisp-panel[data-pos="top-left"]     { left:  22px; top:    92px; transform-origin: top left; }

.wisp-panel::before {
  /* gradient accent line at the top */
  content: ""; position: absolute; inset: 0 0 auto 0; height: 1px;
  background: linear-gradient(90deg,
    transparent 0%,
    var(--wisp-accent) 30%, var(--wisp-accent-2) 70%,
    transparent 100%);
  opacity: 0.7;
}

@keyframes wisp-fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}
@keyframes wisp-panel-in {
  from { opacity: 0; transform: translateY(12px) scale(0.96); }
  to   { opacity: 1; transform: translateY(0)    scale(1); }
}

/* ─── Chat layout ─────────────────────────────────────────────────────────── */

.wisp-chat {
  display: flex; flex-direction: column; height: 100%;
  background: transparent; color: var(--wisp-fg);
  font-family: var(--wisp-font);
}
.wisp-chat__header {
  padding: 14px 16px 12px;
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--wisp-border);
}
.wisp-chat__title {
  display: flex; align-items: center; gap: 10px;
  font-weight: 600; font-size: 14px; letter-spacing: -0.01em;
}
.wisp-chat__avatar {
  width: 28px; height: 28px; border-radius: 8px;
  background: linear-gradient(135deg, var(--wisp-accent), var(--wisp-accent-2));
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--wisp-accent-fg);
  box-shadow: 0 4px 10px -2px var(--wisp-accent-glow);
}
.wisp-chat__status-dot {
  width: 6px; height: 6px; border-radius: 9999px;
  background: var(--wisp-status);
  box-shadow: 0 0 8px var(--wisp-status);
  display: inline-block;
}
.wisp-chat__close {
  background: transparent; border: none; cursor: pointer;
  color: var(--wisp-muted);
  padding: 6px; border-radius: 8px;
  display: inline-flex; align-items: center; justify-content: center;
  transition: color 160ms var(--wisp-ease), background 160ms var(--wisp-ease);
}
.wisp-chat__close:hover { color: var(--wisp-fg); background: var(--wisp-subtle); }
.wisp-chat__close:focus-visible {
  outline: none; box-shadow: 0 0 0 2px var(--wisp-accent);
}

/* ─── Messages ────────────────────────────────────────────────────────────── */

.wisp-chat__messages {
  flex: 1; overflow-y: auto;
  padding: 16px 16px 8px;
  display: flex; flex-direction: column; gap: 10px;
  scroll-behavior: smooth;
  scrollbar-width: thin;
  scrollbar-color: var(--wisp-border-strong) transparent;
}
.wisp-chat__messages::-webkit-scrollbar { width: 6px; }
.wisp-chat__messages::-webkit-scrollbar-thumb {
  background: var(--wisp-border-strong); border-radius: 9999px;
}

.wisp-msg {
  max-width: 85%;
  padding: 10px 14px;
  border-radius: 14px;
  white-space: pre-wrap; word-wrap: break-word;
  line-height: 1.5; font-size: 14px;
  animation: wisp-msg-in 240ms var(--wisp-ease);
}
.wisp-msg[data-role="user"] {
  align-self: flex-end;
  background: linear-gradient(135deg, var(--wisp-accent), var(--wisp-accent-2));
  color: var(--wisp-accent-fg);
  border-bottom-right-radius: 6px;
  box-shadow: 0 6px 16px -6px var(--wisp-accent-glow);
}
.wisp-msg[data-role="assistant"] {
  align-self: flex-start;
  background: var(--wisp-subtle);
  color: var(--wisp-fg);
  border: 1px solid var(--wisp-border);
  border-bottom-left-radius: 6px;
}
.wisp-msg[data-role="tool"] {
  align-self: stretch; max-width: 100%;
  background: transparent; color: var(--wisp-muted);
  border: 1px dashed var(--wisp-border-strong);
  border-radius: 10px;
  padding: 8px 12px;
  font-family: var(--wisp-font-mono); font-size: 12px;
  display: flex; align-items: flex-start; gap: 8px;
}
.wisp-msg[data-role="tool"] strong { color: var(--wisp-fg); font-weight: 600; }

.wisp-msg__streaming { position: relative; }
.wisp-msg__streaming::after {
  content: "▍";
  display: inline-block; margin-left: 2px;
  color: var(--wisp-accent);
  animation: wisp-blink 1s steps(2, start) infinite;
}

@keyframes wisp-msg-in {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes wisp-blink { to { visibility: hidden; } }

/* ─── Welcome state ───────────────────────────────────────────────────────── */

.wisp-welcome {
  margin: auto 0; padding: 24px 8px;
  display: flex; flex-direction: column; align-items: center;
  text-align: center; gap: 10px;
  animation: wisp-msg-in 320ms var(--wisp-ease);
}
.wisp-welcome__badge {
  width: 44px; height: 44px; border-radius: 12px;
  background: linear-gradient(135deg, var(--wisp-accent), var(--wisp-accent-2));
  color: var(--wisp-accent-fg);
  display: inline-flex; align-items: center; justify-content: center;
  box-shadow: 0 8px 22px -6px var(--wisp-accent-glow);
}
.wisp-welcome__title {
  font-weight: 600; font-size: 15px; letter-spacing: -0.01em;
  color: var(--wisp-fg);
}
.wisp-welcome__hint {
  font-size: 13px; color: var(--wisp-muted); max-width: 280px;
  line-height: 1.5;
}

/* ─── Input ───────────────────────────────────────────────────────────────── */

.wisp-chat__input {
  padding: 10px 12px 12px;
  display: flex; gap: 8px; align-items: flex-end;
  border-top: 1px solid var(--wisp-border);
  background: var(--wisp-bg-elevated);
}
.wisp-chat__textarea-wrap {
  flex: 1; position: relative;
  border-radius: 12px;
  background: var(--wisp-subtle);
  border: 1px solid var(--wisp-border);
  transition: border-color 160ms var(--wisp-ease),
              box-shadow 160ms var(--wisp-ease);
}
.wisp-chat__textarea-wrap:focus-within {
  border-color: var(--wisp-accent);
  box-shadow: 0 0 0 4px var(--wisp-accent-glow);
}
.wisp-chat__textarea {
  width: 100%; resize: none; min-height: 38px; max-height: 140px;
  padding: 9px 12px;
  border: none; outline: none; background: transparent;
  color: var(--wisp-fg); font: inherit; font-size: 14px;
  border-radius: 12px;
}
.wisp-chat__textarea::placeholder { color: var(--wisp-muted); }

.wisp-chat__send {
  flex: none;
  width: 38px; height: 38px;
  border: none; cursor: pointer; border-radius: 12px;
  background: linear-gradient(135deg, var(--wisp-accent), var(--wisp-accent-2));
  color: var(--wisp-accent-fg);
  display: inline-flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 14px -6px var(--wisp-accent-glow);
  transition: transform 160ms var(--wisp-ease),
              filter 160ms var(--wisp-ease),
              opacity 160ms var(--wisp-ease);
}
.wisp-chat__send:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.05); }
.wisp-chat__send:active:not(:disabled) { transform: translateY(0); }
.wisp-chat__send:disabled { opacity: 0.4; cursor: not-allowed; }
.wisp-chat__send:focus-visible {
  outline: none;
  box-shadow: 0 6px 14px -6px var(--wisp-accent-glow),
              0 0 0 3px var(--wisp-bg),
              0 0 0 5px var(--wisp-accent);
}
.wisp-chat__send[data-streaming="true"] {
  background: var(--wisp-subtle);
  color: var(--wisp-fg);
  border: 1px solid var(--wisp-border-strong);
  box-shadow: none;
  opacity: 1; cursor: pointer;
}

/* ─── Error banner ────────────────────────────────────────────────────────── */

.wisp-chat__error {
  margin: 0 14px 8px;
  padding: 10px 12px;
  background: color-mix(in srgb, #ef4444 12%, transparent);
  color: #dc2626;
  border: 1px solid color-mix(in srgb, #ef4444 22%, transparent);
  border-radius: 10px;
  font-size: 13px; line-height: 1.45;
  display: flex; gap: 8px; align-items: flex-start;
}
@media (prefers-color-scheme: dark) {
  .wisp-chat__error { color: #fca5a5; }
}

/* ─── Reduced motion ──────────────────────────────────────────────────────── */

@media (prefers-reduced-motion: reduce) {
  .wisp-trigger,
  .wisp-panel,
  .wisp-overlay,
  .wisp-msg,
  .wisp-welcome,
  .wisp-trigger__icon,
  .wisp-trigger__status::after,
  .wisp-msg__streaming::after {
    animation: none !important;
    transition: none !important;
  }
}
`;

let injected = false;

export function ensureStyles(): void {
  if (injected) return;
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) {
    injected = true;
    return;
  }
  const el = document.createElement("style");
  el.id = STYLE_ID;
  el.textContent = CSS;
  document.head.appendChild(el);
  injected = true;
}
