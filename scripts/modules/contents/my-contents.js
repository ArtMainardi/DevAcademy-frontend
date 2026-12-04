
/**
 * Módulo: Meus Conteúdos
 * Caminho: scripts/modules/contents/my-contents.js
 *
 * Integração:
 * GET /api/contents/my
 *
 * Header obrigatório:
 * X-User-Id: <userId do usuário autenticado>
 *
 * A autenticação JWT é gerenciada pelo apiClient.
 *
 * IMPORTANTE:
 * O frontend somente consegue exibir colaborações se o backend
 * retornar essas informações no endpoint.
 */

import { apiClient } from "../../core/api-client.js";
import { getCurrentUserId } from "../../core/session.js";

/* =========================================================
   1. CONFIGURAÇÕES
   ========================================================= */

const ENDPOINT_MY_CONTENTS = "/api/contents/my";
const DETAILS_PAGE_BASE_URL = "../details/index.html";

const PENDING_OR_REJECTED_STATUSES = new Set([
    "PENDING",
    "INVITED",
    "WAITING",
    "REJECTED",
    "DECLINED",
    "REVOKED",
    "CANCELED",
    "CANCELLED",
    "PENDENTE",
    "RECUSADO",
    "REVOGADO",
    "CANCELADO",
    "CANCELADA"
]);

/* =========================================================
   2. ELEMENTOS DA INTERFACE
   ========================================================= */

const elements = {
    page: document.querySelector("[data-my-contents-page]"),
    errorBox: document.querySelector("[data-my-contents-error]"),
    errorText: document.querySelector("[data-my-contents-error-text]"),
    loadingBox: document.querySelector("[data-my-contents-loading]"),
    categoriesContainer: document.querySelector("[data-my-contents-categories]"),

    ownedCount: document.querySelector("[data-owned-contents-count]"),
    ownedEmpty: document.querySelector("[data-owned-contents-empty]"),
    ownedList: document.querySelector("[data-owned-contents-list]"),

    collaboratorCount: document.querySelector("[data-collaborator-contents-count]"),
    collaboratorEmpty: document.querySelector("[data-collaborator-contents-empty]"),
    collaboratorList: document.querySelector("[data-collaborator-contents-list]"),

    itemTemplate: document.querySelector("[data-my-content-item-template]")
};

/* =========================================================
   3. ESTADO DO MÓDULO
   ========================================================= */

const state = {
    isLoading: false,
    owned: [],
    collaborations: []
};

/* =========================================================
   4. CONTROLE DE MENSAGENS E CARREGAMENTO
   ========================================================= */

function hideError() {
    if (!elements.errorBox || !elements.errorText) return;

    elements.errorBox.hidden = true;
    elements.errorText.textContent = "";
}

function showError(message) {
    if (!elements.errorBox || !elements.errorText) return;

    elements.errorText.textContent = message;
    elements.errorBox.hidden = false;
}

function setLoading(isLoading) {
    state.isLoading = isLoading;

    if (elements.loadingBox) {
        elements.loadingBox.hidden = !isLoading;
    }

    if (elements.categoriesContainer) {
        elements.categoriesContainer.hidden = isLoading;
    }
}

/* =========================================================
   5. UTILITÁRIOS
   ========================================================= */

function formatDate(isoDate) {
    if (!isoDate) return null;

    const date = new Date(isoDate);

    if (Number.isNaN(date.getTime())) return null;

    return new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
    }).format(date);
}

/**
 * Verifica se uma colaboração foi aceita.
 *
 * Convites pendentes, recusados, cancelados ou revogados
 * não devem aparecer na categoria de colaborações.
 */
function isAcceptedCollaboration(item) {
    if (!item || typeof item !== "object") return false;

    const status = String(
        item.collaborationStatus ??
        item.inviteStatus ??
        item.status ??
        ""
    ).toUpperCase();

    if (status && PENDING_OR_REJECTED_STATUSES.has(status)) {
        return false;
    }

    if (
        item.accepted === false ||
        item.isAccepted === false ||
        item.pending === true
    ) {
        return false;
    }

    return true;
}

/**
 * Verifica se o conteúdo pertence ao usuário autenticado.
 */
function isOwnedByUser(item, userId) {
    if (!item || typeof item !== "object") return false;

    const role = String(
        item.userRole ?? item.role ?? ""
    ).toUpperCase();

    if (["OWNER", "AUTHOR", "CREATOR"].includes(role)) {
        return true;
    }

    if (["COLLABORATOR", "EDITOR", "COAUTHOR"].includes(role)) {
        return false;
    }

    const ownerId =
        item.authorId ??
        item.ownerId ??
        item.userId ??
        item.author?.id ??
        item.owner?.id;

    if (ownerId !== undefined && ownerId !== null) {
        return String(ownerId) === String(userId);
    }

    /*
     * Se o backend não informar o papel nem o autor,
     * considera-se que o conteúdo pertence ao usuário,
     * seguindo o contrato esperado de /api/contents/my.
     *
     * Se o endpoint retornar uma lista mista, o backend
     * deverá fornecer informações para identificar o papel.
     */
    return true;
}

/* =========================================================
   6. CLASSIFICAÇÃO DOS CONTEÚDOS
   ========================================================= */

/**
 * Classifica o retorno de GET /api/contents/my em:
 *
 * owned:
 * Conteúdos criados pelo usuário.
 *
 * collaborations:
 * Conteúdos em que o usuário é colaborador aceito.
 *
 * O backend pode retornar listas separadas ou uma lista única.
 */
function classifyContents(payload, userId) {
    if (
        payload &&
        !Array.isArray(payload) &&
        typeof payload === "object"
    ) {
        const ownedSource =
            payload.owned ??
            payload.ownedContents ??
            payload.created ??
            payload.authored;

        const collaboratorSource =
            payload.collaborations ??
            payload.collaboratorContents ??
            payload.collaborator ??
            payload.shared;

        if (
            Array.isArray(ownedSource) ||
            Array.isArray(collaboratorSource)
        ) {
            return {
                owned: Array.isArray(ownedSource)
                    ? ownedSource
                    : [],

                collaborations: Array.isArray(collaboratorSource)
                    ? collaboratorSource.filter(isAcceptedCollaboration)
                    : []
            };
        }

        const wrappedList =
            payload.items ??
            payload.content ??
            payload.data;

        if (Array.isArray(wrappedList)) {
            return classifyFlatList(wrappedList, userId);
        }
    }

    if (Array.isArray(payload)) {
        return classifyFlatList(payload, userId);
    }

    return {
        owned: [],
        collaborations: []
    };
}

/**
 * Classifica uma lista única de conteúdos.
 */
function classifyFlatList(items, userId) {
    const owned = [];
    const collaborations = [];

    for (const item of items) {
        if (!item || typeof item !== "object") continue;

        if (isOwnedByUser(item, userId)) {
            owned.push(item);
        } else if (isAcceptedCollaboration(item)) {
            collaborations.push(item);
        }
    }

    return {
        owned,
        collaborations
    };
}

/* =========================================================
   7. INFORMAÇÕES DOS CONTEÚDOS
   ========================================================= */

function resolveAuthorName(item) {
    return (
        item.authorName ??
        item.ownerName ??
        item.author?.name ??
        item.author?.username ??
        item.owner?.name ??
        null
    );
}

function resolveDetailsUrl(item) {
    if (item.detailsUrl) {
        return item.detailsUrl;
    }

    const id = item.id ?? item.contentId;

    if (
        id !== undefined &&
        id !== null &&
        String(id).trim() !== ""
    ) {
        return `${DETAILS_PAGE_BASE_URL}?id=${encodeURIComponent(String(id))}`;
    }

    return null;
}

/* =========================================================
   8. CRIAÇÃO DOS CARDS
   ========================================================= */

function createContentCard(item, roleLabel) {
    const clone = elements.itemTemplate.content.cloneNode(true);

    const titleEl = clone.querySelector("[data-content-title]");
    const roleEl = clone.querySelector("[data-content-role]");

    const authorRow = clone.querySelector("[data-content-author-row]");
    const authorEl = clone.querySelector("[data-content-author]");

    const publishedRow = clone.querySelector("[data-content-published-row]");
    const publishedEl = clone.querySelector("[data-content-published-at]");

    const updatedRow = clone.querySelector("[data-content-updated-row]");
    const updatedEl = clone.querySelector("[data-content-updated-at]");

    const detailsLink = clone.querySelector("[data-content-details-link]");

    if (titleEl) {
        titleEl.textContent = item.title || "Sem título";
    }

    if (roleEl && roleLabel) {
        roleEl.textContent = roleLabel;
        roleEl.hidden = false;
    }

    const authorName = resolveAuthorName(item);

    if (authorRow && authorEl && authorName) {
        authorEl.textContent = authorName;
        authorRow.hidden = false;
    }

    const publishedRaw = item.publishedAt ?? item.createdAt;
    const publishedFormatted = formatDate(publishedRaw);

    if (publishedRow && publishedEl && publishedFormatted) {
        publishedEl.textContent = publishedFormatted;
        publishedEl.setAttribute("datetime", publishedRaw);
        publishedRow.hidden = false;
    }

    const updatedRaw = item.updatedAt ?? item.lastModifiedAt;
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
    }

    return clone;
}

/* =========================================================
   9. RENDERIZAÇÃO DAS CATEGORIAS
   ========================================================= */

function renderCategory({
    items,
    listEl,
    emptyEl,
    countEl,
    roleLabel
}) {
    if (!listEl || !elements.itemTemplate) return;

    listEl.textContent = "";

    if (countEl) {
        countEl.textContent = String(items.length);
        countEl.hidden = false;
    }

    if (items.length === 0) {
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
        items: state.owned,
        listEl: elements.ownedList,
        emptyEl: elements.ownedEmpty,
        countEl: elements.ownedCount,
        roleLabel: "Autor"
    });

    renderCategory({
        items: state.collaborations,
        listEl: elements.collaboratorList,
        emptyEl: elements.collaboratorEmpty,
        countEl: elements.collaboratorCount,
        roleLabel: "Colaborador"
    });
}

/* =========================================================
   10. COMUNICAÇÃO COM A API
   ========================================================= */

/**
 * Consulta os conteúdos do usuário autenticado.
 *
 * O apiClient adiciona o JWT automaticamente.
 * O X-User-Id é obtido exclusivamente pelo módulo de sessão.
 */
async function fetchMyContents(userId) {
    return apiClient.get(ENDPOINT_MY_CONTENTS, {
        headers: {
            "X-User-Id": String(userId)
        }
    });
}

/* =========================================================
   11. CARREGAMENTO DOS CONTEÚDOS
   ========================================================= */

export async function loadMyContents() {
    if (state.isLoading) return;

    hideError();

    const userId = getCurrentUserId();

    if (!userId) {
        state.owned = [];
        state.collaborations = [];

        renderAllCategories();

        showError(
            "Sessão não identificada. Faça login para visualizar seus conteúdos."
        );

        return;
    }

    setLoading(true);

    try {
        const payload = await fetchMyContents(userId);

        const {
            owned,
            collaborations
        } = classifyContents(payload, userId);

        state.owned = owned;
        state.collaborations = collaborations;

        renderAllCategories();

    } catch (error) {
        state.owned = [];
        state.collaborations = [];

        renderAllCategories();

        const message =
            error instanceof Error && error.message
                ? error.message
                : "Erro ao carregar seus conteúdos. Tente novamente.";

        showError(message);

    } finally {
        setLoading(false);
    }
}

/* =========================================================
   12. INICIALIZAÇÃO
   ========================================================= */

export function initMyContents() {
    if (!elements.page) return;

    // Permite atualização após criação, edição ou aceite de convite.
    window.addEventListener("my-contents:refresh", () => {
        loadMyContents();
    });

    loadMyContents();
}

document.addEventListener("DOMContentLoaded", () => {
    initMyContents();
});