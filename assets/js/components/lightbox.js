// ==========================================================================
// LIGHTBOX & MEDIA — Resolusi URL R2, Galeri Lampiran & PDF/Image Viewer
// ==========================================================================

import { h, ic, mount } from "../core/dom.js?cb=70";
import { ENV } from "../core/env.js?cb=70";

const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js";

export function resolveMediaUrl(path) {
  if (!path) return "";
  const raw = String(path).trim();
  if (!raw) return "";
  if (/^(https?:|blob:|data:)/i.test(raw)) return raw;
  const cleanKey = raw.replace(/^\/+/, "");
  return `${ENV.R2_PUBLIC_BASE.replace(/\/$/, "")}/${cleanKey}`;
}

export function detectMediaType(pathOrUrl) {
  const clean = String(pathOrUrl || "").split("?")[0].toLowerCase();
  if (/\.(jpg|jpeg|png|webp|gif|bmp|svg)$/.test(clean)) return "image";
  if (/\.pdf$/.test(clean)) return "pdf";
  if (/\.(doc|docx|xls|xlsx|ppt|pptx|txt|csv)$/.test(clean)) return "doc";
  if (/\.(mp4|webm|ogg|mov)$/.test(clean)) return "video";
  if (/\.(mp3|wav|ogg|m4a)$/.test(clean)) return "audio";
  return "file";
}

export function readableFileName(pathOrUrl, maxLen = 44) {
  try {
    const parts = String(pathOrUrl).split("?")[0].split("/");
    let name = decodeURIComponent(parts[parts.length - 1] || "lampiran");
    name = name.replace(/^\d{10,}_/, "");
    if (name.length > maxLen) {
      const dot = name.lastIndexOf(".");
      const ext = dot !== -1 ? name.slice(dot) : "";
      name = `${name.slice(0, maxLen - ext.length - 1)}…${ext}`;
    }
    return name;
  } catch {
    return "lampiran";
  }
}

export function mediaIconClass(kind) {
  if (kind === "pdf") return "fa-solid fa-file-pdf";
  if (kind === "doc") return "fa-solid fa-file-lines";
  if (kind === "video") return "fa-solid fa-file-video";
  if (kind === "audio") return "fa-solid fa-file-audio";
  if (kind === "image") return "fa-solid fa-image";
  return "fa-solid fa-paperclip";
}

export function renderMediaAttachments(items) {
  const valid = (items || []).filter((m) => m && m.path);
  if (!valid.length) return null;

  const images = valid.filter((m) => detectMediaType(m.path) === "image");
  const docs = valid.filter((m) => detectMediaType(m.path) !== "image");
  const frag = document.createDocumentFragment();

  if (images.length) {
    const urls = images.map((m) => resolveMediaUrl(m.path));
    frag.appendChild(
      h(
        "div",
        { class: "media-thumbs" },
        images.map((m, idx) =>
          h(
            "button",
            {
              type: "button",
              class: "thumb-btn",
              title: "Klik untuk memperbesar gambar",
              onClick: () => openLightbox(urls, idx),
            },
            h("img", {
              src: urls[idx],
              alt: m.label || `Lampiran ${idx + 1}`,
              loading: "lazy",
              decoding: "async",
            })
          )
        )
      )
    );
  }

  if (docs.length) {
    frag.appendChild(
      h(
        "div",
        { class: "doc-attachments" },
        docs.map((m) => {
          const url = resolveMediaUrl(m.path);
          const kind = detectMediaType(m.path);
          const label = m.label || readableFileName(m.path);
          if (kind === "pdf") {
            return h(
              "button",
              {
                type: "button",
                class: "doc-row",
                onClick: () => openLightbox([url], 0),
              },
              ic(mediaIconClass(kind)),
              h("span", null, label),
              h("small", { class: "badge badge-navy" }, "Baca PDF")
            );
          }
          return h(
            "a",
            {
              class: "doc-row",
              href: url,
              target: "_blank",
              rel: "noopener noreferrer",
            },
            ic(mediaIconClass(kind)),
            h("span", null, label),
            ic("fa-solid fa-arrow-up-right-from-square")
          );
        })
      )
    );
  }

  return frag;
}

// ---------- FULLSCREEN LIGHTBOX ----------
let lbRoot = null;
let lbUrls = [];
let lbIdx = 0;
let pdfPageNum = 1;
let pdfRendering = false;
let pdfLoaderPromise = null;
const pdfDocsCache = new Map();

function isPdf(url) {
  return /\.pdf($|\?)/i.test(String(url || ""));
}

function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve();
  if (pdfLoaderPromise) return pdfLoaderPromise;
  pdfLoaderPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PDFJS_CDN;
    script.onload = () => {
      try {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        resolve();
      } catch (err) {
        pdfLoaderPromise = null;
        reject(err);
      }
    };
    script.onerror = () => {
      pdfLoaderPromise = null;
      reject(new Error("Gagal memuat pustaka PDF.js"));
    };
    document.head.appendChild(script);
  });
  return pdfLoaderPromise;
}

function ensureLightboxDOM() {
  if (lbRoot) return lbRoot;

  const counterEl = h("span", { class: "lb-counter" });
  const rawLinkEl = h(
    "a",
    {
      class: "btn btn-sm btn-outline",
      target: "_blank",
      rel: "noopener noreferrer",
      style: { background: "rgba(255,255,255,0.12)", color: "#fff", borderColor: "rgba(255,255,255,0.24)" },
    },
    ic("fa-solid fa-arrow-up-right-from-square"),
    "Tab Baru"
  );

  const imgEl = h("img", { alt: "Pratinjau Lampiran" });
  const canvasEl = h("canvas", { hidden: true });
  const prevBtn = h(
    "button",
    { type: "button", class: "lb-nav prev", title: "Sebelumnya", onClick: () => stepLightbox(-1) },
    ic("fa-solid fa-chevron-left")
  );
  const nextBtn = h(
    "button",
    { type: "button", class: "lb-nav next", title: "Berikutnya", onClick: () => stepLightbox(1) },
    ic("fa-solid fa-chevron-right")
  );

  lbRoot = h(
    "div",
    { class: "lightbox-ov" },
    h(
      "div",
      { class: "lb-topbar" },
      counterEl,
      h(
        "div",
        { style: { display: "flex", gap: "8px", alignItems: "center" } },
        rawLinkEl,
        h(
          "button",
          {
            type: "button",
            class: "btn btn-sm btn-gold",
            onClick: () => closeLightbox(),
          },
          ic("fa-solid fa-xmark"),
          "Tutup"
        )
      )
    ),
    h(
      "div",
      {
        class: "lb-stage",
        onClick: (e) => {
          if (e.target.classList.contains("lb-stage")) closeLightbox();
        },
      },
      prevBtn,
      imgEl,
      canvasEl,
      nextBtn
    )
  );

  lbRoot._refs = { counterEl, rawLinkEl, imgEl, canvasEl, prevBtn, nextBtn };

  let startX = 0;
  lbRoot.addEventListener(
    "touchstart",
    (e) => {
      startX = e.touches[0].clientX;
    },
    { passive: true }
  );
  lbRoot.addEventListener(
    "touchend",
    (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 55) stepLightbox(dx < 0 ? 1 : -1);
    },
    { passive: true }
  );

  document.addEventListener("keydown", (e) => {
    if (!lbRoot || !lbRoot.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowRight") stepLightbox(1);
    else if (e.key === "ArrowLeft") stepLightbox(-1);
  });

  document.body.appendChild(lbRoot);
  return lbRoot;
}

export function openLightbox(urlList, startIndex = 0) {
  const clean = (urlList || []).filter(Boolean);
  if (!clean.length) return;
  lbUrls = clean;
  lbIdx = Math.max(0, Math.min(startIndex, clean.length - 1));
  pdfPageNum = 1;

  const root = ensureLightboxDOM();
  root.classList.add("open");
  document.body.style.overflow = "hidden";
  paintLightbox();
}

export function closeLightbox() {
  if (lbRoot) lbRoot.classList.remove("open");
  document.body.style.overflow = "";
}

function stepLightbox(dir) {
  const curUrl = lbUrls[lbIdx];
  if (isPdf(curUrl)) {
    const doc = pdfDocsCache.get(curUrl);
    if (doc) {
      if (dir > 0 && pdfPageNum < doc.numPages) {
        pdfPageNum++;
        renderPdfToCanvas();
        return;
      }
      if (dir < 0 && pdfPageNum > 1) {
        pdfPageNum--;
        renderPdfToCanvas();
        return;
      }
    }
  }
  const next = lbIdx + dir;
  if (next >= 0 && next < lbUrls.length) {
    lbIdx = next;
    pdfPageNum = 1;
    paintLightbox();
  }
}

function paintLightbox() {
  const { counterEl, rawLinkEl, imgEl, canvasEl, prevBtn, nextBtn } = ensureLightboxDOM()._refs;
  const url = lbUrls[lbIdx];
  rawLinkEl.href = url;

  if (isPdf(url)) {
    imgEl.hidden = true;
    canvasEl.hidden = false;
    counterEl.textContent = "Memuat dokumen PDF…";
    renderPdfToCanvas();
  } else {
    canvasEl.hidden = true;
    imgEl.hidden = false;
    imgEl.src = url;
    counterEl.textContent = lbUrls.length > 1 ? `Gambar ${lbIdx + 1} / ${lbUrls.length}` : "Pratinjau Gambar";
    prevBtn.hidden = lbIdx === 0;
    nextBtn.hidden = lbIdx >= lbUrls.length - 1;
  }
}

async function renderPdfToCanvas() {
  if (pdfRendering) return;
  pdfRendering = true;
  const { counterEl, canvasEl, prevBtn, nextBtn } = ensureLightboxDOM()._refs;
  const url = lbUrls[lbIdx];

  try {
    await loadPdfJs();
    let doc = pdfDocsCache.get(url);
    if (!doc) {
      doc = await window.pdfjsLib.getDocument({ url }).promise;
      pdfDocsCache.set(url, doc);
    }
    pdfPageNum = Math.max(1, Math.min(pdfPageNum, doc.numPages));
    const page = await doc.getPage(pdfPageNum);
    const maxW = Math.min(window.innerWidth * 0.92, 920);
    const vp1 = page.getViewport({ scale: 1 });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp = page.getViewport({ scale: (maxW / vp1.width) * dpr });
    canvasEl.width = Math.floor(vp.width);
    canvasEl.height = Math.floor(vp.height);
    await page.render({ canvasContext: canvasEl.getContext("2d"), viewport: vp }).promise;
    page.cleanup();
    counterEl.textContent = `Halaman PDF ${pdfPageNum} / ${doc.numPages}`;
    prevBtn.hidden = pdfPageNum === 1 && lbIdx === 0;
    nextBtn.hidden = pdfPageNum === doc.numPages && lbIdx >= lbUrls.length - 1;
  } catch {
    mount(counterEl, "Pratinjau PDF gagal dimuat — klik tombol Tab Baru di kanan atas.");
  } finally {
    pdfRendering = false;
  }
}
