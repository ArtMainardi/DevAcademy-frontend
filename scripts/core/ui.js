/* Utilitários de interface: toasts, diálogos, avatar, datas. */
function host() {
    let el = document.querySelector(".toast-host");
    if (!el) {
        el = document.createElement("div");
        el.className = "toast-host";
        el.setAttribute("aria-live", "polite");
        document.body.append(el);
    }
    return el;
}

export function toast(message, type = "success", ms = 3800) {
    const icons = { success: "✓", error: "!", info: "i", warning: "!" };
    const t = document.createElement("div");
    t.className = `toast toast--${type}`;
    t.innerHTML = `<span class="toast__icon" aria-hidden="true">${icons[type] || "i"}</span><span class="toast__text"></span>`;
    t.querySelector(".toast__text").textContent = message;
    host().append(t);
    requestAnimationFrame(() => t.classList.add("is-in"));
    setTimeout(() => {
        t.classList.remove("is-in");
        t.classList.add("is-out");
        setTimeout(() => t.remove(), 350);
    }, ms);
}

/** Diálogo modal. Retorna Promise com o valor (texto, true) ou null se cancelar. */
export function dialog({ title, message = "", confirmText = "Confirmar", cancelText = "Cancelar",
    input = false, placeholder = "", required = false, danger = false }) {
    return new Promise((resolve) => {
        const overlay = document.createElement("div");
        overlay.className = "modal-overlay";
        overlay.innerHTML = `
          <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <h2 class="modal__title" id="modal-title"></h2>
            <p class="modal__message"></p>
            ${input ? '<textarea class="form-control modal__input" rows="4"></textarea><p class="form-error modal__error" hidden>Preencha este campo.</p>' : ""}
            <div class="modal__actions">
              <button type="button" class="btn btn-secondary" data-cancel></button>
              <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"}" data-ok></button>
            </div>
          </div>`;
        overlay.querySelector(".modal__title").textContent = title;
        overlay.querySelector(".modal__message").textContent = message;
        overlay.querySelector("[data-cancel]").textContent = cancelText;
        overlay.querySelector("[data-ok]").textContent = confirmText;
        const field = overlay.querySelector(".modal__input");
        if (field) field.placeholder = placeholder;
        const close = (v) => {
            overlay.classList.remove("is-in");
            document.removeEventListener("keydown", onKey);
            setTimeout(() => overlay.remove(), 250);
            resolve(v);
        };
        const ok = () => {
            if (input) {
                const v = field.value.trim();
                if (required && !v) { overlay.querySelector(".modal__error").hidden = false; field.focus(); return; }
                return close(v);
            }
            close(true);
        };
        const onKey = (e) => { if (e.key === "Escape") close(null); };
        overlay.querySelector("[data-ok]").addEventListener("click", ok);
        overlay.querySelector("[data-cancel]").addEventListener("click", () => close(null));
        overlay.addEventListener("mousedown", (e) => { if (e.target === overlay) close(null); });
        document.addEventListener("keydown", onKey);
        document.body.append(overlay);
        requestAnimationFrame(() => { overlay.classList.add("is-in"); (field || overlay.querySelector("[data-ok]")).focus(); });
    });
}

export const confirmDialog = (o) => dialog(o);
export const promptDialog = (o) => dialog({ ...o, input: true });

export function initials(name = "") {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function avatarHtml(name, size = "md") {
    const hue = [...String(name)].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    return `<span class="avatar avatar--${size}" style="--hue:${hue}" aria-hidden="true">${initials(name).replace(/[<>&]/g, "")}</span>`;
}

export function formatDate(iso, withTime = true) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return new Intl.DateTimeFormat("pt-BR", withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(d);
}

export function relativeTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const diff = (Date.now() - d.getTime()) / 1000;
    const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
    for (const [unit, secs] of [["day", 86400], ["hour", 3600], ["minute", 60]]) {
        if (Math.abs(diff) >= secs) return rtf.format(-Math.round(diff / secs), unit);
    }
    return "agora há pouco";
}

export function escapeHtml(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function stars(avg) {
    const n = Math.round(avg || 0);
    return `<span class="stars" aria-label="${(avg || 0).toFixed(1)} de 5">${"★".repeat(n)}<span class="stars__off">${"★".repeat(5 - n)}</span></span>`;
}
