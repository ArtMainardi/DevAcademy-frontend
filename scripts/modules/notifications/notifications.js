import { httpClient } from '../../core/http.js';
import { getAuthenticatedUserId, ensureCurrentUserId } from '../../core/auth.js';

/**
 * Dependência de autenticação:
 * Este módulo obtém o identificador do usuário exclusivamente de `getAuthenticatedUserId()`
 * em `scripts/core/auth.js` (fonte confiável da sessão). Não decodifica JWT nem utiliza ID fixo.
 */

const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_SORT = 'createdAt,desc';

/**
 * Mapa explícito de tipos de notificação conhecidos para rótulo e modificador visual.
 * Valores desconhecidos recebem estilo neutro padrão.
 */
const KNOWN_NOTIFICATION_TYPES = Object.freeze({
    INFO: { label: 'Informação', modifier: 'notification-type--info' },
    SUCCESS: { label: 'Sucesso', modifier: 'notification-type--success' },
    WARNING: { label: 'Aviso', modifier: 'notification-type--warning' },
    ERROR: { label: 'Alerta', modifier: 'notification-type--danger' },
    ALERT: { label: 'Alerta', modifier: 'notification-type--danger' },
    COMMENT: { label: 'Comentário', modifier: 'notification-type--info' },
    LIKE: { label: 'Curtida', modifier: 'notification-type--info' },
    FOLLOW: { label: 'Seguidor', modifier: 'notification-type--info' },
    MENTION: { label: 'Menção', modifier: 'notification-type--info' },
    SYSTEM: { label: 'Sistema', modifier: 'notification-type--info' },
    CORRECTION_REQUEST: { label: 'Solicitação de correção', modifier: 'notification-type--warning' },
    CORRECTION_UPDATE: { label: 'Atualização de correção', modifier: 'notification-type--info' },
    REPUTATION_UPDATE: { label: 'Reputação', modifier: 'notification-type--success' },
    PUBLICATION_BLOCK: { label: 'Conteúdo bloqueado', modifier: 'notification-type--danger' },
    PUBLICATION_UNBLOCK: { label: 'Conteúdo desbloqueado', modifier: 'notification-type--success' },
    COLLABORATION_INVITE: { label: 'Convite', modifier: 'notification-type--info' },
    INVITE_RESPONSE: { label: 'Resposta a convite', modifier: 'notification-type--info' }
});

/**
 * Mapa explícito de tipos de referência permitidos para páginas realmente existentes.
 * Adicione novas entradas somente quando a página de destino existir no projeto.
 */
const EXISTING_REFERENCE_ROUTES = Object.freeze({
    PUBLICATION: (referenceId) => `../contents/detail/index.html?id=${encodeURIComponent(referenceId)}`,
    CORRECTION_REQUEST: () => '../corrections/manage/index.html',
    COLLABORATION_INVITE: () => '../collaboration/invitations/received/index.html',
    HASHTAG: (referenceId) => {
        const params = new URLSearchParams({ id: referenceId });
        return `../hashtags/index.html?${params.toString()}`;
    }
});

const elements = {
    page: document.querySelector('[data-notifications-page]'),
    unreadIndicator: document.querySelector('[data-unread-indicator]'),
    unreadCountText: document.querySelector('[data-unread-count-text]'),
    filtersContainer: document.querySelector('[data-notifications-filters]'),
    filterButtons: Array.from(document.querySelectorAll('[data-filter]')),
    unreadFilterCount: document.querySelector('[data-unread-filter-count]'),
    messageBox: document.querySelector('[data-notifications-error]'),
    messageText: document.querySelector('[data-notifications-error-text]'),
    loading: document.querySelector('[data-notifications-loading]'),
    empty: document.querySelector('[data-notifications-empty]'),
    emptyTitle: document.querySelector('[data-notifications-empty-title]'),
    emptyText: document.querySelector('[data-notifications-empty-text]'),
    list: document.querySelector('[data-notifications-list]'),
    pagination: document.querySelector('[data-notifications-pagination]'),
    paginationInfo: document.querySelector('[data-pagination-info]'),
    prevButton: document.querySelector('[data-pagination-prev]'),
    nextButton: document.querySelector('[data-pagination-next]'),
    itemTemplate: document.querySelector('[data-notification-item-template]')
};

const state = {
    userId: null,
    filter: 'all', // 'all' | 'unread'
    page: 0,
    size: DEFAULT_PAGE_SIZE,
    sort: DEFAULT_SORT,
    totalPages: 0,
    totalElements: 0,
    first: true,
    last: true,
    items: [],
    hasLoadedOnce: false,
    unreadCount: 0,
    isLoadingList: false,
    isLoadingCount: false,
    pendingIds: new Set()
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

function resolveReferenceUrl(referenceType, referenceId) {
    if (!referenceType || referenceId === null || referenceId === undefined) {
        return null;
    }

    const normalizedType = String(referenceType).trim().toUpperCase();
    const normalizedId = String(referenceId).trim();

    if (!normalizedType || !normalizedId) {
        return null;
    }

    const routeBuilder = EXISTING_REFERENCE_ROUTES[normalizedType];
    if (typeof routeBuilder !== 'function') {
        return null;
    }

    return routeBuilder(normalizedId);
}

function isNotificationRead(notification) {
    if (typeof notification?.read === 'boolean') {
        return notification.read;
    }
    if (typeof notification?.isRead === 'boolean') {
        return notification.isRead;
    }
    return Boolean(notification?.readAt);
}

function formatDate(isoDate) {
    if (!isoDate) return '';
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) {
        return String(isoDate);
    }

    return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short'
    }).format(date);
}

function hideMessage() {
    if (!elements.messageBox || !elements.messageText) return;
    elements.messageBox.hidden = true;
    elements.messageText.textContent = '';
    elements.messageBox.classList.remove('alert-success', 'alert-warning', 'alert-error');
}

function showMessage(message, type = 'error') {
    if (!elements.messageBox || !elements.messageText) return;

    elements.messageBox.classList.remove('alert-success', 'alert-warning', 'alert-error');

    if (type === 'success') {
        elements.messageBox.classList.add('alert-success');
        elements.messageBox.setAttribute('role', 'status');
        elements.messageBox.setAttribute('aria-live', 'polite');
    } else if (type === 'warning') {
        elements.messageBox.classList.add('alert-warning');
        elements.messageBox.setAttribute('role', 'alert');
        elements.messageBox.setAttribute('aria-live', 'assertive');
    } else {
        elements.messageBox.classList.add('alert-error');
        elements.messageBox.setAttribute('role', 'alert');
        elements.messageBox.setAttribute('aria-live', 'assertive');
    }

    elements.messageText.textContent = message;
    elements.messageBox.hidden = false;
}

function extractErrorMessage(error, fallback) {
    if (error instanceof Error && error.message) {
        return error.message;
    }
    return fallback;
}

function updateUnreadCountUI(count) {
    const safeCount = Number.isFinite(Number(count)) && Number(count) >= 0 ? Number(count) : 0;
    state.unreadCount = safeCount;

    if (elements.unreadIndicator && elements.unreadCountText) {
        const label = safeCount === 1 ? '1 não lida' : `${safeCount} não lidas`;
        elements.unreadCountText.textContent = label;
        elements.unreadIndicator.classList.toggle(
            'notifications-unread-indicator--zero',
            safeCount === 0
        );
        elements.unreadIndicator.hidden = false;
    }

    if (elements.unreadFilterCount) {
        elements.unreadFilterCount.textContent = String(safeCount);
        elements.unreadFilterCount.hidden = safeCount === 0;
    }
}

function updateFilterButtonsUI() {
    for (const button of elements.filterButtons) {
        const isActive = button.dataset.filter === state.filter;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
        button.disabled = state.isLoadingList;
    }
}

function updatePaginationUI() {
    if (!elements.pagination) return;

    const shouldShow = state.items.length > 0 && state.totalPages > 0;
    elements.pagination.hidden = !shouldShow;

    if (!shouldShow) return;

    if (elements.paginationInfo) {
        const currentPageDisplay = state.page + 1;
        const totalItemsLabel =
            state.totalElements === 1 ? '1 notificação' : `${state.totalElements} notificações`;
        elements.paginationInfo.textContent =
            `Página ${currentPageDisplay} de ${state.totalPages} (${totalItemsLabel})`;
    }

    if (elements.prevButton) {
        elements.prevButton.disabled = state.isLoadingList || state.first || state.page <= 0;
    }

    if (elements.nextButton) {
        elements.nextButton.disabled =
            state.isLoadingList || state.last || state.page + 1 >= state.totalPages;
    }
}

function setLoadingUI(loading) {
    state.isLoadingList = loading;
    updateFilterButtonsUI();
    updatePaginationUI();

    if (elements.loading) {
        elements.loading.hidden = !loading;
    }

    if (loading && !state.hasLoadedOnce) {
        if (elements.empty) elements.empty.hidden = true;
        if (elements.list) elements.list.hidden = true;
        if (elements.pagination) elements.pagination.hidden = true;
    }
}

function showEmptyState() {
    if (elements.list) elements.list.hidden = true;
    if (elements.pagination) elements.pagination.hidden = true;

    if (elements.emptyTitle && elements.emptyText) {
        if (state.filter === 'unread') {
            elements.emptyTitle.textContent = 'Nenhuma notificação não lida';
            elements.emptyText.textContent = 'Todas as suas notificações já foram lidas.';
        } else {
            elements.emptyTitle.textContent = 'Nenhuma notificação encontrada';
            elements.emptyText.textContent = 'Você ainda não possui notificações registradas.';
        }
    }

    if (elements.empty) {
        elements.empty.hidden = false;
    }
}

function buildNotificationElement(notification) {
    if (!elements.itemTemplate) {
        return null;
    }

    const fragment = elements.itemTemplate.content.cloneNode(true);
    const listItem = fragment.querySelector('[data-notification-item]');
    const card = fragment.querySelector('[data-notification-card]');
    const statusBadge = fragment.querySelector('[data-notification-status]');
    const typeBadge = fragment.querySelector('[data-notification-type]');
    const dateEl = fragment.querySelector('[data-notification-date]');
    const titleEl = fragment.querySelector('[data-notification-title]');
    const messageEl = fragment.querySelector('[data-notification-message]');
    const openRefBtn = fragment.querySelector('[data-notification-open-reference]');
    const toggleReadBtn = fragment.querySelector('[data-notification-toggle-read]');

    const notificationId =
        notification?.id !== null && notification?.id !== undefined ? String(notification.id) : '';
    const read = isNotificationRead(notification);
    const isPending = state.pendingIds.has(notificationId);

    if (listItem && notificationId) {
        listItem.dataset.notificationId = notificationId;
    }

    if (card) {
        card.classList.toggle('notification-card--read', read);
        card.classList.toggle('notification-card--unread', !read);
    }

    if (statusBadge) {
        statusBadge.textContent = read ? 'Lida' : 'Não lida';
        statusBadge.classList.toggle('notification-status--read', read);
        statusBadge.classList.toggle('notification-status--unread', !read);
    }

    if (typeBadge) {
        const rawType = typeof notification?.type === 'string' ? notification.type.trim() : '';
        if (rawType) {
            const knownType = KNOWN_NOTIFICATION_TYPES[rawType.toUpperCase()];
            if (knownType) {
                typeBadge.textContent = knownType.label;
                typeBadge.classList.add(knownType.modifier);
            } else {
                typeBadge.textContent = rawType;
            }
            typeBadge.hidden = false;
        } else {
            typeBadge.hidden = true;
        }
    }

    if (dateEl) {
        const formatted = formatDate(notification?.createdAt);
        dateEl.textContent = formatted;
        if (notification?.createdAt) {
            dateEl.setAttribute('datetime', String(notification.createdAt));
        }
    }

    if (titleEl) {
        titleEl.textContent =
            typeof notification?.title === 'string' && notification.title.trim()
                ? notification.title
                : 'Notificação';
    }

    if (messageEl) {
        messageEl.textContent = typeof notification?.message === 'string' ? notification.message : '';
    }

    if (openRefBtn) {
        const targetUrl = resolveReferenceUrl(
            notification?.referenceType,
            notification?.referenceId
        );

        if (targetUrl) {
            openRefBtn.dataset.referenceType = String(notification.referenceType);
            openRefBtn.dataset.referenceId = String(notification.referenceId);
            openRefBtn.hidden = false;
            openRefBtn.addEventListener('click', () => {
                window.location.assign(targetUrl);
            });
        } else {
            openRefBtn.hidden = true;
        }
    }

    if (toggleReadBtn) {
        toggleReadBtn.textContent = read ? 'Marcar como não lida' : 'Marcar como lida';
        toggleReadBtn.disabled = !notificationId || isPending;
        toggleReadBtn.setAttribute(
            'aria-label',
            read
                ? `Marcar notificação como não lida`
                : `Marcar notificação como lida`
        );

        if (notificationId) {
            toggleReadBtn.addEventListener('click', () => {
                handleToggleReadStatus(notificationId, !read);
            });
        }
    }

    return fragment;
}

function renderList() {
    if (!elements.list) return;

    elements.list.replaceChildren();

    if (state.items.length === 0) {
        showEmptyState();
        return;
    }

    const fragment = document.createDocumentFragment();
    for (const item of state.items) {
        const node = buildNotificationElement(item);
        if (node) {
            fragment.appendChild(node);
        }
    }

    elements.list.appendChild(fragment);
    if (elements.empty) elements.empty.hidden = true;
    elements.list.hidden = false;
    updatePaginationUI();
}

function parsePaginatedResponse(response) {
    if (!response || typeof response !== 'object') {
        throw new Error('Resposta inválida ao carregar as notificações.');
    }

    const content = Array.isArray(response.content) ? response.content : [];
    const number = Number.isInteger(response.number) ? response.number : state.page;
    const totalElements = Number.isInteger(response.totalElements)
        ? response.totalElements
        : content.length;
    const totalPages = Number.isInteger(response.totalPages)
        ? response.totalPages
        : content.length > 0
            ? 1
            : 0;
    const first = typeof response.first === 'boolean' ? response.first : number <= 0;
    const last =
        typeof response.last === 'boolean' ? response.last : number + 1 >= totalPages;

    return { content, number, totalElements, totalPages, first, last };
}

function extractUnreadCount(response) {
    if (typeof response === 'number') {
        return response;
    }
    if (response && typeof response === 'object') {
        if (typeof response.count === 'number') return response.count;
        if (typeof response.unreadCount === 'number') return response.unreadCount;
    }
    return 0;
}

export async function loadUnreadCount() {
    if (!state.userId || state.isLoadingCount) {
        return;
    }

    state.isLoadingCount = true;

    try {
        const encodedUserId = encodeURIComponent(state.userId);
        const response = await httpClient.get(
            `/api/notifications/${encodedUserId}/unread/count`
        );
        updateUnreadCountUI(extractUnreadCount(response));
    } catch (error) {
        showMessage(
            extractErrorMessage(
                error,
                'Não foi possível atualizar a contagem de notificações não lidas.'
            ),
            'error'
        );
    } finally {
        state.isLoadingCount = false;
    }
}

export async function loadNotifications(page = state.page) {
    if (!state.userId || state.isLoadingList) {
        return;
    }

    hideMessage();
    setLoadingUI(true);

    try {
        const encodedUserId = encodeURIComponent(state.userId);
        const basePath =
            state.filter === 'unread'
                ? `/api/notifications/${encodedUserId}/unread`
                : `/api/notifications/${encodedUserId}`;

        const params = new URLSearchParams({
            page: String(Math.max(0, page)),
            size: String(state.size)
        });

        const response = await httpClient.get(`${basePath}?${params.toString()}`);
        const parsed = parsePaginatedResponse(response);

        state.items = parsed.content;
        state.page = parsed.number;
        state.totalPages = parsed.totalPages;
        state.totalElements = parsed.totalElements;
        state.first = parsed.first;
        state.last = parsed.last;
        state.hasLoadedOnce = true;

        renderList();
    } catch (error) {
        showMessage(
            extractErrorMessage(error, 'Não foi possível carregar as notificações.'),
            'error'
        );
    } finally {
        setLoadingUI(false);
    }
}

async function handleToggleReadStatus(notificationId, markAsRead) {
    if (!state.userId || !notificationId || state.pendingIds.has(notificationId)) {
        return;
    }

    hideMessage();
    state.pendingIds.add(notificationId);
    renderList();

    try {
        const encodedUserId = encodeURIComponent(state.userId);
        const encodedNotificationId = encodeURIComponent(notificationId);
        const actionPath = markAsRead ? 'read' : 'unread';

        const updatedNotification = await httpClient.patch(
            `/api/notifications/${encodedUserId}/${encodedNotificationId}/${actionPath}`
        );

        if (state.filter === 'unread' && markAsRead) {
            state.items = state.items.filter((item) => String(item?.id) !== notificationId);
            state.totalElements = Math.max(0, state.totalElements - 1);
        } else {
            state.items = state.items.map((item) => {
                if (String(item?.id) !== notificationId) {
                    return item;
                }
                if (updatedNotification && typeof updatedNotification === 'object') {
                    return { ...item, ...updatedNotification, read: markAsRead };
                }
                return { ...item, read: markAsRead };
            });
        }

        renderList();
        await loadUnreadCount();

        showMessage(
            markAsRead
                ? 'Notificação marcada como lida.'
                : 'Notificação marcada como não lida.',
            'success'
        );

        if (state.filter === 'unread' && state.items.length === 0 && state.page > 0) {
            await loadNotifications(state.page - 1);
        }
    } catch (error) {
        showMessage(
            extractErrorMessage(
                error,
                markAsRead
                    ? 'Não foi possível marcar a notificação como lida.'
                    : 'Não foi possível marcar a notificação como não lida.'
            ),
            'error'
        );
    } finally {
        state.pendingIds.delete(notificationId);
        renderList();
    }
}

function handleFilterClick(filterValue) {
    if (state.isLoadingList || !filterValue || filterValue === state.filter) {
        return;
    }

    state.filter = filterValue === 'unread' ? 'unread' : 'all';
    state.page = 0;
    updateFilterButtonsUI();
    loadNotifications(0);
}

function bindEvents() {
    for (const button of elements.filterButtons) {
        button.addEventListener('click', () => {
            handleFilterClick(button.dataset.filter);
        });
    }

    if (elements.prevButton) {
        elements.prevButton.addEventListener('click', () => {
            if (!state.first && state.page > 0) {
                loadNotifications(state.page - 1);
            }
        });
    }

    if (elements.nextButton) {
        elements.nextButton.addEventListener('click', () => {
            if (!state.last && state.page + 1 < state.totalPages) {
                loadNotifications(state.page + 1);
            }
        });
    }
}

export async function initNotificationsPage() {
    if (!elements.page) {
        return;
    }

    bindEvents();

    state.userId = getTrustedUserId();
    if (!state.userId) {
        const id = await ensureCurrentUserId().catch(() => null);
        state.userId = id ? String(id) : null;
    }

    if (!state.userId) {
        updateFilterButtonsUI();
        showMessage(
            'Não foi possível identificar o usuário autenticado. Faça login novamente para visualizar suas notificações.',
            'warning'
        );
        return;
    }

    await Promise.all([loadNotifications(0), loadUnreadCount()]);
}

document.addEventListener('DOMContentLoaded', () => {
    initNotificationsPage();
});