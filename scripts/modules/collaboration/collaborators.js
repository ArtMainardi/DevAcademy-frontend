/**
 * Página de colaboradores de um conteúdo.
 *
 * IMPORTANTE:
 * Os contratos de colaboração não estão disponíveis no backend fornecido.
 * Por isso, este módulo NÃO inventa:
 * - endpoints;
 * - métodos HTTP;
 * - parâmetros;
 * - headers;
 * - DTOs;
 * - IDs de usuários;
 * - permissões calculadas no frontend.
 *
 * Quando os contratos reais forem disponibilizados, os métodos de integração
 * abaixo devem ser implementados utilizando exatamente o contrato do backend.
 */

const state = {
    content: null,
    acceptedCollaborators: [],
    pendingInvitations: [],

    loading: false,
    error: null,

    actionInProgress: new Set(),

    integration: {
        loadCollaborators: false,
        inviteUser: false,
        removeCollaborator: false
    }
};

const elements = {
    selectedContent: document.querySelector("[data-selected-content]"),
    contentTitle: document.querySelector("[data-content-title]"),
    contentMeta: document.querySelector("[data-content-meta]"),

    collaborationActions: document.querySelector(
        "[data-collaboration-actions]"
    ),

    acceptedSection: document.querySelector(
        "[data-accepted-collaborators]"
    ),
    acceptedList: document.querySelector("[data-accepted-list]"),
    acceptedEmpty: document.querySelector(
        '[data-state="accepted-empty"]'
    ),

    pendingSection: document.querySelector(
        "[data-pending-invitations]"
    ),
    pendingList: document.querySelector("[data-pending-list]"),
    pendingEmpty: document.querySelector(
        '[data-state="pending-empty"]'
    ),

    loadingState: document.querySelector(
        '[data-state="loading"]'
    ),
    errorState: document.querySelector(
        '[data-state="error"]'
    ),
    errorMessage: document.querySelector(
        "[data-error-message]"
    ),

    retryButton: document.querySelector(
        '[data-action="retry"]'
    ),

    inviteButton: document.querySelector(
        '[data-action="invite-user"]'
    )
};


/**
 * Inicializa a página.
 */
function init() {
    bindEvents();

    /*
     * Não existe, nos arquivos disponíveis, um contrato que determine
     * de onde o ID do conteúdo selecionado deve ser obtido.
     *
     * Portanto, não é feito:
     * - leitura arbitrária de query string;
     * - uso de ID fixo;
     * - criação de conteúdo fictício.
     */
    loadCollaborators();
}


/**
 * Registra os eventos da página.
 */
function bindEvents() {
    elements.retryButton?.addEventListener("click", () => {
        loadCollaborators();
    });

    elements.inviteButton?.addEventListener("click", () => {
        inviteUser();
    });

    elements.acceptedList?.addEventListener("click", (event) => {
        const button = event.target.closest(
            '[data-action="remove-collaborator"]'
        );

        if (!button) {
            return;
        }

        const collaboratorId = button.dataset.collaboratorId;

        if (!collaboratorId) {
            return;
        }

        removeCollaborator(collaboratorId);
    });
}


/**
 * Carrega os dados dos colaboradores.
 *
 * A operação real permanece pendente porque não existe endpoint de
 * colaboração disponível nos contratos fornecidos.
 */
async function loadCollaborators() {
    if (state.loading) {
        return;
    }

    state.loading = true;
    state.error = null;

    setLoadingState(true);
    clearError();

    try {
        const result = await fetchCollaborators();

        /*
         * Só atualizamos a tela após uma resposta considerada válida.
         */
        state.content = result.content ?? null;
        state.acceptedCollaborators =
            Array.isArray(result.acceptedCollaborators)
                ? result.acceptedCollaborators
                : [];

        state.pendingInvitations =
            Array.isArray(result.pendingInvitations)
                ? result.pendingInvitations
                : [];

        render();
    } catch (error) {
        state.error = error;

        /*
         * Não apagamos dados anteriormente carregados quando uma nova
         * requisição falha.
         */
        showError(error);
    } finally {
        state.loading = false;
        setLoadingState(false);
    }
}


/**
 * Integração com o backend.
 *
 * NÃO implementar com uma URL inventada.
 * Assim que o contrato real estiver disponível, esta função deve fazer
 * exatamente a chamada definida pelo backend.
 */
async function fetchCollaborators() {
    if (!state.integration.loadCollaborators) {
        throw createIntegrationError(
            "A integração de colaboradores está pendente: " +
            "endpoint e DTO de consulta não foram definidos no contrato disponível."
        );
    }

    /*
     * Implementação futura:
     *
     * - utilizar o cliente HTTP real do projeto;
     * - utilizar a rota real;
     * - utilizar o método HTTP real;
     * - enviar somente os headers definidos pelo backend;
     * - utilizar o ID do conteúdo obtido pela origem oficial da aplicação;
     * - interpretar somente os campos reais da resposta.
     */

    throw createIntegrationError(
        "Operação de consulta de colaboradores ainda não implementada."
    );
}


/**
 * Envia convite para um usuário.
 *
 * Mantido propositalmente sem implementação até existir contrato real.
 */
async function inviteUser() {
    if (!state.integration.inviteUser) {
        showError(
            createIntegrationError(
                "A integração de convite está pendente: " +
                "o endpoint e o DTO de convite não estão definidos."
            )
        );

        return;
    }

    if (state.actionInProgress.has("invite")) {
        return;
    }

    setActionInProgress("invite", true);

    try {
        /*
         * Não existe, no contrato disponível, uma operação de convite.
         *
         * Também não deve ser criada uma caixa de texto para o usuário
         * digitar UUID manualmente como substituição da autenticação.
         */
        throw createIntegrationError(
            "Operação de convite ainda não implementada."
        );
    } catch (error) {
        showError(error);
    } finally {
        setActionInProgress("invite", false);
    }
}


/**
 * Remove um colaborador.
 *
 * Mantido propositalmente sem implementação até existir contrato real.
 */
async function removeCollaborator(collaboratorId) {
    if (!state.integration.removeCollaborator) {
        showError(
            createIntegrationError(
                "A integração de remoção está pendente: " +
                "o endpoint e o contrato de autorização não estão definidos."
            )
        );

        return;
    }

    if (!collaboratorId) {
        return;
    }

    const actionKey = `remove:${collaboratorId}`;

    if (state.actionInProgress.has(actionKey)) {
        return;
    }

    setActionInProgress(actionKey, true);

    try {
        /*
         * A remoção só deve atualizar a interface depois que o backend
         * confirmar sucesso.
         */
        throw createIntegrationError(
            "Operação de remoção ainda não implementada."
        );
    } catch (error) {
        showError(error);
    } finally {
        setActionInProgress(actionKey, false);
    }
}


/**
 * Renderiza a página.
 */
function render() {
    renderSelectedContent();
    renderAcceptedCollaborators();
    renderPendingInvitations();

    /*
     * As ações administrativas continuam ocultas enquanto não houver
     * confirmação do backend de que essas operações existem e que a
     * autorização pode ser validada pelo servidor.
     */
    renderManagementActions();
}


/**
 * Renderiza a identificação do conteúdo.
 */
function renderSelectedContent() {
    if (!state.content) {
        if (elements.selectedContent) {
            elements.selectedContent.hidden = true;
        }

        return;
    }

    if (elements.selectedContent) {
        elements.selectedContent.hidden = false;
    }

    const title = getRealField(
        state.content,
        ["title", "name"]
    );

    const meta = getRealField(
        state.content,
        ["description", "type"]
    );

    if (elements.contentTitle) {
        elements.contentTitle.textContent =
            title ?? "Conteúdo";
    }

    if (elements.contentMeta) {
        elements.contentMeta.textContent =
            meta ?? "";
        elements.contentMeta.hidden = !meta;
    }
}


/**
 * Renderiza colaboradores aceitos.
 *
 * Os campos são obtidos apenas dos nomes presentes no objeto recebido.
 * Nenhum dado de usuário é inventado.
 */
function renderAcceptedCollaborators() {
    if (!elements.acceptedList) {
        return;
    }

    elements.acceptedList.replaceChildren();

    const collaborators = state.acceptedCollaborators;

    const hasCollaborators = collaborators.length > 0;

    elements.acceptedList.hidden = !hasCollaborators;

    if (elements.acceptedEmpty) {
        elements.acceptedEmpty.hidden = hasCollaborators;
    }

    collaborators.forEach((collaborator) => {
        const element = createCollaboratorElement(
            collaborator
        );

        elements.acceptedList.appendChild(element);
    });
}


/**
 * Renderiza convites pendentes somente se o backend fornecer essa lista.
 */
function renderPendingInvitations() {
    if (!elements.pendingSection || !elements.pendingList) {
        return;
    }

    /*
     * A seção pode existir na interface mesmo quando a API não fornece
     * convites pendentes.
     */
    if (!state.integration.loadCollaborators) {
        elements.pendingSection.hidden = true;
        return;
    }

    elements.pendingSection.hidden = false;
    elements.pendingList.replaceChildren();

    const invitations = state.pendingInvitations;
    const hasPending = invitations.length > 0;

    elements.pendingList.hidden = !hasPending;

    if (elements.pendingEmpty) {
        elements.pendingEmpty.hidden = hasPending;
    }

    invitations.forEach((invitation) => {
        elements.pendingList.appendChild(
            createPendingInvitationElement(invitation)
        );
    });
}


/**
 * Renderiza as ações de gerenciamento somente quando a integração
 * estiver confirmada.
 */
function renderManagementActions() {
    if (!elements.collaborationActions) {
        return;
    }

    const canManage =
        state.integration.inviteUser ||
        state.integration.removeCollaborator;

    elements.collaborationActions.hidden = !canManage;

    if (elements.inviteButton) {
        elements.inviteButton.hidden =
            !state.integration.inviteUser;
    }
}


/**
 * Cria um elemento de colaborador.
 */
function createCollaboratorElement(collaborator) {
    const item = document.createElement("li");

    item.classList.add("collaboration__item");

    const wrapper = document.createElement("div");
    wrapper.classList.add("collaboration__item-content");

    const name = getRealField(
        collaborator,
        ["name", "username", "email"]
    );

    const email = getRealField(
        collaborator,
        ["email"]
    );

    const role = getRealField(
        collaborator,
        ["role"]
    );

    const id = getIdentifier(collaborator);

    const title = document.createElement("strong");
    title.classList.add("collaboration__item-title");
    title.textContent = name ?? "Colaborador";

    wrapper.appendChild(title);

    if (email && email !== name) {
        const emailElement = document.createElement("span");
        emailElement.classList.add("collaboration__item-meta");
        emailElement.textContent = email;

        wrapper.appendChild(emailElement);
    }

    if (role) {
        const roleElement = document.createElement("span");
        roleElement.classList.add("collaboration__status");
        roleElement.textContent = role;

        wrapper.appendChild(roleElement);
    }

    item.appendChild(wrapper);

    /*
     * A opção de remoção só aparece quando a operação estiver realmente
     * disponível no backend.
     */
    if (
        state.integration.removeCollaborator &&
        id
    ) {
        const actions = document.createElement("div");
        actions.classList.add("collaboration__item-actions");

        const removeButton = document.createElement("button");

        removeButton.type = "button";
        removeButton.classList.add(
            "collaboration__button",
            "collaboration__button--remove"
        );

        removeButton.dataset.action =
            "remove-collaborator";

        removeButton.dataset.collaboratorId = id;

        removeButton.textContent = "Remover";

        const actionKey = `remove:${id}`;

        if (state.actionInProgress.has(actionKey)) {
            removeButton.disabled = true;
            removeButton.textContent = "Removendo...";
        }

        actions.appendChild(removeButton);
        item.appendChild(actions);
    }

    return item;
}


/**
 * Cria um elemento de convite pendente.
 */
function createPendingInvitationElement(invitation) {
    const item = document.createElement("li");

    item.classList.add("collaboration__item");

    const wrapper = document.createElement("div");
    wrapper.classList.add("collaboration__item-content");

    const name = getRealField(
        invitation,
        ["name", "username", "email"]
    );

    const email = getRealField(
        invitation,
        ["email"]
    );

    const status = getRealField(
        invitation,
        ["status"]
    );

    const title = document.createElement("strong");
    title.classList.add("collaboration__item-title");
    title.textContent = name ?? "Convite";

    wrapper.appendChild(title);

    if (email && email !== name) {
        const emailElement = document.createElement("span");
        emailElement.classList.add("collaboration__item-meta");
        emailElement.textContent = email;

        wrapper.appendChild(emailElement);
    }

    if (status) {
        const statusElement = document.createElement("span");
        statusElement.classList.add("collaboration__status");
        statusElement.textContent = status;

        wrapper.appendChild(statusElement);
    }

    item.appendChild(wrapper);

    return item;
}


/**
 * Retorna um identificador somente quando ele já veio da resposta
 * do backend.
 */
function getIdentifier(object) {
    if (!object || typeof object !== "object") {
        return null;
    }

    const possibleFields = [
        "id",
        "collaboratorId"
    ];

    for (const field of possibleFields) {
        const value = object[field];

        if (
            typeof value === "string" &&
            value.trim() !== ""
        ) {
            return value;
        }
    }

    return null;
}


/**
 * Obtém um campo existente no objeto.
 *
 * Esta função não cria valores ou IDs artificiais.
 */
function getRealField(object, fields) {
    if (!object || typeof object !== "object") {
        return null;
    }

    for (const field of fields) {
        if (
            Object.prototype.hasOwnProperty.call(
                object,
                field
            )
        ) {
            const value = object[field];

            if (
                value !== null &&
                value !== undefined &&
                String(value).trim() !== ""
            ) {
                return String(value);
            }
        }
    }

    return null;
}


/**
 * Controla o estado visual de carregamento.
 */
function setLoadingState(isLoading) {
    if (elements.loadingState) {
        elements.loadingState.hidden = !isLoading;
    }

    if (elements.retryButton) {
        elements.retryButton.disabled = isLoading;
    }

    if (isLoading) {
        if (elements.acceptedList) {
            elements.acceptedList.hidden = true;
        }

        if (elements.pendingSection) {
            elements.pendingSection.hidden = true;
        }
    }
}


/**
 * Mostra erro.
 */
function showError(error) {
    if (!elements.errorState) {
        return;
    }

    const message =
        error?.message ||
        "Não foi possível carregar os colaboradores.";

    if (elements.errorMessage) {
        elements.errorMessage.textContent = message;
    }

    elements.errorState.hidden = false;
}


/**
 * Limpa erro.
 */
function clearError() {
    if (elements.errorState) {
        elements.errorState.hidden = true;
    }

    if (elements.errorMessage) {
        elements.errorMessage.textContent = "";
    }
}


/**
 * Bloqueia/desbloqueia uma ação durante a requisição.
 */
function setActionInProgress(actionKey, inProgress) {
    if (inProgress) {
        state.actionInProgress.add(actionKey);
    } else {
        state.actionInProgress.delete(actionKey);
    }

    renderAcceptedCollaborators();

    if (elements.inviteButton) {
        const inviteInProgress =
            state.actionInProgress.has("invite");

        elements.inviteButton.disabled =
            inviteInProgress;

        elements.inviteButton.textContent =
            inviteInProgress
                ? "Enviando..."
                : "Convidar usuário";
    }
}


/**
 * Cria um erro específico para integração ainda não definida.
 */
function createIntegrationError(message) {
    const error = new Error(message);

    error.code = "COLLABORATION_INTEGRATION_PENDING";

    return error;
}


init();