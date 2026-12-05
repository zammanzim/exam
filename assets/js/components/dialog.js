// ==========================================================================
// DIALOG & TOAST — Sistem Modal & Notifikasi Terpusat
// ==========================================================================

import { h, ic, mount } from "../core/dom.js?cb=82";

let backdropEl = null;
let toastStackEl = null;
let keyBound = false;

function ensureModalDOM() {
  if (backdropEl) return backdropEl;
  backdropEl = h("div", {
    class: "modal-backdrop",
    onClick: (e) => {
      if (e.target === backdropEl) closeModal();
    },
  });
  document.body.appendChild(backdropEl);

  if (!keyBound) {
    keyBound = true;
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && backdropEl && backdropEl.classList.contains("open")) {
        closeModal();
      }
    });
  }
  return backdropEl;
}

export function openModal({ title = "", wide = false, content = null, actions = [] } = {}) {
  const host = ensureModalDOM();

  const headerNode = h(
    "div",
    { class: "modal-head" },
    typeof title === "string" ? h("h3", { class: "modal-title" }, title) : title,
    h(
      "button",
      { type: "button", class: "modal-close", title: "Tutup", onClick: () => closeModal() },
      ic("fa-solid fa-xmark")
    )
  );

  const actionsNode = actions.length
    ? h(
        "div",
        { class: "modal-actions" },
        actions.map((act) =>
          h(
            "button",
            {
              type: "button",
              class: `btn ${act.variant || "btn-outline"}`,
              onClick: () => {
                if (act.onClick) act.onClick();
                else closeModal();
              },
            },
            act.icon ? ic(act.icon) : null,
            act.label
          )
        )
      )
    : null;

  mount(
    host,
    h(
      "div",
      { class: `modal-dialog${wide ? " wide" : ""}`, role: "dialog", "aria-modal": "true" },
      headerNode,
      h("div", { class: "modal-body" }, content),
      actionsNode
    )
  );

  requestAnimationFrame(() => host.classList.add("open"));
}

export function closeModal() {
  if (backdropEl) {
    backdropEl.classList.remove("open");
  }
}

export function notify(message, isError = false) {
  if (!toastStackEl) {
    toastStackEl = h("div", { class: "toast-stack", "aria-live": "polite" });
    document.body.appendChild(toastStackEl);
  }
  const item = h("div", { class: `toast-item${isError ? " error" : ""}` }, String(message || ""));
  toastStackEl.appendChild(item);
  setTimeout(() => {
    item.style.opacity = "0";
    item.style.transition = "opacity 0.2s";
    setTimeout(() => item.remove(), 220);
  }, 2600);
}
