
import { apiClient } from "../../core/api-client.js";
import { ensureCurrentUserId } from "../../core/session.js";

const ENDPOINT_MY_CONTENTS = "/api/contents/my";
const ENDPOINT_MY_COLLABORATIONS = "/api/collaborations/my-contents";

const PAGE_SIZE = 12;
const DETAILS_PAGE_URL = "../detail/index.html";

const elements = {
    page: document.querySelector("[data-my-contents-page]"),
    errorBox: document.querySelector("[data-my-contents-error]"),
    errorText: document.querySelector("[data-my-contents-error-text]"),
    retryButton: document.querySelector("[data-my-contents-retry]"),
    loadingBox: document.querySelector("[data-my-contents-loading]"),
    categoriesContainer: document.querySelector("[data-my-contents-categories]"),
    ownedCount: document.querySelector("[data-owned-contents-count]"),
    ownedEmpty: document.querySelector("[data-owned-contents-empty]"),
    ownedList: document.querySelector("[data-owned-contents-list]"),
    ownedPagination: document.querySelector("[data-owned-contents-pagination]"),
    collaboratorCount: document.querySelector("[data-collaborator-contents-count]"),
    collaboratorEmpty: document.querySelector("[data-collaborator-contents-empty]"),
    collaboratorList: document.querySelector("[data-collaborator-contents-list]"),
    collaboratorPagination: document.querySelector("[data-collaborator-contents-pagination]"),
    itemTemplate: document.querySelector("[data-my-content-item-template]")
};

const state = {
    isLoading: false,
    hasLoaded: false,
    ownedPage: 0,
    collaborationsPage: 0,
    owned: {
        items: [],
        totalElements: 0,
        totalPages: 0,
        number: 0
    },
    collaborations: {
        items: [],
        totalElements: 0,
        totalPages: 0,
        number: 0
    }
};

function showError(message) {
    if (!elements.errorBox || !elements.errorText) return;

    elements.errorText.textContent = message;
    elements.errorBox.hidden = false;
}

function hideError() {
    if (!elements.errorBox || !elements.errorText) return;

    elements.errorText.textContent = "";
    elements.errorBox.hidden = true;
}

function setLoading(isLoading) {
    state.isLoading = isLoading;

    if (elements.loadingBox) {
        elements.loadingBox.hidden = !isLoading;
    }

    if (elements.categoriesContainer) {
        elements.categoriesContainer.hidden =
            isLoading || (!state.hasLoaded && !isLoading);
    }

    if (elements.retryButton) {
        elements.retryButton.disabled = isLoading;
    }
}

function formatDate(value) {
    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "medium",
        timeStyle: "short"
    }).format(date);
}

function normalizePage(payload, requestedPage) {
    if (Array.isArray(payload)) {
        return {
            items: payload,
            totalElements: payload.length,
            totalPages: payload.length > 0 ? 1 : 0,
            number: 0
        };
    }

    if (!payload || typeof payload !== "object") {
        return {
            items: [],
            totalElements: 0,
            totalPages: 0,
            number: requestedPage
        };
    }

    const items =
        payload.content ??
        payload.items ??
        payload.data;

    if (!Array.isArray(items)) {
        throw new Error(
            "A API retornou uma resposta em formato inesperado."
        );
    }

    return {
        items,
        totalElements: Number(payload.totalElements ?? items.length),
        totalPages: Number(
            payload.totalPages ?? (items.length > 0 ? 1 : 0)
        ),
        number: Number(payload.number ?? requestedPage)
    };
}

function resolveAuthorName(item) {
    return (
        item.ownerName ??
        item.authorName ??
        item.owner?.name ??
        item.author?.name ??
        item.author?.username ??
        null
    );
}

function resolveDetailsUrl(item) {
    const id = item.id ?? item.contentId;

    if (
        id === undefined ||
        id === null ||
        String(id).trim() === ""
    ) {
        return null;
    }

    return `${DETAILS_PAGE_URL}?id=${encodeURIComponent(String(id))}`;
}

function createContentCard(item, roleLabel) {
    const clone = elements.itemTemplate.content.cloneNode(true);

    const titleEl = clone.querySelector("[data-content-title]");
    const roleEl = clone.querySelector("[data-content-role]");
    const statusEl = clone.querySelector("[data-content-status]");
    const authorRow = clone.querySelector("[data-content-author-row]");
    const authorEl = clone.querySelector("[data-content-author]");
    const createdRow = clone.querySelector("[data-content-created-row]");
    const createdEl = clone.querySelector("[data-content-created-at]");
    const updatedRow = clone.querySelector("[data-content-updated-row]");
    const updatedEl = clone.querySelector("[data-content-updated-at]");
    const detailsLink = clone.querySelector("[data-content-details-link]");

    if (titleEl) {
        titleEl.textContent = item.title || "Sem título";
    }

    if (roleEl) {
        roleEl.textContent = roleLabel;
    }

    if (statusEl && typeof item.published === "boolean") {
        statusEl.textContent = item.published
            ? "Publicado"
            : "Rascunho";

        statusEl.classList.toggle("is-published", item.published);
        statusEl.classList.toggle("is-draft", !item.published);
        statusEl.hidden = false;
    }

    const authorName = resolveAuthorName(item);

    if (authorRow && authorEl && authorName) {
        authorEl.textContent = authorName;
        authorRow.hidden = false;
    }

    const createdRaw = item.createdAt;
    const createdFormatted = formatDate(createdRaw);

    if (createdRow && createdEl && createdFormatted) {
        createdEl.textContent = createdFormatted;
        createdEl.setAttribute("datetime", createdRaw);
        createdRow.hidden = false;
    }

    const updatedRaw = item.updatedAt;
    const updatedFormatted = formatDate(updatedRaw);

    if (updatedRow && updatedEl && updatedFormatted) {
        updatedEl.textContent = updatedFormatted;
        updatedEl.setAttribute("datetime", updatedRaw);
        updatedRow.hidden = false;
    }

    const detailsUrl = resolveDetailsUrl(item);

    if (detailsLink && detailsUrl) {
        detailsLink.href = detailsUrl;
        detailsLink.hidden = false;
    } else if (detailsLink) {
        detailsLink.hidden = true;
    }

    return clone;
}

function renderPagination({
    container,
    category,
    pageData
}) {
    if (!container) return;

    if (pageData.totalPages <= 1) {
        container.hidden = true;
        return;
    }

    const previousButton = container.querySelector(
        '[data-page-action="previous"]'
    );

    const nextButton = container.querySelector(
        '[data-page-action="next"]'
    );

    const indicator = container.querySelector(
        "[data-page-indicator]"
    );

    if (previousButton) {
        previousButton.disabled = pageData.number <= 0;
    }

    if (nextButton) {
        nextButton.disabled =
            pageData.number >= pageData.totalPages - 1;
    }

    if (indicator) {
        indicator.textContent =
            `Página ${pageData.number + 1} de ${pageData.totalPages}`;
    }

    container.hidden = false;
}

function renderCategory({
    items,
    totalElements,
    listEl,
    emptyEl,
    countEl,
    roleLabel
}) {
    if (!listEl || !elements.itemTemplate) return;

    listEl.replaceChildren();

    if (countEl) {
        countEl.textContent = String(totalElements);
        countEl.hidden = false;
    }

    if (totalElements === 0) {
        listEl.hidden = true;

        if (emptyEl) {
            emptyEl.hidden = false;
        }

        return;
    }

    if (emptyEl) {
        emptyEl.hidden = true;
    }

    const fragment = document.createDocumentFragment();

    for (const item of items) {
        fragment.appendChild(
            createContentCard(item, roleLabel)
        );
    }

    listEl.appendChild(fragment);
    listEl.hidden = false;
}

function renderAllCategories() {
    renderCategory({
        items: state.owned.items,
        totalElements: state.owned.totalElements,
        listEl: elements.ownedList,
        emptyEl: elements.ownedEmpty,
        countEl: elements.ownedCount,
        roleLabel: "Autor"
    });

    renderCategory({
        items: state.collaborations.items,
        totalElements: state.collaborations.totalElements,
        listEl: elements.collaboratorList,
        emptyEl: elements.collaboratorEmpty,
        countEl: elements.collaboratorCount,
        roleLabel: "Colaborador"
    });

    renderPagination({
        container: elements.ownedPagination,
        category: "owned",
        pageData: state.owned
    });

    renderPagination({
        container: elements.collaboratorPagination,
        category: "collaborations",
        pageData: state.collaborations
    });
}

async function fetchMyContents(page) {
    const userId = await ensureCurrentUserId();
    if (!userId) throw new Error("Não foi possível identificar o usuário logado. Entre novamente.");
    return apiClient.get(ENDPOINT_MY_CONTENTS, {
        query: { page, size: PAGE_SIZE },
        headers: { "X-User-Id": userId }
    });
}

/*
 * O backend não possui um endpoint "conteúdos em que colaboro". Ele é montado
 * a partir dos convites ACEITOS do usuário, confirmando que a colaboração
 * continua ativa (o proprietário pode remover o colaborador depois).
 */
async function fetchMyCollaborations(page) {
    const userId = await ensureCurrentUserId();
    if (!userId) throw new Error("Não foi possível identificar o usuário logado. Entre novamente.");

    const invites = await apiClient.get("/api/collaborations/invites/received", { headers: { "X-User-Id": userId } });
    const accepted = (Array.isArray(invites) ? invites : []).filter((i) => i.status === "ACEITO");
    const ids = [...new Set(accepted.map((i) => i.contentId))];

    const active = await Promise.all(ids.map(async (id) => {
        try {
            const list = await apiClient.get(`/api/collaborations/contents/${id}/collaborators`);
            return list.some((c) => String(c.userId) === String(userId) && c.active !== false) ? id : null;
        } catch { return null; }
    }));
    const contents = (await Promise.all(active.filter(Boolean).map((id) =>
        apiClient.get(`/api/contents/${id}`).catch(() => null)))).filter(Boolean);

    const start = page * PAGE_SIZE;
    const totalPages = Math.max(1, Math.ceil(contents.length / PAGE_SIZE));
    return {
        content: contents.slice(start, start + PAGE_SIZE),
        number: page, size: PAGE_SIZE, totalElements: contents.length, totalPages,
        first: page === 0, last: page >= totalPages - 1, empty: contents.length === 0
    };
}

function getErrorMessage(error) {
    if (error?.status === 401) {
        return "Sua sessão expirou ou não foi encontrada. Entre novamente para visualizar seus conteúdos.";
    }

    if (error?.status === 403) {
        return "Você não tem permissão para acessar esses conteúdos.";
    }

    if (error?.status === 404) {
        return "Um dos serviços necessários para carregar esta página não foi encontrado. Verifique a integração com o backend.";
    }

    if (error instanceof Error && error.message) {
        return error.message;
    }

    return "Não foi possível carregar seus conteúdos. Tente novamente.";
}

export async function loadMyContents({
    ownedPage = state.ownedPage,
    collaborationsPage = state.collaborationsPage
} = {}) {
    if (state.isLoading) return;

    hideError();
    setLoading(true);

    try {
        const [ownedPayload, collaborationsPayload] = await Promise.all([
            fetchMyContents(ownedPage),
            fetchMyCollaborations(collaborationsPage)
        ]);

        state.owned = normalizePage(ownedPayload, ownedPage);
        state.collaborations = normalizePage(
            collaborationsPayload,
            collaborationsPage
        );

        state.ownedPage = state.owned.number;
        state.collaborationsPage = state.collaborations.number;
        state.hasLoaded = true;

        renderAllCategories();
    } catch (error) {
        showError(getErrorMessage(error));
    } finally {
        setLoading(false);
    }
}

function handlePagination(event) {
    const button = event.target.closest(
        "[data-page-category][data-page-action]"
    );

    if (!button || state.isLoading) return;

    const category = button.dataset.pageCategory;
    const action = button.dataset.pageAction;

    if (!["owned", "collaborations"].includes(category)) {
        return;
    }

    const pageData = category === "owned"
        ? state.owned
        : state.collaborations;

    let nextPage = pageData.number;

    if (action === "previous") {
        nextPage--;
    } else if (action === "next") {
        nextPage++;
    }

    if (nextPage < 0 || nextPage >= pageData.totalPages) {
        return;
    }

    if (category === "owned") {
        loadMyContents({
            ownedPage: nextPage,
            collaborationsPage: state.collaborationsPage
        });
    } else {
        loadMyContents({
            ownedPage: state.ownedPage,
            collaborationsPage: nextPage
        });
    }
}

export function initMyContents() {
    if (!elements.page || elements.page.dataset.initialized === "true") {
        return;
    }

    elements.page.dataset.initialized = "true";

    elements.page.addEventListener("click", handlePagination);

    elements.retryButton?.addEventListener("click", () => {
        loadMyContents();
    });

    window.addEventListener("my-contents:refresh", () => {
        loadMyContents({
            ownedPage: 0,
            collaborationsPage: 0
        });
    });

    loadMyContents();
}

initMyContents();