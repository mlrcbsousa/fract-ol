// canvas-capture-share: sharp snapshots, video recording and sharing for a
// <canvas> demo. No dependencies. Vendored into each demo by copying src/.
//
// - snapshot(): re-renders the canvas at a larger backing size (up to 4K)
//   through the demo's own render callback, so the PNG is sharp, not a
//   screen grab, then puts the canvas back.
// - record(): MediaRecorder on canvas.captureStream(). MP4 (H.264) first,
//   because WhatsApp, Instagram and iOS play it; WebM otherwise.
// - share(): the Web Share API with the file when the device can share
//   files (phones), else a sheet with download, copy link and share links.

export interface ShareInfo {
  title: string;
  text: string;
  url: string; // a link that reopens the same view
}

export interface CaptureShareOptions {
  canvas: HTMLCanvasElement;
  /** Draw one frame at the canvas's current backing size. */
  render: () => void;
  /** Base for file names, e.g. "fractal-mandelbrot". */
  name: () => string;
  /** What a share says and links to. */
  share: () => ShareInfo;
  /** Where the sheet is mounted. Defaults to document.body. */
  mount?: HTMLElement;
  /** Longest side of a snapshot in pixels. Default 3840. */
  snapshotSize?: number;
  /** Frames per second for recordings. Default 60. */
  fps?: number;
  /** Stop a recording after this many seconds. Default 60. */
  maxSeconds?: number;
  /** Called when recording starts or stops. */
  onRecordingChange?: (recording: boolean) => void;
}

export interface CaptureShare {
  snapshot(): Promise<Blob | null>;
  toggleRecording(): boolean;
  readonly recording: boolean;
  /** Share the page link without a file (the link preview carries the image). */
  shareLink(): Promise<void>;
  close(): void;
}

export const VERSION = "0.1.0";

const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

// Inside a Claude artifact the page asks the host to save files through the
// `downloads` capability; elsewhere a plain <a download> works.
type Saver = { save(r: { filename: string; data: Blob }): Promise<unknown> };
let saver: Saver | null = null;
const host = (globalThis as { claude?: { use?(n: string): Promise<unknown> } }).claude;
host?.use?.("downloads").then((d) => { saver = d as Saver | null; }).catch(() => {});

export function download(blob: Blob, filename: string): void {
  if (saver) { saver.save({ filename, data: blob }).catch(() => {}); return; }
  if (host) return; // host frame without the capability: the sheet still shows the file
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export function pickVideoType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const types = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4",
    "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

/** Social links for a page URL. Files cannot be attached by link; the page's
 *  link preview (og:image) is what shows up in the post. */
export function shareLinks(info: ShareInfo): { label: string; href: string }[] {
  const u = encodeURIComponent(info.url);
  const t = encodeURIComponent(info.text);
  return [
    { label: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${info.text} ${info.url}`)}` },
    { label: "X", href: `https://x.com/intent/post?text=${t}&url=${u}` },
    { label: "Bluesky", href: `https://bsky.app/intent/compose?text=${encodeURIComponent(`${info.text} ${info.url}`)}` },
    { label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: "Reddit", href: `https://www.reddit.com/submit?url=${u}&title=${encodeURIComponent(info.title)}` },
  ];
}

const CSS = `
.ccs-sheet{position:fixed;left:0;right:0;bottom:0;z-index:50;max-height:85dvh;overflow:auto;
 padding:16px 16px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;
 background:var(--ccs-bg,#0b0d12);color:var(--ccs-fg,#f4f5f7);border-top:1px solid var(--ccs-line,#2a2f3a);
 font:14px/1.4 var(--ccs-font,system-ui,sans-serif)}
.ccs-sheet[hidden]{display:none}
.ccs-sheet img,.ccs-sheet video{max-width:100%;max-height:45dvh;object-fit:contain;align-self:center;border-radius:6px}
.ccs-row{display:flex;flex-wrap:wrap;gap:8px}
.ccs-row a,.ccs-row button{min-height:44px;padding:0 14px;display:inline-flex;align-items:center;border-radius:8px;
 border:1px solid var(--ccs-line,#2a2f3a);background:transparent;color:inherit;font:inherit;text-decoration:none;cursor:pointer}
.ccs-row .ccs-primary{background:var(--ccs-accent,#2f6bff);border-color:transparent;color:#fff}
@media (min-width:720px){.ccs-sheet{left:auto;right:16px;bottom:16px;width:420px;border:1px solid var(--ccs-line,#2a2f3a);border-radius:12px}}
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & Record<string, unknown> = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

export function createCaptureShare(o: CaptureShareOptions): CaptureShare {
  const mount = o.mount ?? document.body;
  if (!document.getElementById("ccs-style")) {
    document.head.append(el("style", { id: "ccs-style", textContent: CSS }));
  }
  const sheet = el("section", { className: "ccs-sheet", hidden: true });
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-label", "Capture");
  sheet.dataset.testid = "capture-sheet";
  mount.append(sheet);
  let objectUrl = "";
  const close = () => { sheet.hidden = true; if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = ""; };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) { e.stopPropagation(); close(); } }, true);

  const linksRow = () => {
    const info = o.share();
    const row = el("div", { className: "ccs-row" });
    const copy = el("button", { type: "button", textContent: "Copy link" });
    copy.addEventListener("click", () => {
      navigator.clipboard?.writeText(info.url).then(() => { copy.textContent = "Copied"; }, () => { copy.textContent = info.url; });
    });
    row.append(copy, ...shareLinks(info).map((l) => el("a", { href: l.href, textContent: l.label, target: "_blank", rel: "noopener" })));
    return row;
  };

  const show = (blob: Blob | null, filename: string, message?: string) => {
    close();
    const parts: HTMLElement[] = [];
    if (message) parts.push(el("p", { textContent: message }));
    if (blob) {
      objectUrl = URL.createObjectURL(blob);
      parts.push(blob.type.startsWith("video")
        ? el("video", { src: objectUrl, controls: true, loop: true, autoplay: true, muted: true, playsInline: true })
        : el("img", { src: objectUrl, alt: "Captured frame" }));
      const row = el("div", { className: "ccs-row" });
      const file = new File([blob], filename, { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) {
        const share = el("button", { type: "button", textContent: "Share…", className: "ccs-primary" });
        share.dataset.testid = "share-file";
        share.addEventListener("click", () => {
          const info = o.share();
          navigator.share({ files: [file], title: info.title, text: `${info.text} ${info.url}` }).catch(() => {});
        });
        row.append(share);
      }
      const save = el("a", { href: objectUrl, download: filename, textContent: `Save ${filename.split(".").pop()!.toUpperCase()}` });
      save.dataset.testid = "save-file";
      save.addEventListener("click", (e) => { if (host) { e.preventDefault(); download(blob, filename); } });
      row.append(save);
      parts.push(row);
    }
    parts.push(linksRow());
    const done = el("button", { type: "button", textContent: "Close" });
    done.addEventListener("click", close);
    const row = el("div", { className: "ccs-row" });
    row.append(done);
    parts.push(row);
    sheet.replaceChildren(...parts);
    sheet.hidden = false;
  };

  let rec: MediaRecorder | null = null;
  let timer = 0;

  const api: CaptureShare = {
    get recording() { return rec !== null; },

    async snapshot() {
      const c = o.canvas;
      const w0 = c.width, h0 = c.height;
      const max = o.snapshotSize ?? 3840;
      const k = Math.max(1, max / Math.max(w0, h0));
      c.width = Math.round(w0 * k);
      c.height = Math.round(h0 * k);
      o.render();
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      c.width = w0; c.height = h0;
      o.render();
      if (!blob) { show(null, "", "This browser could not save the frame."); return null; }
      const name = `${o.name()}-${stamp()}.png`;
      show(blob, name);
      return blob;
    },

    toggleRecording() {
      if (rec) { rec.stop(); return false; }
      const type = pickVideoType();
      if (!type || !o.canvas.captureStream) { show(null, "", "Video recording is not supported in this browser."); return false; }
      const fps = o.fps ?? 60;
      const px = o.canvas.width * o.canvas.height;
      const bits = Math.min(25_000_000, Math.max(4_000_000, Math.round(px * fps * 0.12)));
      const chunks: Blob[] = [];
      const r = new MediaRecorder(o.canvas.captureStream(fps), { mimeType: type, videoBitsPerSecond: bits });
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        clearTimeout(timer);
        rec = null;
        o.onRecordingChange?.(false);
        const blob = new Blob(chunks, { type: type.split(";")[0] });
        show(blob, `${o.name()}-${stamp()}.${type.includes("mp4") ? "mp4" : "webm"}`);
      };
      r.start(250);
      rec = r;
      timer = window.setTimeout(() => rec?.stop(), (o.maxSeconds ?? 60) * 1000);
      o.onRecordingChange?.(true);
      return true;
    },

    async shareLink() {
      const info = o.share();
      if (navigator.share) {
        try { await navigator.share({ title: info.title, text: info.text, url: info.url }); return; } catch { /* cancelled */ return; }
      }
      show(null, "", "Share this view:");
    },

    close,
  };
  return api;
}
