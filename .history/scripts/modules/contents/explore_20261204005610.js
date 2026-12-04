import { apiClient } from "../../core/api-client.js";

/* =========================================================
   EXPLORAR CONTEÚDOS
   Endpoint: GET /api/contents/explore (página Spring)

   Parâmetro enviado: apenas `page` (base 0 na API).
   Na URL do navegador, `?page=` usa base 1 e serve só para
   manter a página ao recarregar ou voltar.
   ========================================================= */

const ENDPOINT = "/api/contents/explore";
const INTERACTIONS_ENDPOINT = "/api/interactions/contents";
const DETAIL_PAGE = "../detail/index.html";
const EXCERPT_LENGTH = 220;

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    year: "numeric"
});

const elements = {
    title: document.querySelector("#explore-title"),
    region: document.querySelector("#explore-region"),
    summary: document.querySelector("#explore-summary"),
    loading: document.querySelector("#explore-loading"),
    error: document.querySelector("#explore-error"),
    errorText: document.querySelector("#explore-error-text"),
    retry: document.querySelector("#explore-retry"),
    empty: document.querySelector("#explore-empty"),
    list: document.querySelector("#explore-list"),
    pagination: document.querySelector("#explore-pagination"),
    paginationInfo: document.querySelector("#explore-pagination-info"),
    paginationList: document.querySelector("#explore-pagination-list"),
    cardTemplate: document.querySelector("#explore-card-template"),
    tagTemplate: document.querySelector("#explore-tag-template"),
    pageItemTemplate: document.querySelector("#explore-page-item-template")
};

const state = {
    page: 1,
    requestId: 0,
    likedIds: new Set(),
    pendingLikes: new Set()
};

/* ---------------------------------------------------------
   Estados da tela
   --------------------------------------------------------- */
function showState(name) {
    const panels = {
        loading: elements.loading,
        error: elements.error,
        empty: elements.empty,
        list: elements.list
    };

    for (const [key, panel] of Object.entries(panels)) {
        panel.hidden = key !== name;
    }

    elements.region.setAttribute(
        "aria-busy",
        name === "loading" ? "true" : "false"
    );

    if (name === "loading" || name === "error") {
        elements.summary.hidden = true;
        elements.pagination.hidden = true;
    }
}

function showError(error) {
    const status = error?.status;

    elements.errorText.textContent =
        status === 401 || status === 403
            ? "Você precisa entrar na sua conta para ver os conteúdos."
            : "Verifique sua conexão e tente novamente.";

    showState("error");
}

/* ---------------------------------------------------------
   URL e navegação
   --------------------------------------------------------- */
function getPageFromUrl() {
    const value = Number.parseInt(
        new URLSearchParams(window.location.search).get("page"),
        10
    );

    return Number.isInteger(value) && value >= 1 ? value : 1;
}

function updateUrl(page, { replace = false } = {}) {
    const url = new URL(window.location.href);

    if (page <= 1) {
        url.searchParams.delete("page");
    } else {
        url.searchParams.set("page", String(page));
    }

    const method = replace ? "replaceState" : "pushState";
    window.history[method]({ page }, "", url.href);
}

function buildDetailUrl(id) {
    const params = new URLSearchParams({ id: String(id) });
    return `${DETAIL_PAGE}?${params}`;
}

/* ---------------------------------------------------------
   Dados
   --------------------------------------------------------- */
async function fetchPage(page) {
    const query = new URLSearchParams({ page: String(page - 1) });
    const data = await apiClient.get(`${ENDPOINT}?${query}`);

    if (!data || !Array.isArray(data.content)) {
        throw new Error("Resposta inválida da API.");
    }

    return data;
}

function readPageMeta(data, requestedPage) {
    const totalElements = Number.isInteger(data.totalElements)
        ? data.totalElements
        : data.content.length;

    const totalPages = Number.isInteger(data.totalPages)
        ? data.totalPages
        : 1;

    const currentPage = Number.isInteger(data.number)
        ? data.number + 1
        : requestedPage;

    return { totalElements, totalPages, currentPage };
}

/* Só exibe o que pode ser linkado e que não foi marcado como rascunho */
function isPublicItem(item) {
    return Boolean(item) && item.id != null && item.published !== false;
}

/* ---------------------------------------------------------
   Curtidas (interação na página)
   --------------------------------------------------------- */
function updateLikeButtonState(button, isLiked) {
    const label = button.querySelector('[data-field="like-label"]');

    button.setAttribute("aria-pressed", isLiked ? "true" : "false");
    button.classList.toggle("is-liked", isLiked);

    if (label) {
        label.textContent = isLiked ? "Descurtir" : "Curtir";
    }
}

function setLikeButtonLoading(button, isLoading) {
    button.disabled = isLoading;
    button.setAttribute("aria-busy", isLoading ? "true" : "false");
    button.classList.toggle("is-loading", isLoading);
}

function show