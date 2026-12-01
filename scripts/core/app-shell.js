/*
 * Navegação compartilhada das páginas protegidas.
 * O token é apenas uma indicação de sessão no cliente; a API continua
 * responsável por validar autenticação e autorização.
 */
import { hasToken, removeToken } from "./storage.js";
import { clearCurrentUserId } from "./session.js";

const APP_ROOT = new URL("../../", import.meta.url);

export function appUrl(relativePath) {
    return new URL(relativePath.replace(/^\/+/, ""), APP_ROOT).href;
}

function goToLogin() {
    const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const login = new URL(appUrl("pages/auth/login.html"));
    if (returnTo && returnTo !== login.pathname) {
        login.searchParams.set("returnTo", returnTo);
    }
    window.location.replace(login.href);
}

if (!hasToken()) {
    goToLogin();
} else {
    const header = document.createElement("header");
    header.className = "app-header";
    header.innerHTML = `
        <a class="app-brand" href="${appUrl("pages/contents/explore/index.html")}" aria-label="DevAcademy — Explorar conteúdos">
            <span class="app-brand__mark" aria-hidden="true">D</span>
            <span>DevAcademy</span>
        </a>
        <button class="app-nav-toggle" type="button" aria-expanded="false" aria-controls="app-navigation">
            <span class="app-sr-only">Abrir navegação</span>
            <span aria-hidden="true">☰</span>
        </button>
        <nav class="app-nav" id="app-navigation" aria-label="Navegação principal">
            <a data-route="explore" href="${appUrl("pages/contents/explore/index.html")}">Explorar</a>
            <a data-route="my-contents" href="${appUrl("pages/contents/my-contents/index.html")}">Meus conteúdos</a>
            <a data-route="create" href="${appUrl("pages/contents/create/index.html")}">Criar conteúdo</a>
            <button class="app-logout" type="button">Sair</button>
        </nav>`;
    document.body.prepend(header);

    const currentPath = window.location.pathname;
    for (const link of header.querySelectorAll("[data-route]")) {
        const target = new URL(link.href).pathname;
        if (currentPath === target || currentPath.startsWith(target.replace(/index\.html$/, ""))) {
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

    header.querySelector(".app-logout").addEventListener("click", () => {
        removeToken();
        clearCurrentUserId();
        window.location.replace(appUrl("pages/auth/login.html"));
    });
}
