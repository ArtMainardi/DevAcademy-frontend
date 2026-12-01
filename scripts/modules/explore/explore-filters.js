/**
 * INTEGRAÇÃO COM BACKEND PENDENTE DE CONFIRMAÇÃO
 * ---------------------------------------------------------------------------
 * Os endpoints reais de exploração/pesquisa e os parâmetros aceitos pelo
 * backend ainda não foram confirmados na documentação da API.
 *
 * Critérios verificados como pendentes de confirmação/implementação no backend:
 * - Filtro por hashtag (`hashtags`);
 * - Filtro por usuário (`user`);
 * - Ordenação por quantidade de curtidas (`likes`);
 * - Ordenação por credibilidade do autor (`authorCredibility`);
 * - Ordenação por data de publicação (`publishedAt`);
 * - Ordenação por data de atualização (`updatedAt`);
 * - Paginação (`pagination`).
 *
 * Regras preservadas nesta implementação:
 * - Nenhum endpoint, nome de parâmetro ou DTO foi inventado.
 * - Nenhuma ordenação ou filtragem que dependa do conjunto completo do servidor
 *   é simulada no frontend.
 * - Critérios não suportados pelo backend são desabilitados na interface e
 *   sinalizados como pendentes.
 * - Os filtros ativos são preservados durante a navegação entre páginas.
 *
 * Assim que o contrato real da API for confirmado:
 * 1. Importe `httpClient` de `../../core/http.js`.
 * 2. Atualize `BACKEND_CAPABILITIES` habilitando apenas o que o backend suportar.
 * 3. Mapeie os nomes reais dos query params em `buildExploreQueryParams`.
 * 4. Conecte o endpoint real em `fetchExploreContents`.
 */

export const BACKEND_CAPABILITIES = {
    endpointAvailable: false,
    filters: {
        hashtags: false,
        user: false
    },
    sort: {
        publishedAt: false,
        updatedAt: false,
        likes: false,
        authorCredibility: false
    },
    pagination: false
};

const CAPABILITY_LABELS = {
    hashtags: 'filtro por hashtag',
    user: 'filtro por usuário',
    publishedAt: 'ordenação por data de publicação',
    updatedAt: 'ordenação por data de atualização',
    likes: 'ordenação por curtidas',
    authorCredibility: 'ordenação por credibilidade do autor'
};

const SORT_LABELS = {
    publishedAt: 'Data de publicação',
    updatedAt: 'Data de atualização',
    likes: 'Quantidade de curtidas',
    authorCredibility: 'Credibilidade do autor'
};

const elements = {
    page: document.querySelector('[data-explore-page]'),
    capabilitiesNotice: document.querySelector('[data-explore-capabilities-notice]'),
    capabilitiesText: document.querySelector('[data-explore-capabilities-text]'),
    form: document.querySelector('[data-explore-filters-form]'),
    hashtagsInput: document.querySelector('[data-filter-hashtags]'),
    userInput: document.querySelector('[data-filter-user]'),
    sortSelect: document.querySelector('[data-filter-sort]'),
    sortDirectionBtn: document.querySelector('[data-filter-sort-direction]'),
    applyBtn: document.querySelector('[data-explore-apply]'),
    clearBtn: document.querySelector('[data-explore-clear]'),
    activeFiltersContainer: document.querySelector('[data-active-filters]'),
    activeFiltersList: document.querySelector('[data-active-filters-list]'),
    activeFilterChipTemplate: document.querySelector('[data-active-filter-chip-template]'),
    errorBox: document.querySelector('[data-explore-error]'),
    errorText: document.querySelector('[data-explore-error-text]'),
    loadingBox: document.querySelector('[data-explore-loading]'),
    emptyBox: document.querySelector('[data-explore-empty]'),
    resultsList: document.querySelector('[data-explore-results-list]'),
    resultTemplate: document.querySelector('[data-explore-result-template]'),
    paginationNav: document.querySelector('[data-explore-pagination]'),
    paginationInfo: document.querySelector('[data-pagination-info]'),
    paginationPrev: document.querySelector('[data-pagination-prev]'),
    paginationNext: document.querySelector('[data-pagination-next]')
};

const DEFAULT_STATE = {
    hashtags: [],
    user: '',
    sortBy: 'publishedAt',
    sortDirection: 'desc',
    page: 1,
    totalPages: 1,
    totalItems: 0,
    isLoading: false
};

const state = { ...DEFAULT_STATE };

function parseHashtags(rawValue) {
    if (!rawValue) return [];
    const unique = new Set();

    for (const token of String(rawValue).split(',')) {
        const cleaned = token.trim().replace(/^#+/, '').toLowerCase();
        if (cleaned) {
            unique.add(cleaned);
        }
    }

    return Array.from(unique);
}

function getPendingCapabilities() {
    const pending = [];

    for (const [key, supported] of Object.entries(BACKEND_CAPABILITIES.filters)) {
        if (!supported && CAPABILITY_LABELS[key]) {
            pending.push(CAPABILITY_LABELS[key]);
        }
    }

    for (const [key, supported] of Object.entries(BACKEND_CAPABILITIES.sort)) {
        if (!supported && CAPABILITY_LABELS[key]) {
            pending.push(CAPABILITY_LABELS[key]);
        }
    }

    return pending;
}

function hasAnySupportedSort() {
    return Object.values(BACKEND_CAPABILITIES.sort).some(Boolean);
}

function hasAnySupportedControl() {
    const hasFilter = Object.values(BACKEND_CAPABILITIES.filters).some(Boolean);
    return BACKEND_CAPABILITIES.endpointAvailable && (hasFilter || hasAnySupportedSort());
}

/**
 * Desabilita na interface qualquer filtro ou opção de ordenação que ainda não
 * possua suporte confirmado no backend, evitando apresentar controles falsos.
 */
function applyCapabilitiesToUI() {
    if (elements.hashtagsInput) {
        elements.hashtagsInput.disabled = !BACKEND_CAPABILITIES.filters.hashtags;
    }

    if (elements.userInput) {
        elements.userInput.disabled = !BACKEND_CAPABILITIES.filters.user;
    }

    const anySortSupported = hasAnySupportedSort();

    if (elements.sortSelect) {
        for (const option of elements.sortSelect.options) {
            const sortKey = option.dataset.sortOption || option.value;
            const isSupported = Boolean(BACKEND_CAPABILITIES.sort[sortKey]);
            option.disabled = !isSupported;
        }
        elements.sortSelect.disabled = !anySortSupported;
    }

    if (elements.sortDirectionBtn) {
        elements.sortDirectionBtn.disabled = !anySortSupported;
    }

    const controlsEnabled = hasAnySupportedControl();
    if (elements.applyBtn) {
        elements.applyBtn.disabled = !controlsEnabled;
    }
    if (elements.clearBtn) {
        elements.clearBtn.disabled = !controlsEnabled;
    }

    if (elements.paginationNav && !BACKEND_CAPABILITIES.pagination) {
        elements.paginationNav.hidden = true;
    }

    const pending = getPendingCapabilities();
    if (elements.capabilitiesNotice && elements.capabilitiesText) {
        if (pending.length > 0) {
            elements.capabilitiesText.textContent =
                `Critérios pendentes de suporte no backend: ${pending.join(', ')}.`;
            elements.capabilitiesNotice.hidden = false;
        } else {
            elements.capabilitiesNotice.hidden = true;
            elements.capabilitiesText.textContent = '';
        }
    }
}

function hideError() {
    if (elements.errorBox && elements.errorText) {
        elements.errorBox.hidden = true;
        elements.errorText.textContent = '';
    }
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

    if (elements.applyBtn && hasAnySupportedControl()) {
        elements.applyBtn.disabled = isLoading;
    }

    if (elements.clearBtn && hasAnySupportedControl()) {
        elements.clearBtn.disabled = isLoading;
    }

    if (elements.paginationPrev) {
        elements.paginationPrev.disabled = isLoading || state.page <= 1;
    }

    if (elements.paginationNext) {
        elements.paginationNext.disabled = isLoading || state.page >= state.totalPages;
    }
}

function updateSortDirectionButton() {
    if (!elements.sortDirectionBtn) return;
    const isDesc = state.sortDirection === 'desc';
    elements.sortDirectionBtn.dataset.sortDirection = state.sortDirection;
    elements.sortDirectionBtn.setAttribute('aria-pressed', String(isDesc));
    elements.sortDirectionBtn.textContent = isDesc ? 'Decrescente' : 'Crescente';
}

function renderActiveFilters() {
    if (
        !elements.activeFiltersContainer ||
        !elements.activeFiltersList ||
        !elements.activeFilterChipTemplate
    ) {
        return;
    }

    elements.activeFiltersList.textContent = '';
    const chips = [];

    if (BACKEND_CAPABILITIES.filters.hashtags) {
        for (const tag of state.hashtags) {
            chips.push({
                label: `#${tag}`,
                onRemove: () => {
                    state.hashtags = state.hashtags.filter((item) => item !== tag);
                    if (elements.hashtagsInput) {
                        elements.hashtagsInput.value = state.hashtags.join(', ');
                    }
                    state.page = 1;
                    loadExploreResults();
                }
            });
        }
    }

    if (BACKEND_CAPABILITIES.filters.user && state.user) {
        chips.push({
            label: `Usuário: ${state.user}`,
            onRemove: () => {
                state.user = '';
                if (elements.userInput) {
                    elements.userInput.value = '';
                }
                state.page = 1;
                loadExploreResults();
            }
        });
    }

    if (BACKEND_CAPABILITIES.sort[state.sortBy]) {
        const directionLabel = state.sortDirection === 'desc' ? 'decrescente' : 'crescente';
        chips.push({
            label: `Ordenação: ${SORT_LABELS[state.sortBy] || state.sortBy} (${directionLabel})`,
            onRemove: null
        });
    }

    if (chips.length === 0) {
        elements.activeFiltersContainer.hidden = true;
        return;
    }

    const fragment = document.createDocumentFragment();
    for (const chip of chips) {
        const clone = elements.activeFilterChipTemplate.content.cloneNode(true);
        const textEl = clone.querySelector('[data-active-filter-text]');
        const removeBtn = clone.querySelector('[data-active-filter-remove]');

        if (textEl) {
            textEl.textContent = chip.label;
        }

        if (removeBtn) {
            if (typeof chip.onRemove === 'function') {
                removeBtn.addEventListener('click', chip.onRemove);
            } else {
                removeBtn.hidden = true;
            }
        }

        fragment.appendChild(clone);
    }

    elements.activeFiltersList.appendChild(fragment);
    elements.activeFiltersContainer.hidden = false;
}

function renderPagination() {
    if (!elements.paginationNav) return;

    if (!BACKEND_CAPABILITIES.pagination || state.totalPages <= 1) {
        elements.paginationNav.hidden = true;
        return;
    }

    if (elements.paginationInfo) {
        elements.paginationInfo.textContent =
            `Página ${state.page} de ${state.totalPages}`;
    }

    if (elements.paginationPrev) {
        elements.paginationPrev.disabled = state.isLoading || state.page <= 1;
    }

    if (elements.paginationNext) {
        elements.paginationNext.disabled = state.isLoading || state.page >= state.totalPages;
    }

    elements.paginationNav.hidden = false;
}

function renderResults(items) {
    if (!elements.resultsList || !elements.resultTemplate) return;

    elements.resultsList.textContent = '';

    if (!Array.isArray(items) || items.length === 0) {
        elements.resultsList.hidden = true;
        if (elements.emptyBox) {
            elements.emptyBox.hidden = false;
        }
        return;
    }

    if (elements.emptyBox) {
        elements.emptyBox.hidden = true;
    }

    const fragment = document.createDocumentFragment();

    for (const item of items) {
        const clone = elements.resultTemplate.content.cloneNode(true);
        const titleEl = clone.querySelector('[data-result-title]');
        const authorEl = clone.querySelector('[data-result-author]');
        const dateEl = clone.querySelector('[data-result-date]');
        const summaryEl = clone.querySelector('[data-result-summary]');
        const hashtagsEl = clone.querySelector('[data-result-hashtags]');
        const likesEl = clone.querySelector('[data-result-likes]');
        const credibilityEl = clone.querySelector('[data-result-credibility]');

        if (titleEl) titleEl.textContent = item.title || 'Sem título';
        if (authorEl) authorEl.textContent = item.authorName || '';
        if (dateEl && item.publishedAt) {
            dateEl.textContent = new Intl.DateTimeFormat('pt-BR', {
                dateStyle: 'short'
            }).format(new Date(item.publishedAt));
            dateEl.setAttribute('datetime', item.publishedAt);
        }
        if (summaryEl) summaryEl.textContent = item.summary || '';

        if (hashtagsEl && Array.isArray(item.hashtags) && item.hashtags.length > 0) {
            for (const tag of item.hashtags) {
                const li = document.createElement('li');
                li.textContent = `#${String(tag).replace(/^#+/, '')}`;
                hashtagsEl.appendChild(li);
            }
            hashtagsEl.hidden = false;
        }

        if (likesEl && typeof item.likesCount === 'number') {
            likesEl.textContent = `${item.likesCount} curtidas`;
            likesEl.hidden = false;
        }

        if (credibilityEl && item.authorCredibility !== undefined && item.authorCredibility !== null) {
            credibilityEl.textContent = `Credibilidade: ${item.authorCredibility}`;
            credibilityEl.hidden = false;
        }

        fragment.appendChild(clone);
    }

    elements.resultsList.appendChild(fragment);
    elements.resultsList.hidden = false;
}

/**
 * Monta os parâmetros de consulta incluindo apenas critérios suportados pelo
 * backend e preservando os filtros ativos durante a paginação.
 */
export function buildExploreQueryParams(currentState = state) {
    const params = new URLSearchParams();

    if (BACKEND_CAPABILITIES.filters.hashtags && currentState.hashtags.length > 0) {
        for (const tag of currentState.hashtags) {
            params.append('hashtags', tag);
        }
    }

    if (BACKEND_CAPABILITIES.filters.user && currentState.user) {
        params.set('user', currentState.user);
    }

    if (BACKEND_CAPABILITIES.sort[currentState.sortBy]) {
        params.set('sortBy', currentState.sortBy);
        params.set('sortDirection', currentState.sortDirection);
    }

    if (BACKEND_CAPABILITIES.pagination && currentState.page > 1) {
        params.set('page', String(currentState.page));
    }

    return params;
}

/**
 * Integração pendente com o backend.
 * Substituir pela chamada real usando `httpClient` de `../../core/http.js`
 * assim que o endpoint e os parâmetros de exploração/pesquisa forem confirmados.
 */
async function fetchExploreContents(_queryParams) {
    throw new Error(
        'Integração pendente: o endpoint do backend para exploração e pesquisa com filtros e ordenação ainda não foi confirmado na documentação da API.'
    );
}

async function loadExploreResults() {
    if (state.isLoading) return;

    hideError();
    renderActiveFilters();

    if (!BACKEND_CAPABILITIES.endpointAvailable) {
        if (elements.resultsList) {
            elements.resultsList.textContent = '';
            elements.resultsList.hidden = true;
        }
        if (elements.emptyBox) {
            elements.emptyBox.hidden = true;
        }
        renderPagination();
        showError(
            'Integração pendente: o endpoint do backend para exploração com filtros e ordenação ainda não foi confirmado na documentação da API.'
        );
        return;
    }

    setLoading(true);

    try {
        const queryParams = buildExploreQueryParams(state);
        const response = await fetchExploreContents(queryParams);

        const items = Array.isArray(response?.items) ? response.items : [];
        state.totalPages = Number(response?.totalPages) || 1;
        state.totalItems = Number(response?.totalItems) || items.length;

        renderResults(items);
        renderPagination();
    } catch (error) {
        if (elements.resultsList) {
            elements.resultsList.textContent = '';
            elements.resultsList.hidden = true;
        }
        const message =
            error instanceof Error && error.message
                ? error.message
                : 'Não foi possível carregar os conteúdos da exploração.';
        showError(message);
    } finally {
        setLoading(false);
    }
}

function syncStateFromForm() {
    state.hashtags = BACKEND_CAPABILITIES.filters.hashtags
        ? parseHashtags(elements.hashtagsInput?.value)
        : [];
    state.user = BACKEND_CAPABILITIES.filters.user
        ? (elements.userInput?.value || '').trim()
        : '';

    const selectedSort = elements.sortSelect?.value || DEFAULT_STATE.sortBy;
    state.sortBy = BACKEND_CAPABILITIES.sort[selectedSort]
        ? selectedSort
        : DEFAULT_STATE.sortBy;
}

function handleApplyFilters(event) {
    event.preventDefault();
    if (!hasAnySupportedControl() || state.isLoading) return;

    syncStateFromForm();
    state.page = 1;
    loadExploreResults();
}

function handleClearFilters() {
    if (!hasAnySupportedControl() || state.isLoading) return;

    state.hashtags = [];
    state.user = '';
    state.sortBy = DEFAULT_STATE.sortBy;
    state.sortDirection = DEFAULT_STATE.sortDirection;
    state.page = 1;

    if (elements.hashtagsInput) elements.hashtagsInput.value = '';
    if (elements.userInput) elements.userInput.value = '';
    if (elements.sortSelect) elements.sortSelect.value = DEFAULT_STATE.sortBy;
    updateSortDirectionButton();

    loadExploreResults();
}

function handleToggleSortDirection() {
    if (!hasAnySupportedSort() || state.isLoading) return;
    state.sortDirection = state.sortDirection === 'desc' ? 'asc' : 'desc';
    updateSortDirectionButton();
}

function handlePageChange(nextPage) {
    if (!BACKEND_CAPABILITIES.pagination || state.isLoading) return;
    if (nextPage < 1 || nextPage > state.totalPages || nextPage === state.page) return;

    // Preserva todos os filtros e ordenação ativos ao mudar de página
    state.page = nextPage;
    loadExploreResults();
}

function bindEvents() {
    if (elements.form) {
        elements.form.addEventListener('submit', handleApplyFilters);
    }

    if (elements.clearBtn) {
        elements.clearBtn.addEventListener('click', handleClearFilters);
    }

    if (elements.sortDirectionBtn) {
        elements.sortDirectionBtn.addEventListener('click', handleToggleSortDirection);
    }

    if (elements.paginationPrev) {
        elements.paginationPrev.addEventListener('click', () => {
            handlePageChange(state.page - 1);
        });
    }

    if (elements.paginationNext) {
        elements.paginationNext.addEventListener('click', () => {
            handlePageChange(state.page + 1);
        });
    }
}

export function initExploreFilters() {
    if (!elements.page) return;

    applyCapabilitiesToUI();
    updateSortDirectionButton();
    bindEvents();
    loadExploreResults();
}

document.addEventListener('DOMContentLoaded', () => {
    initExploreFilters();
});