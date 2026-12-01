
/**
 * Lógica da página de convites enviados.
 *
 * IMPORTANTE:
 * O contrato de convites de colaboração não está presente no backend
 * disponibilizado neste projeto. Por isso, este módulo NÃO inventa:
 * - URL;
 * - método HTTP;
 * - parâmetros;
 * - nomes de campos do DTO;
 * - operação de cancelamento.
 *
 * A integração deve ser feita através do cliente HTTP existente no projeto.
 */

import httpClient from "../../http/http-client.js";

const state = {
    invitations: [],
    loading: false,
    error: null,
    actionInProgress: new Set()
};

const elements = {
    root: document.querySelector("[data-sent-invitations]"),
    list: document.querySelector("[data-invitations-list]"),
    loading: document.querySelector('[data-state="loading"]'),
    error: document.querySelector('[data-state="error"]'),
    empty: document.querySelector('[data-state="empty"]'),
    errorMessage: document.querySelector("[data-error-message]"),
    retryButton: document.querySelector('[data-action="retry"]'),
    pagination: document.querySelector("[data-pagination]")
};

document.addEventListener("DOMContentLoaded", initialize);

async function initialize() {
    if (!elements.root) {
        return;
    }

    bindEvents();
    await loadSentInvitations();
}

function bindEvents() {
    elements.retryButton?.addEventListener("click", async () => {
        await loadSentInvitations();
    });

    elements.list?.addEventListener("click", handleListClick);
}

async function handleListClick(event) {
    const cancelButton = event.target.closest(
        '[data-action="cancel-invitation"]'
    );

    if (!cancelButton) {
        return;
    }

    const invitationId = cancelButton.dataset.invitationId;

    if (!invitationId) {
        return;
    }

    await cancelInvitation(invitationId);
}

async function loadSentInvitations() {
    if (state.loading) {
        return;
    }

    state.loading = true;
    state.error = null;

    setLoadingState(true);
    hideError();

    try {
        const invitations = await fetchSentInvitations();

        state.invitations = normalizeInvitationCollection(invitations);

        renderInvitations();
        renderPagination();
    } catch (error) {
        state.error = error;

        /*
         * Não apagamos state.invitations.
         * Assim, um erro posterior não destrói os dados já carregados.
         */
        renderError(error);
    } finally {
        state.loading = false;
        setLoadingState(false);
    }
}

/**
 * Busca os convites enviados através do cliente HTTP existente.
 *
 * Não existe uma rota real de convites no contrato atualmente disponível.
 * Quando o Controller/cliente de colaboração for disponibilizado, este
 * método deve ser conectado à operação real.
 */
async function fetchSentInvitations() {
    throw new Error(
        "A integração de convites enviados ainda não possui contrato de backend disponível."
    );

    /*
     * Exemplo estrutural APENAS para implementação futura:
     *
     * return httpClient.get(ROTA_REAL_DE_CONVITES_ENVIADOS);
     *
     * Não substituir pelo exemplo acima sem confirmar a rota real.
     */
}

/**
 * Cancela um convite somente se o cliente HTTP existente disponibilizar
 * explicitamente essa operação.
 */
async function cancelInvitation(invitationId) {
    if (state.actionInProgress.has(invitationId)) {
        return;
    }

    const invitation = state.invitations.find(
        item => getInvitationId(item) === invitationId
    );

    if (!invitation) {
        return;
    }

    if (!isCancellationAvailable(invitation)) {
        return;
    }

    const confirmed = window.confirm(
        "Tem certeza que deseja cancelar este convite?"
    );

    if (!confirmed) {
        return;
    }

    state.actionInProgress.add(invitationId);

    const button = elements.list?.querySelector(
        `[data-action="cancel-invitation"][data-invitation-id="${CSS.escape(invitationId)}"]`
    );

    setActionLoading(button, true);

    try {
        await performCancelInvitation(invitation);

        /*
         * Após sucesso, recarrega a lista usando a mesma fonte real da API.
         */
        await loadSentInvitations();
    } catch (error) {
        /*
         * Os dados existentes permanecem intactos.
         * Apenas informamos o erro ao usuário.
         */
        renderError(error);
    } finally {
        state.actionInProgress.delete(invitationId);

        /*
         * O elemento pode ter sido recriado após o reload.
         * Por isso, só restauramos o botão se ele ainda existir.
         */
        if (button && document.body.contains(button)) {
            setActionLoading(button, false);
        }
    }
}

/**
 * Executa o cancelamento usando o cliente HTTP.
 *
 * Não há operação de cancelamento no contrato de backend disponibilizado.
 */
async function performCancelInvitation(invitation) {
    throw new Error(
        "A operação de cancelamento de convite não está disponível no contrato de backend."
    );

    /*
     * Implementar somente quando existir contrato confirmado:
     *
     * return httpClient.delete(ROTA_REAL, {
     *     ...
     * });
     */
}

/**
 * Renderiza a lista atual.
 */
function renderInvitations() {
    if (!elements.list) {
        return;
    }

    elements.list.replaceChildren();

    if (state.invitations.length === 0) {
        elements.list.hidden = true;

        showState(elements.empty);
        return;
    }

    hideState(elements.empty);

    for (const invitation of state.invitations) {
        elements.list.appendChild(createInvitationElement(invitation));
    }

    elements.list.hidden = false;
}

/**
 * Cria um item sem assumir nomes de propriedades inexistentes.
 *
 * Os campos só serão exibidos quando forem encontrados no DTO real.
 */
function createInvitationElement(invitation) {
    const item = document.createElement("li");

    item.className = "collaboration__item";

    const content = document.createElement("div");
    content.className = "collaboration__item-content";

    const title = document.createElement("h3");
    title.className = "collaboration__item-title";
    title.textContent = getInvitedUserName(invitation);

    const details = document.createElement("div");
    details.className = "collaboration__item-details";

    appendDetail(
        details,
        "Conteúdo",
        getRelatedContent(invitation)
    );

    appendDetail(
        details,
        "Data",
        formatDate(getInvitationDate(invitation))
    );

    appendDetail(
        details,
        "Estado",
        formatStatus(getInvitationStatus(invitation))
    );

    content.appendChild(title);
    content.appendChild(details);

    item.appendChild(content);

    /*
     * O botão de cancelamento só é criado se o contrato real indicar
     * explicitamente que a operação está disponível.
     */
    if (isCancellationAvailable(invitation)) {
        const actions = document.createElement("div");
        actions.className = "collaboration__item-actions";

        const cancelButton = document.createElement("button");

        cancelButton.type = "button";
        cancelButton.className =
            "collaboration__button collaboration__button--danger";

        cancelButton.dataset.action = "cancel-invitation";

        const invitationId = getInvitationId(invitation);

        if (invitationId) {
            cancelButton.dataset.invitationId = invitationId;
        }

        cancelButton.textContent = "Cancelar convite";

        actions.appendChild(cancelButton);
        item.appendChild(actions);
    }

    return item;
}

/**
 * Adiciona uma informação somente quando existe valor real.
 */
function appendDetail(container, label, value) {
    if (!value) {
        return;
    }

    const detail = document.createElement("p");
    detail.className = "collaboration__item-detail";

    const labelElement = document.createElement("strong");
    labelElement.textContent = `${label}: `;

    detail.appendChild(labelElement);
    detail.appendChild(document.createTextNode(value));

    container.appendChild(detail);
}

/**
 * Normaliza a coleção sem assumir se o backend retorna:
 *
 * [
 *   ...
 * ]
 *
 * ou algum objeto envelopado.
 *
 * Se o contrato real definir um formato específico, substituir por ele.
 */
function normalizeInvitationCollection(response) {
    if (Array.isArray(response)) {
        return response;
    }

    if (Array.isArray(response?.content)) {
        return response.content;
    }

    if (Array.isArray(response?.items)) {
        return response.items;
    }

    if (Array.isArray(response?.data)) {
        return response.data;
    }

    return [];
}

/**
 * O cancelamento somente pode aparecer quando o backend/client HTTP
 * realmente disponibilizar essa informação/operação.
 *
 * Como esse campo ainda não existe no contrato conhecido, retorna false.
 */
function isCancellationAvailable(invitation) {
    if (!invitation) {
        return false;
    }

    /*
     * Não assumir que "PENDENTE" significa automaticamente
     * que existe endpoint de cancelamento.
     *
     * Quando o contrato for disponibilizado, esta função deverá
     * verificar o estado real e a capacidade real de cancelamento.
     */
    return false;
}

function getInvitationId(invitation) {
    if (!invitation) {
        return null;
    }

    /*
     * Estes aliases NÃO devem ser usados para definir o contrato.
     * São apenas pontos de adaptação quando o DTO real for conhecido.
     */
    const value =
        invitation.id ??
        invitation.invitationId ??
        invitation.inviteId;

    return value != null ? String(value) : null;
}

function getInvitedUserName(invitation) {
    if (!invitation) {
        return "Usuário convidado";
    }

    return firstNonEmpty(
        invitation.invitedUserName,
        invitation.inviteeName,
        invitation.recipientName,
        invitation.userName,
        invitation.user?.name,
        invitation.invitedUser?.name,
        invitation.invitee?.name
    ) || "Usuário convidado";
}

function getRelatedContent(invitation) {
    if (!invitation) {
        return null;
    }

    return firstNonEmpty(
        invitation.documentTitle,
        invitation.contentTitle,
        invitation.resourceTitle,
        invitation.document?.title,
        invitation.content?.title,
        invitation.resource?.title
    );
}

function getInvitationDate(invitation) {
    if (!invitation) {
        return null;
    }

    return firstNonEmpty(
        invitation.createdAt,
        invitation.sentAt,
        invitation.createdDate,
        invitation.date
    );
}

function getInvitationStatus(invitation) {
    if (!invitation) {
        return null;
    }

    return firstNonEmpty(
        invitation.status,
        invitation.state
    );
}

function firstNonEmpty(...values) {
    for (const value of values) {
        if (value !== undefined && value !== null && String(value).trim() !== "") {
            return value;
        }
    }

    return null;
}

function formatDate(value) {
    if (!value) {
        return null;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
    }).format(date);
}

function formatStatus(status) {
    if (!status) {
        return "Estado não informado";
    }

    const normalized = String(status).toUpperCase();

    const labels = {
        PENDENTE: "Pendente",
        ACEITO: "Aceito",
        ADIADO: "Adiado",
        RECUSADO: "Recusado",
        CONCLUIDO: "Concluído",
        CONCLUÍDO: "Concluído",
        CANCELADO: "Cancelado",
        EXPIRADO: "Expirado"
    };

    return labels[normalized] ?? String(status);
}

function setLoadingState(isLoading) {
    if (isLoading) {
        showState(elements.loading);

        if (state.invitations.length === 0) {
            elements.list?.setAttribute("hidden", "");
        }

        return;
    }

    hideState(elements.loading);
}

function renderError(error) {
    const message = getErrorMessage(error);

    if (elements.errorMessage) {
        elements.errorMessage.textContent = message;
    }

    showState(elements.error);

    /*
     * Se já existem dados, continuamos exibindo-os.
     * O erro fica visível sem substituir a lista.
     */
    if (state.invitations.length > 0) {
        renderInvitations();
    }
}

function hideError() {
    hideState(elements.error);
}

function getErrorMessage(error) {
    if (!error) {
        return "Ocorreu um erro ao carregar os convites.";
    }

    if (typeof error === "string") {
        return error;
    }

    return (
        error.message ||
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Não foi possível concluir a operação."
    );
}

function showState(element) {
    if (element) {
        element.hidden = false;
    }
}

function hideState(element) {
    if (element) {
        element.hidden = true;
    }
}

function setActionLoading(button, loading) {
    if (!button) {
        return;
    }

    button.disabled = loading;

    if (loading) {
        button.dataset.previousText = button.textContent;
        button.textContent = "Cancelando...";
        button.setAttribute("aria-busy", "true");
    } else {
        button.textContent =
            button.dataset.previousText || "Cancelar convite";

        button.removeAttribute("aria-busy");
        delete button.dataset.previousText;
    }
}

function renderPagination() {
    /*
     * A API disponível não fornece contrato de paginação de convites.
     * Portanto, não criamos paginação artificial.
     */
    if (elements.pagination) {
        elements.pagination.hidden = true;
        elements.pagination.replaceChildren();
    }
}