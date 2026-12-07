// ==========================================================================
// EDITOR & R2 UPLOADER — Rich Text Editor + Drag-Drop Kompresi & Presign R2
// ==========================================================================

import { cleanRichHTML, h, ic, mount } from "../core/dom.js?cb=85";
import { ENV } from "../core/env.js?cb=85";
import { AdminVault } from "../core/storage.js?cb=85";
import { detectMediaType, mediaIconClass } from "./lightbox.js?cb=85";

export function buildRichEditor(initialHTML = "", placeholder = "Ketik poin-poin kisi-kisi atau rangkuman materi…") {
  const area = h("div", {
    class: "editor-area sheet-content",
    contenteditable: "true",
    dataset: { placeholder },
  });
  area.innerHTML = cleanRichHTML(initialHTML);

  const exec = (cmd, arg = null) => {
    area.focus();
    try {
      if (cmd === "block") document.execCommand("formatBlock", false, arg);
      else document.execCommand(cmd, false, arg);
    } catch {
      /* ignore */
    }
    area.focus();
  };

  const btn = (content, title, cmd, arg = null) =>
    h(
      "button",
      {
        type: "button",
        class: "ed-btn",
        title,
        onMousedown: (e) => {
          e.preventDefault();
          exec(cmd, arg);
        },
      },
      typeof content === "string" ? content : ic(content.fa)
    );

  const toolbar = h(
    "div",
    { class: "editor-toolbar" },
    btn("H1", "Judul Bagian", "block", "h3"),
    btn("H2", "Subjudul", "block", "h4"),
    btn("T", "Paragraf Normal", "block", "p"),
    btn({ fa: "fa-solid fa-bold" }, "Tebal (Ctrl+B)", "bold"),
    btn({ fa: "fa-solid fa-italic" }, "Miring (Ctrl+I)", "italic"),
    btn({ fa: "fa-solid fa-underline" }, "Garis Bawah (Ctrl+U)", "underline"),
    btn({ fa: "fa-solid fa-list-ul" }, "Daftar Poin", "insertUnorderedList"),
    btn({ fa: "fa-solid fa-list-ol" }, "Daftar Nomor", "insertOrderedList"),
    btn({ fa: "fa-solid fa-eraser" }, "Bersihkan Format", "removeFormat")
  );

  const root = h("div", { class: "editor-shell" }, toolbar, area);

  return {
    root,
    getHTML() {
      return cleanRichHTML(area.innerHTML);
    },
    setHTML(html) {
      area.innerHTML = cleanRichHTML(html);
    },
  };
}

function humanSize(bytes) {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function buildUploadZone({ multiple = true, accept = "" } = {}) {
  const queue = [];
  const inputEl = h("input", {
    type: "file",
    multiple: Boolean(multiple),
    accept: accept || undefined,
    hidden: true,
  });
  const chipsEl = h("div", { class: "upload-chips" });

  const renderQueue = () => {
    mount(
      chipsEl,
      queue.map((f, idx) => {
        const kind = detectMediaType(f.name);
        const shortName = f.name.length > 26 ? `${f.name.slice(0, 24)}…` : f.name;
        return h(
          "span",
          { class: "upload-chip" },
          ic(mediaIconClass(kind)),
          `${shortName} (${humanSize(f.size || 0)})`,
          h(
            "button",
            {
              type: "button",
              title: "Batal",
              onClick: (e) => {
                e.stopPropagation();
                queue.splice(idx, 1);
                renderQueue();
              },
            },
            "✕"
          )
        );
      })
    );
  };

  const pushFiles = (fileList) => {
    if (!fileList || !fileList.length) return;
    if (!multiple) queue.length = 0;
    queue.push(...fileList);
    renderQueue();
  };

  inputEl.addEventListener("change", () => {
    pushFiles(inputEl.files);
    inputEl.value = "";
  });

  const root = h(
    "div",
    {
      class: "upload-zone",
      onClick: () => inputEl.click(),
    },
    inputEl,
    h("div", { style: { fontSize: "1.6rem", color: "var(--gold-500)", marginBottom: "4px" } }, ic("fa-solid fa-cloud-arrow-up")),
    h("div", { style: { fontWeight: "700", fontSize: "0.9rem" } }, "Seret berkas ke sini atau klik untuk memilih"),
    h("div", { style: { fontSize: "0.76rem", color: "var(--ink-500)" } }, "Mendukung foto (otomatis dikompres), PDF, Word, Excel"),
    chipsEl
  );

  ["dragenter", "dragover"].forEach((ev) =>
    root.addEventListener(ev, (e) => {
      e.preventDefault();
      root.classList.add("dragging");
    })
  );
  ["dragleave", "drop"].forEach((ev) =>
    root.addEventListener(ev, (e) => {
      e.preventDefault();
      root.classList.remove("dragging");
    })
  );
  root.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files) pushFiles(e.dataTransfer.files);
  });

  return {
    root,
    getFiles: () => [...queue],
    clear: () => {
      queue.length = 0;
      renderQueue();
    },
  };
}

// ---------- KOMPRESI GAMBAR & PRESIGN R2 ----------
function compressImageIfNeeded(file, maxDim = 1600, quality = 0.82) {
  return new Promise((resolve) => {
    if (!file || !file.type || !file.type.startsWith("image/") || file.type === "image/gif") {
      resolve(file);
      return;
    }
    const img = new Image();
    const blobUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * ratio));
        const hPx = Math.max(1, Math.round(img.naturalHeight * ratio));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = hPx;
        canvas.getContext("2d").drawImage(img, 0, 0, w, hPx);
        URL.revokeObjectURL(blobUrl);
        canvas.toBlob(
          (blob) => {
            if (!blob) return resolve(file);
            resolve(
              new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
                type: "image/jpeg",
                lastModified: Date.now(),
              })
            );
          },
          "image/jpeg",
          quality
        );
      } catch {
        URL.revokeObjectURL(blobUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      resolve(file);
    };
    img.src = blobUrl;
  });
}

async function callPresignWorker(bodyPayload) {
  const token = AdminVault.getToken();
  if (!token) {
    throw new Error("Sesi admin habis. Masuk ulang di halaman Admin untuk upload/hapus berkas.");
  }
  const res = await fetch(ENV.R2_PRESIGN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(bodyPayload),
  });
  let parsed = null;
  try {
    parsed = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    throw new Error((parsed && parsed.error) || `Presign R2 ditolak (${res.status})`);
  }
  if (!parsed || !parsed.url) {
    throw new Error("Worker tidak mengembalikan URL upload.");
  }
  return parsed;
}

export async function uploadFileToR2(folder, prefix, rawFile) {
  const file = await compressImageIfNeeded(rawFile);
  const cleanName = String(file.name || "berkas")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(-75);
  const path = `${folder}/${prefix}-${Date.now()}-${cleanName || "berkas"}`;
  const contentType = file.type || "application/octet-stream";

  const signed = await callPresignWorker({ op: "put", path, contentType });
  const putRes = await fetch(signed.url, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error(`Upload ke R2 gagal (${putRes.status})`);
  }
  return path;
}

export async function removeFileFromR2(pathOrUrl) {
  const raw = String(pathOrUrl || "").trim();
  if (!raw) return;
  let key = null;
  const match = raw.match(/media\.e-learniz\.my\.id\/(.+?)(\?.*)?$/i);
  if (match) key = decodeURIComponent(match[1]).replace(/^\/+/, "");
  else if (!/^https?:/i.test(raw)) key = raw.replace(/^\/+/, "");
  if (!key) return;

  const signed = await callPresignWorker({ op: "delete", path: key });
  const delRes = await fetch(signed.url, { method: "DELETE" });
  if (!delRes.ok && delRes.status !== 404) {
    throw new Error(`Gagal menghapus berkas R2 (${delRes.status})`);
  }
}
