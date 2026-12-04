/* Comportamentos visuais globais: revelação ao rolar, ripple e transição de página. */
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Entrada dos elementos principais, aplicada a cartões que aparecem na tela. */
const REVEAL = [
    ".content-card", ".content-article", ".card", ".correction-card", ".collab-card", ".notification-item",
    ".contents-state", ".stat-tile", ".panel", ".hashtag-cloud__item", ".invite-card", ".timeline__item",
    ".content-history__item", ".collaboration__item", ".notifications-item"
].join(",");

const io = reduce ? null : new IntersectionObserver((entries) => {
    for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
    }
}, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });

function watch(root = document) {
    root.querySelectorAll?.(REVEAL).forEach((el) => {
        if (el.dataset.rv) return;
        el.dataset.rv = "1";
        if (!io) return el.classList.add("is-visible");
        const siblings = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
        el.style.setProperty("--rv-delay", `${Math.min(siblings, 8) * 55}ms`);
        el.classList.add("reveal");
        io.observe(el);
    });
}

watch();
new MutationObserver((muts) => {
    for (const m of muts) m.addedNodes.forEach((n) => {
        if (n.nodeType === 1) { if (n.matches?.(REVEAL)) watch(n.parentElement); else watch(n); }
    });
}).observe(document.body, { childList: true, subtree: true });

/* Ripple nos botões. */
document.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest?.(".btn, button.btn-primary");
    if (!btn || btn.disabled || reduce) return;
    const r = btn.getBoundingClientRect();
    const dot = document.createElement("span");
    const size = Math.max(r.width, r.height) * 1.6;
    dot.className = "ripple";
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    btn.append(dot);
    setTimeout(() => dot.remove(), 650);
});

/* Barra de progresso de leitura no topo (páginas de conteúdo). */
const bar = document.createElement("div");
bar.className = "scroll-progress";
document.body.append(bar);
addEventListener("scroll", () => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
}, { passive: true });

/* Transição suave ao sair da página. */
document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href]");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank") return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname === location.pathname && url.hash) return;
    if (reduce) return;
    e.preventDefault();
    document.body.classList.add("is-leaving");
    setTimeout(() => { location.href = a.href; }, 160);
});
addEventListener("pageshow", () => document.body.classList.remove("is-leaving"));
