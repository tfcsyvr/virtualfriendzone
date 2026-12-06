// Shared audio playback for friend voices.
// A single reusable <audio> element is "unlocked" during a user gesture so
// replies and call greetings still play on iOS/Safari, where a fresh Audio
// element created after an await is blocked by autoplay rules.

let el = null;
let objectUrl = null;
let endCallback = null;

function silentWavUrl() {
  const sampleRate = 8000;
  const samples = 800; // ~0.1s of silence
  const buffer = new ArrayBuffer(44 + samples);
  const view = new DataView(buffer);
  const write = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  write(36, "data");
  view.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) view.setUint8(44 + i, 128); // 8-bit silence
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

function releaseUrl() {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  }
}

function getEl() {
  if (el) return el;
  el = new Audio();
  el.preload = "auto";
  el.volume = 1;
  el.muted = false;
  el.style.display = "none";
  if (typeof document !== "undefined") document.body.appendChild(el);
  el.addEventListener("ended", () => {
    const cb = endCallback;
    endCallback = null;
    releaseUrl();
    if (cb) cb();
  });
  el.addEventListener("error", () => {
    const cb = endCallback;
    endCallback = null;
    releaseUrl();
    if (cb) cb();
  });
  return el;
}

// Call synchronously inside a click/tap handler so later playback is allowed.
export function unlockAudio() {
  const a = getEl();
  if (a.dataset.unlocked === "1") return;
  try {
    const url = silentWavUrl();
    a.src = url;
    const p = a.play();
    const mark = () => {
      a.dataset.unlocked = "1";
      URL.revokeObjectURL(url);
    };
    if (p && p.then) p.then(mark).catch(() => URL.revokeObjectURL(url));
    else mark();
  } catch {
    /* ignore */
  }
}

// Play base64 audio on the shared element. onEnd fires once when it stops.
export async function playBase64(base64, mimeType, onEnd) {
  const a = getEl();
  endCallback = null;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  try { a.pause(); } catch { /* ignore */ }
  a.removeAttribute("src");
  releaseUrl();
  objectUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  a.src = objectUrl;
  endCallback = onEnd || null;
  a.volume = 1;
  a.muted = false;
  try {
    await a.play();
  } catch {
    // Playback was blocked before the browser allowed sound. Start it on the
    // next tap so the voice is heard instead of silently dropped.
    await new Promise((resolve) => {
      const resume = () => {
        a.play().catch(() => {});
        resolve();
      };
      window.addEventListener("pointerdown", resume, { once: true });
      setTimeout(() => {
        window.removeEventListener("pointerdown", resume);
        resolve();
      }, 10000);
    });
  }
  return a;
}

export function stopAudio() {
  endCallback = null;
  if (!el) return;
  try {
    el.pause();
  } catch {
    /* ignore */
  }
  releaseUrl();
}
