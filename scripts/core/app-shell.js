/*
 * Navegação compartilhada das páginas protegidas.
 * O token indica apenas sessão no cliente; a API valida autenticação e permissões.
 */
import { hasToken, removeToken } from "./storage.js";
import { clearCurrentUserId, getCurrentUser, ensureCurrentUserId, getCurrentUserId, setCurrentUser } from "./session.js";
import { get } from "./api-client.js";
import { avatarHtml, escapeHtml } from "./ui.js";

const APP_ROOT = new URL("../../", import.meta.url);

export function appUrl(relativePath) {
    return new URL(relativePath.replace(/^\/+/, ""), APP_ROOT).href;
}

/* Fontes e estilos de polimento carregados em todas as páginas protegidas. */
function injectAssets() {
    if (!document.querySelector("link[data-polish]")) {
        const pre = document.createElement("link");
        pre.rel = "stylesheet";
        pre.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@600;700;800&display=swap";
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = appUrl("styles/polish.css");
        css.dataset.polish = "";
        document.head.append(pre, css);
    }
    import("./polish.js");
}

function goToLogin() {
    const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const login = new URL(appUrl("pages/auth/login.html"));
    if (returnTo && returnTo !== login.pathname) login.searchParams.set("returnTo", returnTo);
    window.location.replace(login.href);
}

const LINKS = [
    ["explore", "Explorar", "pages/contents/explore/index.html"],
    ["my-contents", "Meus conteúdos", "pages/contents/my-contents/index.html"],
    ["hashtags", "Hashtags", "pages/hashtags/index.html"],
    ["corrections", "Correções", "pages/corrections/manage/index.html"],
    ["collab", "Colaboração", "pages/collaboration/invitations/received/index.html"],
];

if (!hasToken()) {
    goToLogin();
} else {
    injectAssets();
    document.body.classList.add("has-shell");

    const header = document.createElement("header");
    header.className = "app-header";
    header.innerHTML = `
        <a class="app-brand" href="${appUrl("pages/contents/explore/index.html")}" aria-label="DevAcademy — Explorar conteúdos">
            <span class="app-brand__mark" aria-hidden="true">D</span>
            <span class="app-brand__name">DevAcademy</span>
        </a>
        <button class="app-nav-toggle" type="button" aria-expanded="false" aria-controls="app-navigation">
            <span class="app-sr-only">Abrir navegação</span><span aria-hidden="true">☰</span>
        </button>
        <nav class="app-nav" id="app-navigation" aria-label="Navegação principal">
            ${LINKS.map(([k, label, path]) => `<a data-route="${k}" href="${appUrl(path)}">${label}</a>`).join("")}
            <a class="app-nav__cta" data-route="create" href="${appUrl("pages/contents/create/index.html")}">＋ Criar</a>
            <a class="app-bell" data-route="notifications" href="${appUrl("pages/notifications/index.html")}" aria-label="Notificações">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>
                <span class="app-bell__badge" hidden>0</span>
            </a>
            <div class="app-user">
                <button class="app-user__button" type="button" aria-haspopup="true" aria-expanded="false">
                    <span data-avatar></span>
                    <span class="app-user__name" data-user-name>Minha conta</span>
                </button>
                <div class="app-user__menu" role="menu" hidden>
                    <a role="menuitem" href="${appUrl("pages/profile/index.html")}">Meu perfil</a>
                    <a role="menuitem" href="${appUrl("pages/settings/index.html")}">Configurações</a>
                    <a role="menuitem" href="${appUrl("pages/collaboration/invitations/sent/index.html")}">Convites enviados</a>
                    <button role="menuitem" class="app-logout" type="button">Sair</button>
                </div>
            </div>
        </nav>`;
    document.body.prepend(header);

    const currentPath = window.location.pathname;
    for (const link of header.querySelectorAll("[data-route]")) {
        const target = new URL(link.href).pathname.replace(/index\.html$/, "");
        const group = target.replace(/\/(invitations\/received|manage)\/$/, "/");
        if (currentPath.startsWith(group) && !(link.dataset.route === "explore" && currentPath.includes("/my-contents"))) {
            link.setAttribute("aria-current", "page");
        }
    }

    const toggle = header.querySelector(".app-nav-toggle");
    const nav = header.querySelector(".app-nav");
    toggle.addEventListener("click", () => {
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!expanded));
        nav.classList.toggle("is-open", !expanded);
    });

    const userBtn = header.querySelector(".app-user__button");
    const menu = header.querySelector(".app-user__menu");
    const setMenu = (open) => { menu.hidden = !open; userBtn.setAttribute("aria-expanded", String(open)); };
    userBtn.addEventListener("click", (e) => { e.stopPropagation(); setMenu(menu.hidden); });
    document.addEventListener("click", () => setMenu(false));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

    header.querySelector(".app-logout").addEventListener("click", () => {
        removeToken();
        clearCurrentUserId();
        window.location.replace(appUrl("pages/auth/login.html"));
    });

    const paintUser = (u) => {
        if (!u) return;
        header.querySelector("[data-avatar]").innerHTML = avatarHtml(u.name, "sm");
        header.querySelector("[data-user-name]").textContent = (u.name || "Minha conta").split(" ")[0];
    };
    paintUser(getCurrentUser());

    /* Carrega o usuário e a contagem de notificações não lidas. */
    (async () => {
        try {
            const id = getCurrentUserId() || await ensureCurrentUserId();
            if (!id) return;
            if (!getCurrentUser()) { const u = await get(`/api/users/${id}`); setCurrentUser(u); paintUser(u); }
            const count = await get(`/api/notifications/${id}/unread/count`);
            const n = typeof count === "number" ? count : Number(count?.count ?? count?.unread ?? count ?? 0);
            const badge = header.querySelector(".app-bell__badge");
            if (n > 0) { badge.textContent = n > 99 ? "99+" : String(n); badge.hidden = false; }
        } catch { /* a navegação funciona sem esses dados */ }
    })();
}
