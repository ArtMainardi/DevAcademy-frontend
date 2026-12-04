/**
 * Módulo: Meus Conteúdos (scripts/modules/contents/my-contents.js)
 * ---------------------------------------------------------------------------
 * Integração com o endpoint documentado:
 *   GET /api/contents/my
 *   Header obrigatório: X-User-Id: <userId do usuário autenticado>
 *
 * PENDÊNCIA / VERIFICAÇÃO DE BACKEND:
 * - Caso `GET /api/contents/my` retorne exclusivamente os conteúdos de autoria
 *   do usuário (sem incluir conteúdos em que ele atua como colaborador aceito),
 *   este módulo NÃO simula nem inventa colaborações no frontend.
 * - Nessa situação, será necessário ajustar o backend para:
 *   1) Incluir no retorno de `GET /api/contents/my` os conteúdos em que o
 *      usuário é colaborador com convite aceito (diferenciando o papel, ex.:
 *      `role: "OWNER" | "COLLABORATOR"` ou separando em listas distintas); OU
 *   2) Disponibilizar um endpoint dedicado para listar colaborações aceitas
 *      do usuário autenticado.
 * - Convites pendentes (`PENDING`, `INVITED`, etc.) são explicitamente
 *   ignorados e nunca exibidos como colaboração aceita.
 */

const ENDPOINT_MY_CONTENTS = '/api/contents/my';
const DETAILS_PAGE_BASE_URL = '../details/index.html';

const PENDING_OR_REJECTED_STATUSES = new Set([
    'PENDING',
    'INVITED',
    'WAITING',
    'REJECTED',
    'DECLINED',
    'REVOKED',
    'CANCELED',
    'CANCELLED'
]);

const elements = {
    page: document.querySelector('[data-my-contents-page]'),
    errorBox: document.querySelector('[data-my-contents-error]'),
    errorText: document.querySelector('[data-my-contents-error-text]'),
    loadingBox: document.querySelector('[data-my-contents-loading]'),
    categoriesContainer: document.querySelector('[data-my-contents-categories]'),
    ownedCount: document.querySelector('[data-owned-contents-count]'),
    ownedEmpty: document.querySelector('[data-owned-contents-empty]'),
    ownedList: document.querySelector('[data-owned-contents-list]'),
    collaboratorCount: document.querySelector('[data-collaborator-contents-count]'),
    collaboratorEmpty: document.querySelector('[data-collaborator-contents-empty]'),
    collaboratorList: document.querySelector('[data-collaborator-contents-list]'),
    itemTemplate: document.querySelector('[data-my-content-item-template]')
};

const state = {
    isLoading: false,
    owned: [],
    collaborations: []
};

/**
 * Obtém o userId do usuário autenticado a partir do mecanismo de sessão
 * existente (sem nenhum ID fixo).
 */
function getAuthenticatedUserId() {
    const storageSources = [window.sessionStorage, window.localStorage];
    const directKeys = ['userId', 'user_id', 'authUserId'];
    const objectKeys = ['session', 'authSession', 'auth_session', 'user', 'authUser', 'currentUser'];

    for (const storage of storageSources) {
        if (!storage) continue;

        for (const key of directKeys) {
            const raw = storage.getItem(key);
            if (raw && String(raw).trim() !== '') {
                return String(raw).trim();
            }
        }

        for (const key of objectKeys) {
            const raw = storage.getItem(key);
            if (!raw) continue;

            try {
                const parsed = JSON.parse(raw);
                const candidate =
                    parsed?.userId ??
                    parsed?.user?.id ??
                    parsed?.user?.userId ??
                    parsed?.id;

                if (candidate !== undefined && candidate !== null && String(candidate).trim() !== '') {
                    return String(candidate).trim();
                }
            } catch {
                // Ignora valores que não sejam JSON válido
            }
        }
    }

    return null;
}

function hideError() {
    if (!elements.errorBox || !elements.errorText) return;
    elements.errorBox.hidden = true;
    elements.errorText.textContent = '';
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

function formatDate(isoDate) {
    if (!isoDate) return null;
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return null;

    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short'
    }).format(date);
}

function isAcceptedCollaboration(item) {
    if (!item || typeof item !== 'object') return false;

    const status = String(
        item.collaborationStatus ?? item.inviteStatus ?? item.status ?? ''
    ).toUpperCase();

    if (status && PENDING_OR_REJECTED_STATUSES.has(status)) {
        return false;
    }

    if (item.accepted === false || item.isAccepted === false || item.pending === true) {
        return false;
    }

    return true;
}

function isOwnedByUser(item, userId) {
    if (!item || typeof item !== 'object') return false;

    const role = String(item.userRole ?? item.role ?? '').toUpperCase();
    if (role === 'OWNER' || role === 'AUTHOR' || role === 'CREATOR') {
        return true;
    }

    if (role === 'COLLABORATOR' || role === 'EDITOR' || role === 'COAUTHOR') {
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

    // Quando o endpoint retorna apenas conteúdos próprios sem campo explícito de papel/autor
    return true;
}

/**
 * Classifica o retorno de GET /api/contents/my em:
 * - owned: conteúdos criados pelo usuário
 * - collaborations: conteúdos em que o usuário é colaborador aceito
 */
function classifyContents(payload, userId) {
    // Caso o backend já retorne listas separadas
    if (payload && !Array.isArray(payload) && typeof payload === 'object') {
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

        if (Array.isArray(ownedSource) || Array.isArray(collaboratorSource)) {
            return {
                owned: Array.isArray(ownedSource) ? ownedSource : [],
                collaborations: Array.isArray(collaboratorSource)
                    ? collaboratorSource.filter(isAcceptedCollaboration)
                    : []
            };
        }

        // Caso o payload venha encapsulado em `items`, `content` ou `data`
        const wrappedList = payload.items ?? payload.content ?? payload.data;
        if (Array.isArray(wrappedList)) {
            return classifyFlatList(wrappedList, userId);
        }
    }

    if (Array.isArray(payload)) {
        return classifyFlatList(payload, userId);
    }

    return { owned: [], collaborations: [] };
}

function classifyFlatList(items, userId) {
    const owned = [];
    const collaborations = [];

    for (const item of items) {
        if (!item || typeof item !== 'object') continue;

        if (isOwnedByUser(item, userId)) {
            owned.push(item);
        } else if (isAcceptedCollaboration(item)) {
            collaborations.push(item);
        }
    }

    return { owned, collaborations };
}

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
    if (item.detailsUrl) return item.detailsUrl;

    const id = item.id ?? item.contentId;
    if (id !== undefined && id !== null && String(id).trim() !== '') {
        return `${DETAILS_PAGE_BASE_URL}?id=${encodeURIComponent(String(id))}`;
    }

    return null;
}

function createContentCard(item, roleLabel) {
    const clone = elements.itemTemplate.content.cloneNode(true);

    const titleEl = clone.querySelector('[data-content-title]');
    const roleEl = clone.querySelector('[data-content-role]');
    const authorRow = clone.querySelector('[data-content-author-row]');
    const authorEl = clone.querySelector('[data-content-author]');
    const publishedRow = clone.querySelector('[data-content-published-row]');
    const publishedEl = clone.querySelector('[data-content-published-at]');
    const updatedRow = clone.querySelector('[data-content-updated-row]');
    const updatedEl = clone.querySelector('[data-content-updated-at]');
    const detailsLink = clone.querySelector('[data-content-details-link]');

    if (titleEl) {
        titleEl.textContent = item.title || 'Sem título';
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
        publishedEl.setAttribute('datetime', publishedRaw);
        publishedRow.hidden = false;
    }

    const updatedRaw = item.updatedAt ?? item.lastModifiedAt;
    const updatedFormatted = formatDate(updatedRaw);
    if (updatedRow && updatedEl && updatedFormatted) {
        updatedEl.textContent = updatedFormatted;
        updatedEl.setAttribute('datetime', updatedRaw);
        updatedRow.hidden = false;
    }

    const detailsUrl = resolveDetailsUrl(item);
    if (detailsLink && detailsUrl) {
        detailsLink.href = detailsUrl;
        detailsLink.hidden = false;
    }

    return clone;
}

function renderCategory({ items, listEl, emptyEl, countEl, roleLabel }) {
    if (!listEl || !elements.itemTemplate) return;

    listEl.textContent = '';

    if (countEl) {
        countEl.textContent = String(items.length);
        countEl.hidden = false;
    }

    if (items.length === 0) {
        listEl.hidden = true;
        if (emptyEl) emptyEl.hidden = false;
        return;
    }

    if (emptyEl) emptyEl.hidden = true;

    const fragment = document.createDocumentFragment();
    for (const item of items) {
        fragment.appendChild(createContentCard(item, roleLabel));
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
        roleLabel: 'Autor'
    });

    renderCategory({
        items: state.collaborations,
        listEl: elements.collaboratorList,
        emptyEl: elements.collaboratorEmpty,
        countEl: elements.collaboratorCount,
        roleLabel: 'Colaborador'
    });
}

async function fetchMyContents(userId) {
    const response = await fetch(ENDPOINT_MY_CONTENTS, {
        method: 'GET',
        headers: {
            Accept: 'application/json',
            'X-User-Id': String(userId)
        }
    });

    if (!response.ok) {
        let errorMessage = `Não foi possível carregar seus conteúdos (erro ${response.status}).`;

        try {
            const errorBody = await response.json();
            if (errorBody?.message) {
                errorMessage = errorBody.message;
            }
        } catch {
            // Mantém mensagem padrão caso o corpo não seja JSON
        }

        throw new Error(errorMessage);
    }

    if (response.status === 204) {
        return [];
    }

    return response.json();
}

export async function loadMyContents() {
    if (state.isLoading) return;

    hideError();

    const userId = getAuthenticatedUserId();
    if (!userId) {
        state.owned = [];
        state.collaborations = [];
        renderAllCategories();
        showError('Sessão não identificada. Faça login para visualizar seus conteúdos.');
        return;
    }

    setLoading(true);

    try {
        const payload = await fetchMyContents(userId);
        const { owned, collaborations } = classifyContents(payload, userId);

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
                : 'Erro ao carregar seus conteúdos. Tente novamente.';
        showError(message);
    } finally {
        setLoading(false);
    }
}

export function initMyContents() {
    if (!elements.page) return;

    // Permite atualização externa dos dados após criação, edição ou aceite de convite
    window.addEventListener('my-contents:refresh', () => {
        loadMyContents();
    });

    loadMyContents();
}

document.addEventListener('DOMContentLoaded', () => {
    initMyContents();
});