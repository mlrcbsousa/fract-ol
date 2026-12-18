// Capture: save the current frame as PNG, or record the canvas as a video.
// Downloads are tried first; a preview panel always shows the result too, so
// it can still be saved (right-click) where the page is not allowed to download.

const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

// Inside a Claude artifact the page may not download directly; it asks the
// host through the `downloads` capability. Elsewhere (GitHub Pages) a plain
// <a download> works.
type Saver = { save(r: { filename: string; data: Blob }): Promise<unknown> };
let saver: Saver | null = null;
const host = (globalThis as { claude?: { use?(n: string): Promise<unknown> } }).claude;
host?.use?.("downloads").then((d) => { saver = d as Saver | null; }).catch(() => {});

function download(blob: Blob, name: string): void {
  if (saver) { saver.save({ filename: name, data: blob }).catch(() => { /* declined: preview has it */ }); return; }
  if (host) return; // in a host frame without the capability: preview only
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
}

function preview(panel: HTMLElement, blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const media = blob.type.startsWith("video")
    ? Object.assign(document.createElement("video"), { src: url, controls: true, loop: true, autoplay: true, muted: true })
    : Object.assign(document.createElement("img"), { src: url, alt: "Captured frame" });
  const link = Object.assign(document.createElement("a"), { href: url, download: name, textContent: `Save ${name}` });
  link.addEventListener("click", (e) => { if (host) { e.preventDefault(); download(blob, name); } });
  const close = Object.assign(document.createElement("button"), { textContent: "Close", type: "button" });
  close.addEventListener("click", () => { panel.hidden = true; URL.revokeObjectURL(url); });
  panel.replaceChildren(media, link, close);
  panel.hidden = false;
}

function pickMime(): string {
  const types = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return types.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";
}

export interface Capture {
  snapshot(name: string): void;
  toggleRecording(name: string): boolean; // returns true while recording
  readonly recording: boolean;
}

export function createCapture(canvas: HTMLCanvasElement, panel: HTMLElement, redraw: () => void): Capture {
  let rec: MediaRecorder | null = null;
  return {
    get recording() { return rec !== null; },
    snapshot(name) {
      redraw(); // make sure the buffer holds a finished frame
      canvas.toBlob((b) => {
        if (!b) return;
        const file = `${name}-${stamp()}.png`;
        download(b, file);
        preview(panel, b, file);
      }, "image/png");
    },
    toggleRecording(name) {
      if (rec) { rec.stop(); return false; }
      const mime = pickMime();
      if (!mime || !canvas.captureStream) { alertPanel(panel, "Video recording is not supported in this browser."); return false; }
      const chunks: Blob[] = [];
      const r = new MediaRecorder(canvas.captureStream(60), { mimeType: mime, videoBitsPerSecond: 12_000_000 });
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        rec = null;
        const blob = new Blob(chunks, { type: mime.split(";")[0] });
        const file = `${name}-${stamp()}.${mime.includes("mp4") ? "mp4" : "webm"}`;
        download(blob, file);
        preview(panel, blob, file);
      };
      r.start(250);
      rec = r;
      return true;
    },
  };
}

function alertPanel(panel: HTMLElement, text: string): void {
  const close = Object.assign(document.createElement("button"), { textContent: "Close", type: "button" });
  close.addEventListener("click", () => { panel.hidden = true; });
  panel.replaceChildren(Object.assign(document.createElement("p"), { textContent: text }), close);
  panel.hidden = false;
}
