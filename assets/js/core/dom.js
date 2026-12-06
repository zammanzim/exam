// ==========================================================================
// DOM — Declarative Element Factory, HTML Sanitizer, Schedule Utils & KaTeX
// ==========================================================================

import { ENV } from "./env.js?cb=83";

export function h(tag, props = null, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class" || k === "className") {
        if (v) node.className = String(v);
      } else if (k === "style" && typeof v === "object") {
        Object.assign(node.style, v);
      } else if (k === "dataset" && typeof v === "object") {
        for (const [dk, dv] of Object.entries(v)) {
          if (dv !== null && dv !== undefined) node.dataset[dk] = String(dv);
        }
      } else if (k === "unsafeHTML") {
        node.innerHTML = String(v);
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v === true) {
        node.setAttribute(k, "");
        if (k in node) {
          try {
            node[k] = true;
          } catch {
            /* read-only property */
          }
        }
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  appendList(node, children);
  return node;
}

function appendList(parent, items) {
  for (const item of items) {
    if (item === null || item === undefined || item === false) continue;
    if (Array.isArray(item)) appendList(parent, item);
    else if (item instanceof Node) parent.appendChild(item);
    else parent.appendChild(document.createTextNode(String(item)));
  }
}

export function mount(target, ...nodes) {
  if (!target) return null;
  target.replaceChildren();
  appendList(target, nodes);
  return target;
}

export function ic(faClass) {
  return h("i", { class: faClass, "aria-hidden": "true" });
}

export function shuffleArray(arr) {
  const copy = [...(arr || [])];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatMs(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) return "—";
  return `${(Number(ms) / 1000).toFixed(1)}d`;
}

export function slugNorm(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function isNoiseSlot(mapel) {
  const n = slugNorm(mapel);
  return !n || ENV.NON_EXAM_SLOTS.some((word) => n.includes(word));
}

export function extractMajorCode(className) {
  const parts = String(className || "").split("-");
  const right = (parts[1] || parts[0] || "").trim();
  return (right.split(/\s+/)[0] || "KLS").toUpperCase();
}

export function rotateExamDays(days) {
  const base = Array.isArray(days) && days.length ? days : ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];
  const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const now = new Date();
  let focusDay = dayNames[now.getDay()];
  if (now.getHours() >= 15) {
    const tmr = new Date(now);
    tmr.setDate(now.getDate() + 1);
    focusDay = dayNames[tmr.getDay()];
  }
  const idx = base.indexOf(focusDay);
  if (idx === -1) return [...base];
  return [...base.slice(idx), ...base.slice(0, idx)];
}

export function sortKisiBySchedule(items, schedMap, days) {
  const slotIndex = (normSubj, day) => {
    const slots = (schedMap && schedMap[day]) || [];
    let pos = slots.findIndex((s) => slugNorm(s.mapel) === normSubj);
    if (pos !== -1) return pos;
    return slots.findIndex((s) => {
      const nm = slugNorm(s.mapel);
      return nm && (nm.includes(normSubj) || normSubj.includes(nm));
    });
  };
  return [...(items || [])].sort((a, b) => {
    const da = (days || []).indexOf(a.day_name);
    const db = (days || []).indexOf(b.day_name);
    const ia = da === -1 ? 999 : da;
    const ib = db === -1 ? 999 : db;
    if (ia !== ib) return ia - ib;
    const pa = slotIndex(slugNorm(a.subject), a.day_name);
    const pb = slotIndex(slugNorm(b.subject), b.day_name);
    const xa = pa === -1 ? 999 : pa;
    const xb = pb === -1 ? 999 : pb;
    if (xa !== xb) return xa - xb;
    return String(a.subject || "").localeCompare(String(b.subject || ""));
  });
}

const SAFE_TAGS = new Set([
  "p",
  "h3",
  "h4",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "sup",
  "sub",
  "ul",
  "ol",
  "li",
  "br",
  "a",
  "blockquote",
  "div",
  "span",
  "code",
  "pre",
]);

export function cleanRichHTML(rawHtml) {
  try {
    const tpl = document.createElement("template");
    tpl.innerHTML = String(rawHtml || "");
    tpl.content
      .querySelectorAll("script, iframe, object, embed, style, form, input, button, link, meta")
      .forEach((n) => n.remove());

    tpl.content.querySelectorAll("*").forEach((n) => {
      const tag = (n.tagName || "").toLowerCase();
      if (!SAFE_TAGS.has(tag)) {
        const parent = n.parentNode;
        while (n.firstChild) parent.insertBefore(n.firstChild, n);
        parent.removeChild(n);
        return;
      }
      [...n.attributes].forEach((attr) => {
        const name = attr.name.toLowerCase();
        if (name.startsWith("on")) {
          n.removeAttribute(attr.name);
          return;
        }
        if (tag === "a") {
          if (name === "href") {
            const val = String(attr.value || "").trim();
            if (/^(javascript|data|vbscript):/i.test(val)) n.removeAttribute("href");
            else {
              n.setAttribute("target", "_blank");
              n.setAttribute("rel", "noopener noreferrer");
            }
          } else if (name !== "target" && name !== "rel") {
            n.removeAttribute(attr.name);
          }
          return;
        }
        if (name !== "class" && !(tag === "ol" && name === "start")) n.removeAttribute(attr.name);
      });
    });
    return tpl.innerHTML;
  } catch {
    return "";
  }
}

const ALLOWED_RICH_TAG_RE = /<(?!\/?(?:p|h3|h4|b|strong|i|em|u|s|sup|sub|ul|ol|li|br|a|blockquote|div|span|code|pre)(?:\/?>|\s[^<>]*>))/gi;
const HAS_RICH_TAG_RE = /<\/?(?:p|h3|h4|b|strong|i|em|u|s|sup|sub|ul|ol|li|br|a|blockquote|div|span|code|pre)(?:\s[^>]*)?>/i;

export function hasRichMarkup(raw) {
  return HAS_RICH_TAG_RE.test(String(raw ?? ""));
}

export function sanitizeRich(raw) {
  const s = String(raw ?? "");
  return cleanRichHTML(s.replace(ALLOWED_RICH_TAG_RE, "&lt;"));
}

export function hRich(tag, props, raw) {
  const s = String(raw ?? "");
  if (!hasRichMarkup(s)) return h(tag, props, s);
  return h(tag, { ...(props || {}), unsafeHTML: sanitizeRich(s) });
}

export function setRichContent(el, raw) {
  if (!el) return;
  const s = String(raw ?? "");
  if (!hasRichMarkup(s)) {
    el.textContent = s;
    return;
  }
  el.innerHTML = cleanRichHTML(s.replace(ALLOWED_RICH_TAG_RE, "&lt;"));
}

let katexLoader = null;

function injectScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Gagal memuat ${src}`));
    document.head.appendChild(s);
  });
}

export function preloadMath() {
  if (typeof window.renderMathInElement === "function") return Promise.resolve();
  if (!katexLoader) {
    const cssUrl = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css";
    if (!document.querySelector(`link[href="${cssUrl}"]`)) {
      document.head.appendChild(h("link", { rel: "stylesheet", href: cssUrl }));
    }
    katexLoader = injectScript("https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js")
      .then(() => injectScript("https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js"))
      .catch((e) => {
        katexLoader = null;
        throw e;
      });
  }
  return katexLoader.catch(() => {});
}

export async function typesetMath(container) {
  const root = container || document.body;
  if (!root) return;
  const text = root.textContent || "";
  if (!text.includes("\\(") && !text.includes("\\[") && !text.includes("$$")) return;

  try {
    if (typeof window.renderMathInElement !== "function") {
      await preloadMath();
    }
    if (typeof window.renderMathInElement === "function") {
      window.renderMathInElement(root, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\(", right: "\\)", display: false },
          { left: "\\[", right: "\\]", display: true },
        ],
        throwOnError: false,
      });
    }
  } catch {
    /* fallback teks biasa */
  }
}

export function renderSkeletons(count = 3) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    frag.appendChild(
      h(
        "div",
        { class: "skel-card" },
        h("div", { class: "skel", style: { height: "12px", width: "32%", marginBottom: "10px" } }),
        h("div", { class: "skel", style: { height: "22px", width: "58%", marginBottom: "12px" } }),
        h("div", { class: "skel", style: { height: "14px", width: "92%", marginBottom: "8px" } }),
        h("div", { class: "skel", style: { height: "14px", width: "74%" } })
      )
    );
  }
  return frag;
}
