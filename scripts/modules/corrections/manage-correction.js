import { getAuthenticatedUserId } from '../../core/auth.js';

/**
 * INTEGRAÇÃO COM BACKEND PENDENTE DE CONFIRMAÇÃO
 * ---------------------------------------------------------------------------
 * Os endpoints, métodos HTTP, parâmetros e DTOs do módulo de Solicitações de
 * Correção ainda não foram confirmados na documentação da API.
 *
 * Operações pendentes de contrato real no backend:
 * - Listar solicitações de correção recebidas pelo proprietário;
 * - Aceitar uma solicitação (transição para ACEITO);
 * - Adiar uma solicitação (transição para ADIADO);
 * - Recusar uma solicitação (transição para RECUSADO);
 * - Concluir uma solicitação aceita (transição para CONCLUÍDO);
 * - Consultar o histórico de alterações de estado de uma solicitação.
 *
 * Regras preservadas nesta implementação:
 * - Nenhum endpoint, método HTTP, DTO ou operação é simulado.
 * - O usuário autenticado é obtido exclusivamente via `getAuthenticatedUserId()`.
 * - Somente o proprietário do conteúdo pode visualizar/acionar ações de gestão.
 * - As transições de estado seguem RN021 e RN022.
 * - A interface só é atualizada após confirmação de sucesso do backend.
 */

const STATUS_META = {
    PENDENTE: {
        label: 'Pendente',
        cardClass: 'correction-card--pending',
        badgeClass: 'correction-status--pending'
    },
    ADIADO: {
        label: 'Adiado',
        cardClass: 'correction-card--postponed',
        badgeClass: 'correction-status--postponed'
    },
    ACEITO: {
        label: 'Aceito',
        cardClass: 'correction-card--accepted',
        badgeClass: 'correction-status--accepted'
    },
    RECUSADO: {
        label: 'Recusado',
        cardClass: 'correction-card--rejected',
        badgeClass: 'correction-status--rejected'
    },
    'CONCLUÍDO': {
        label: 'Concluído',
        cardClass: 'correction-card--completed',
        badgeClass: 'correction-status--completed'
    }
};

/**
 * Transições permitidas por estado (RN022).
 * Ações só são exibidas se o estado atual permitir e se o usuário autenticado
 * for confirmado como proprietário do conteúdo.
 */
const ALLOWED_ACTIONS_BY_STATUS = {
    PENDENTE: ['accept', 'postpone', 'reject'],
    ADIADO: ['accept', 'reject'],
    ACEITO: ['complete'],
    RECUSADO: [],
    'CONCLUÍDO': []
};

const elements = {
    page: document.querySelector('[data-manage-corrections-page]'),
    filtersContainer: document.querySelector('[data-corrections-filters]'),
    filterButtons: Array.from(document.querySelectorAll('[data-filter-status]')),
    errorBox: document.querySelector('[data-corrections-error]'),
    errorText: document.querySelector('[data-corrections-error-text]'),
    successBox: document.querySelector('[data-corrections-success]'),
    successText: document.querySelector('[data-corrections-success-text]'),
    loadingBox: document.querySelector('[data-corrections-loading]'),
    loadingText: document.querySelector('[data-corrections-loading-text]'),
    emptyBox: document.querySelector('[data-corrections-empty]'),
    emptyText: document.querySelector('[data-corrections-empty-text]'),
    list: document.querySelector('[data-corrections-list]'),
    itemTemplate: document.querySelector('[data-correction-item-template]'),
    historyItemTemplate: document.querySelector('[data-correction-history-item-template]')
};

const state = {
    userId: null,
    activeFilter: 'ALL',
    corrections: [],
    isLoadingList: false,
    inFlightActions: new Set()
};

function getTrustedUserId() {
    if (typeof getAuthenticatedUserId !== 'function') {
        return null;
    }

    const userId = getAuthenticatedUserId();
    if (userId === null || userId === undefined || String(userId).trim() === '') {
        return null;
    }

    return String(userId).trim();
}

function normalizeStatus(rawStatus) {
    if (!rawStatus) return '';
    const upper = String(rawStatus).trim().toUpperCase();
    if (upper === 'CONCLUIDO') return 'CONCLUÍDO';
    return upper;
}

function formatDate(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return String(isoString);

    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short'
    }).format(date);
}

function hideFeedback() {
    if (elements.errorBox && elements.errorText) {
        elements.errorBox.hidden = true;
        elements.errorText.textContent = '';
    }

    if (elements.successBox && elements.successText) {
        elements.successBox.hidden = true;
        elements.successText.textContent = '';
    }
}

function showError(message) {
    hideFeedback();
    if (!elements.errorBox || !elements.errorText) return;
    elements.errorText.textContent = message;
    elements.errorBox.hidden = false;
}

function showSuccess(message) {
    hideFeedback();
    if (!elements.successBox || !elements.successText) return;
    elements.successText.textContent = message;
    elements.successBox.hidden = false;
}

function setLoading(isLoading, message = 'Carregando solicitações de correção...') {
    state.isLoadingList = isLoading;

    if (elements.loadingBox) {
        elements.loadingBox.hidden = !isLoading;
    }

    if (elements.loadingText && isLoading) {
        elements.loadingText.textContent = message;
    }

    for (const button of elements.filterButtons) {
        button.disabled = isLoading;
    }
}

function isContentOwner(correction) {
    if (!state.userId || !correction) return false;
    if (correction.contentOwnerId === undefined || correction.contentOwnerId === null) {
        return false;
    }
    return String(correction.contentOwnerId).trim() === state.userId;
}

/**
 * ===========================================================================
 * INTEGRAÇÕES PENDENTES COM O BACKEND
 * Substituir cada função abaixo usando `httpClient` de `../../core/http.js`
 * assim que os contratos reais da API forem confirmados.
 * ===========================================================================
 */

async function fetchReceivedCorrections(_ownerId) {
    throw new Error(
        'Integração pendente: o endpoint do backend para listar solicitações de correção recebidas ainda não foi confirmado na documentação da API.'
    );
}

async function fetchCorrectionHistory(_correctionId) {
    throw new Error(
        'Integração pendente: o endpoint do backend para consultar o histórico de estados ainda não foi confirmado na documentação da API.'
    );
}

async function executeCorrectionAction(_correctionId, action) {
    const actionLabels = {
        accept: 'aceitar',
        postpone: 'adiar',
        reject: 'recusar',
        complete: 'concluir'
    };

    const label = actionLabels[action] || 'atualizar';
    throw new Error(
        `Integração pendente: o endpoint do backend para ${label} uma solicitação de correção ainda não foi confirmado na documentação da API.`
    );
}

/**
 * ===========================================================================
 * RENDERIZAÇÃO SEGURA VIA DOM
 * ===========================================================================
 */

function applyStatusBadge(badgeEl, statusKey) {
    if (!badgeEl) return;
    const meta = STATUS_META[statusKey];
    badgeEl.textContent = meta ? meta.label : statusKey || 'Desconhecido';
    badgeEl.className = 'correction-status';
    if (meta?.badgeClass) {
        badgeEl.classList.add(meta.badgeClass);
    }
}

function renderHistory(historySection, historyList, historyEntries) {
    if (!historySection || !historyList || !elements.historyItemTemplate) return;

    historyList.textContent = '';

    if (!Array.isArray(historyEntries) || historyEntries.length === 0) {
        historySection.hidden = true;
        return;
    }

    const fragment = document.createDocumentFragment();

    for (const entry of historyEntries) {
        const clone = elements.historyItemTemplate.content.cloneNode(true);
        const statusEl = clone.querySelector('[data-history-status]');
        const actorEl = clone.querySelector('[data-history-actor]');
        const dateEl = clone.querySelector('[data-history-date]');
        const noteEl = clone.querySelector('[data-history-note]');

        const normalizedStatus = normalizeStatus(entry.status);
        applyStatusBadge(statusEl, normalizedStatus);

        if (actorEl) {
            actorEl.textContent = entry.actorName || entry.actorId || '';
        }

        if (dateEl) {
            dateEl.textContent = formatDate(entry.changedAt || entry.createdAt);
            if (entry.changedAt || entry.createdAt) {
                dateEl.setAttribute('datetime', entry.changedAt || entry.createdAt);
            }
        }

        if (noteEl && entry.note) {
            noteEl.textContent = entry.note;
            noteEl.hidden = false;
        }

        fragment.appendChild(clone);
    }

    historyList.appendChild(fragment);
    historySection.hidden = false;
}

function renderCorrectionCard(correction) {
    if (!elements.itemTemplate) return null;

    const clone = elements.itemTemplate.content.cloneNode(true);
    const card = clone.querySelector('[data-correction-card]');
    const authorEl = clone.querySelector('[data-correction-author]');
    const contentEl = clone.querySelector('[data-correction-content]');
    const dateEl = clone.querySelector('[data-correction-date]');
    const statusEl = clone.querySelector('[data-correction-status]');
    const descriptionEl = clone.querySelector('[data-correction-description]');
    const justificationBlock = clone.querySelector('[data-correction-justification-block]');
    const justificationEl = clone.querySelector('[data-correction-justification]');
    const actionsGroup = clone.querySelector('[data-correction-actions]');
    const historySection = clone.querySelector('[data-correction-history]');
    const historyList = clone.querySelector('[data-correction-history-list]');

    const statusKey = normalizeStatus(correction.status);
    const statusMeta = STATUS_META[statusKey];

    if (card) {
        card.dataset.correctionId = String(correction.id ?? '');
        if (statusMeta?.cardClass) {
            card.classList.add(statusMeta.cardClass);
        }
    }

    if (authorEl) {
        authorEl.textContent = correction.requesterName || correction.requesterId || 'Solicitante não informado';
    }

    if (contentEl) {
        contentEl.textContent = correction.contentTitle || correction.contentId || 'Conteúdo não informado';
    }

    if (dateEl) {
        dateEl.textContent = formatDate(correction.createdAt);
        if (correction.createdAt) {
            dateEl.setAttribute('datetime', correction.createdAt);
        }
    }

    applyStatusBadge(statusEl, statusKey);

    if (descriptionEl) {
        descriptionEl.textContent = correction.problemDescription || '';
    }

    if (justificationBlock && justificationEl) {
        if (correction.justification) {
            justificationEl.textContent = correction.justification;
            justificationBlock.hidden = false;
        } else {
            justificationBlock.hidden = true;
        }
    }

    const canManage = isContentOwner(correction);
    const allowedActions = canManage ? (ALLOWED_ACTIONS_BY_STATUS[statusKey] || []) : [];
    const isInFlight = state.inFlightActions.has(String(correction.id));

    if (actionsGroup && allowedActions.length > 0) {
        const actionButtons = actionsGroup.querySelectorAll('[data-action]');
        for (const button of actionButtons) {
            const actionName = button.dataset.action;
            const isAllowed = allowedActions.includes(actionName);
            button.hidden = !isAllowed;
            button.disabled = isInFlight;
            if (isAllowed) {
                button.addEventListener('click', () => {
                    handleActionClick(correction, actionName);
                });
            }
        }
        actionsGroup.hidden = false;
    }

    if (Array.isArray(correction.history)) {
        renderHistory(historySection, historyList, correction.history);
    }

    return clone;
}

function getFilteredCorrections() {
    if (state.activeFilter === 'ALL') {
        return state.corrections;
    }

    return state.corrections.filter(
        (item) => normalizeStatus(item.status) === state.activeFilter
    );
}

function renderList() {
    if (!elements.list) return;

    elements.list.textContent = '';

    const filtered = getFilteredCorrections();

    if (filtered.length === 0) {
        if (elements.emptyBox) {
            elements.emptyBox.hidden = false;
        }
        return;
    }

    if (elements.emptyBox) {
        elements.emptyBox.hidden = true;
    }

    const fragment = document.createDocumentFragment();
    for (const correction of filtered) {
        const cardNode = renderCorrectionCard(correction);
        if (cardNode) {
            fragment.appendChild(cardNode);
        }
    }

    elements.list.appendChild(fragment);
}

/**
 * ===========================================================================
 * AÇÕES E CARREGAMENTO
 * ===========================================================================
 */

async function handleActionClick(correction, action) {
    const correctionId = String(correction.id ?? '');
    if (!correctionId || state.inFlightActions.has(correctionId)) {
        return;
    }

    if (!isContentOwner(correction)) {
        showError('Somente o proprietário do conteúdo pode gerenciar esta solicitação.');
        return;
    }

    const currentStatus = normalizeStatus(correction.status);
    const allowed = ALLOWED_ACTIONS_BY_STATUS[currentStatus] || [];
    if (!allowed.includes(action)) {
        showError('Esta transição de estado não é permitida para a solicitação atual.');
        return;
    }

    if (action === 'complete') {
        const confirmed = window.confirm(
            'Confirme que a correção já foi efetivamente realizada no conteúdo antes de concluir esta solicitação.'
        );
        if (!confirmed) {
            return;
        }
    }

    hideFeedback();
    state.inFlightActions.add(correctionId);
    renderList();

    try {
        const updatedCorrection = await executeCorrectionAction(correctionId, action);

        // Atualiza a interface somente após confirmação de sucesso do backend
        const index = state.corrections.findIndex((item) => String(item.id) === correctionId);
        if (index !== -1 && updatedCorrection) {
            state.corrections[index] = updatedCorrection;
        }

        // Caso o histórico venha de endpoint separado no contrato futuro,
        // ele deverá ser recarregado via `fetchCorrectionHistory(correctionId)`
        // preservando os registros anteriores retornados pelo backend.
        showSuccess('Estado da solicitação atualizado com sucesso.');
    } catch (error) {
        const message =
            error instanceof Error && error.message
                ? error.message
                : 'Não foi possível atualizar o estado da solicitação de correção.';
        showError(message);
    } finally {
        state.inFlightActions.delete(correctionId);
        renderList();
    }
}

async function loadCorrections() {
    if (state.isLoadingList) return;

    hideFeedback();
    if (elements.emptyBox) {
        elements.emptyBox.hidden = true;
    }

    if (!state.userId) {
        showError(
            'Não foi possível identificar o usuário autenticado. Faça login novamente para gerenciar suas solicitações de correção.'
        );
        return;
    }

    setLoading(true, 'Carregando solicitações de correção...');

    try {
        const data = await fetchReceivedCorrections(state.userId);
        state.corrections = Array.isArray(data) ? data : [];
        renderList();
    } catch (error) {
        state.corrections = [];
        if (elements.list) {
            elements.list.textContent = '';
        }
        const message =
            error instanceof Error && error.message
                ? error.message
                : 'Não foi possível carregar as solicitações de correção.';
        showError(message);
    } finally {
        setLoading(false);
    }
}

function bindFilterListeners() {
    for (const button of elements.filterButtons) {
        button.addEventListener('click', () => {
            const nextFilter = button.dataset.filterStatus || 'ALL';
            if (nextFilter === state.activeFilter) return;

            state.activeFilter = nextFilter;

            for (const btn of elements.filterButtons) {
                const isActive = btn.dataset.filterStatus === nextFilter;
                btn.classList.toggle('is-active', isActive);
                btn.setAttribute('aria-pressed', String(isActive));
            }

            renderList();
        });
    }
}

export function initManageCorrectionsPage() {
    if (!elements.page) return;

    state.userId = getTrustedUserId();
    bindFilterListeners();
    loadCorrections();
}

document.addEventListener('DOMContentLoaded', () => {
    initManageCorrectionsPage();
});