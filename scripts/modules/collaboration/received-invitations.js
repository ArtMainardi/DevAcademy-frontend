const collaborationPage = document.querySelector(
  '[data-received-invitations]'
);

if (collaborationPage) {
  initializeReceivedInvitations();
}

/**
 * Estado local da página.
 *
 * Os dados carregados são mantidos em memória para que uma falha em
 * uma ação não destrua a lista atualmente exibida.
 */
const state = {
  invitations: [],
  loading: false,
  error: null,
  actionInProgress: new Set()
};

/**
 * Elementos da página.
 */
const elements = {
  list: collaborationPage?.querySelector('[data-invitations-list]'),
  loading: collaborationPage?.querySelector('[data-state="loading"]'),
  error: collaborationPage?.querySelector('[data-state="error"]'),
  empty: collaborationPage?.querySelector('[data-state="empty"]'),
  errorMessage: collaborationPage?.querySelector('[data-error-message]'),
  pagination: collaborationPage?.querySelector('[data-pagination]'),
  retryButton: collaborationPage?.querySelector('[data-action="retry"]')
};

/**
 * Inicializa a página.
 */
async function initializeReceivedInvitations() {
  bindEvents();

  await loadReceivedInvitations();
}

/**
 * Registra os eventos da interface.
 */
function bindEvents() {
  elements.retryButton?.addEventListener('click', () => {
    loadReceivedInvitations();
  });

  elements.list?.addEventListener('click', handleListAction);
}

/**
 * Carrega os convites recebidos.
 *
 * A chamada ao backend está propositalmente pendente porque o contrato
 * de Collaboration Invitations não foi disponibilizado.
 */
async function loadReceivedInvitations() {
  setLoading(true);
  clearError();

  try {
    const invitations = await fetchReceivedInvitations();

    state.invitations = Array.isArray(invitations)
      ? invitations
      : [];

    state.error = null;

    renderInvitations();
  } catch (error) {
    state.error = normalizeError(error);

    /*
     * Não alteramos state.invitations aqui.
     * Dessa forma, uma falha de carregamento não apaga dados que
     * eventualmente já estavam disponíveis na tela.
     */
    showError(state.error.message);
  } finally {
    setLoading(false);
  }
}

/**
 * Integração com o backend.
 *
 * PENDENTE:
 * O projeto ainda não fornece o contrato real para:
 * - listar convites recebidos;
 * - aceitar convite;
 * - recusar convite.
 *
 * Não implementar fetch() com URL hipotética.
 */
async function fetchReceivedInvitations() {
  throw new Error(
    'Integração pendente: o contrato de convites de colaboração recebidos não foi disponibilizado pelo backend.'
  );
}

/**
 * Aceita um convite.
 *
 * PENDENTE:
 * A URL, método HTTP, payload e formato de resposta devem ser obtidos
 * do contrato real antes da implementação.
 */
async function acceptInvitation(invitationId) {
  assertInvitationId(invitationId);

  throw new Error(
    'Integração pendente: o contrato de aceitação de convites de colaboração não foi disponibilizado pelo backend.'
  );
}

/**
 * Recusa um convite.
 *
 * PENDENTE:
 * A URL, método HTTP, payload e formato de resposta devem ser obtidos
 * do contrato real antes da implementação.
 */
async function rejectInvitation(invitationId) {
  assertInvitationId(invitationId);

  throw new Error(
    'Integração pendente: o contrato de recusa de convites de colaboração não foi disponibilizado pelo backend.'
  );
}

/**
 * Trata ações executadas na lista.
 */
async function handleListAction(event) {
  const button = event.target.closest('[data-action]');

  if (!button || !elements.list.contains(button)) {
    return;
  }

  const action = button.dataset.action;
  const invitationId = button.dataset.invitationId;

  if (!invitationId) {
    return;
  }

  if (state.actionInProgress.has(invitationId)) {
    return;
  }

  if (!isPendingInvitation(invitationId)) {
    return;
  }

  if (action !== 'accept' && action !== 'reject') {
    return;
  }

  await executeInvitationAction(button, invitationId, action);
}

/**
 * Executa uma ação sobre um convite.
 */
async function executeInvitationAction(button, invitationId, action) {
  const originalLabel = button.textContent;

  state.actionInProgress.add(invitationId);

  setButtonLoading(button, true);

  try {
    if (action === 'accept') {
      await acceptInvitation(invitationId);
    } else {
      await rejectInvitation(invitationId);
    }

    /*
     * A lista é atualizada somente depois de uma resposta bem-sucedida.
     * Assim, uma falha não remove ou altera os dados atuais.
     */
    await loadReceivedInvitations();

    showSuccess(
      action === 'accept'
        ? 'Convite aceito com sucesso.'
        : 'Convite recusado com sucesso.'
    );
  } catch (error) {
    /*
     * O erro da ação não substitui a lista já carregada.
     */
    showError(normalizeError(error).message);

    restoreButtonLabel(button, originalLabel);
  } finally {
    state.actionInProgress.delete(invitationId);
    setButtonLoading(button, false);
  }
}

/**
 * Renderiza a lista de convites.
 */
function renderInvitations() {
  if (!elements.list) {
    return;
  }

  elements.list.replaceChildren();

  if (state.invitations.length === 0) {
    elements.list.hidden = true;
    elements.empty.hidden = false;

    hidePagination();

    return;
  }

  elements.empty.hidden = true;
  elements.list.hidden = false;

  const fragment = document.createDocumentFragment();

  for (const invitation of state.invitations) {
    const item = createInvitationElement(invitation);

    if (item) {
      fragment.appendChild(item);
    }
  }

  elements.list.appendChild(fragment);

  renderPaginationIfAvailable();
}

/**
 * Cria o elemento visual de um convite.
 *
 * ATENÇÃO:
 * Os campos usados abaixo precisam ser alinhados ao DTO real de
 * CollaborationInvitation quando o contrato for disponibilizado.
 *
 * Neste momento não existe DTO de convite no backend fornecido.
 */
function createInvitationElement(invitation) {
  /*
   * Não é permitido adivinhar nomes de campos do DTO.
   * Por isso, a renderização permanece pendente até o contrato real.
   */
  if (!invitation || typeof invitation !== 'object') {
    return null;
  }

  const item = document.createElement('li');

  item.className = 'collaboration__item';

  const card = document.createElement('article');
  card.className = 'collaboration__card';

  const message = document.createElement('p');
  message.className = 'collaboration__feedback-message';
  message.textContent =
    'Renderização pendente: o DTO de convite de colaboração ainda não foi definido no contrato do backend.';

  card.appendChild(message);
  item.appendChild(card);

  return item;
}

/**
 * Verifica se o convite está pendente.
 *
 * O estado "PENDENTE" foi usado no backend de solicitações de correção,
 * mas o contrato de convites ainda não define seus estados.
 *
 * Portanto, não inferimos aqui que convites usem esse mesmo valor.
 */
function isPendingInvitation(invitationId) {
  const invitation = state.invitations.find(
    (item) => getSafeIdentifier(item) === invitationId
  );

  if (!invitation) {
    return false;
  }

  /*
   * PENDENTE não é assumido como estado do contrato de convites.
   * A implementação definitiva deve comparar com o valor documentado
   * pelo DTO/API de Collaboration Invitation.
   */
  return false;
}

/**
 * Obtém um identificador apenas de dados já fornecidos pela API.
 *
 * Não cria IDs nem usa IDs fixos.
 */
function getSafeIdentifier(value) {
  if (!value || typeof value !== 'object') {
    return null;
  }

  /*
   * Este ponto deverá ser substituído pelo campo identificador
   * oficialmente definido no DTO.
   */
  return null;
}

/**
 * Garante que uma ação recebeu um identificador válido.
 */
function assertInvitationId(invitationId) {
  if (
    typeof invitationId !== 'string' ||
    invitationId.trim() === ''
  ) {
    throw new Error('Convite inválido para execução da ação.');
  }
}

/**
 * Mostra o estado de carregamento.
 */
function setLoading(isLoading) {
  state.loading = isLoading;

  if (elements.loading) {
    elements.loading.hidden = !isLoading;
  }

  if (isLoading) {
    if (elements.error) {
      elements.error.hidden = true;
    }

    if (elements.empty) {
      elements.empty.hidden = true;
    }
  }
}

/**
 * Exibe erro.
 */
function showError(message) {
  if (!elements.error) {
    return;
  }

  if (elements.errorMessage) {
    elements.errorMessage.textContent = message;
  }

  elements.error.hidden = false;
}

/**
 * Remove o erro atual.
 */
function clearError() {
  state.error = null;

  if (elements.error) {
    elements.error.hidden = true;
  }

  if (elements.errorMessage) {
    elements.errorMessage.textContent = '';
  }
}

/**
 * Exibe uma mensagem de sucesso.
 *
 * Como o HTML atual não possui uma região específica para sucesso,
 * o elemento é criado de maneira isolada e inserido na seção.
 */
function showSuccess(message) {
  const feedback = document.createElement('div');

  feedback.className =
    'collaboration__feedback collaboration__feedback--success';

  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-live', 'polite');

  const text = document.createElement('p');
  text.className = 'collaboration__feedback-message';
  text.textContent = message;

  feedback.appendChild(text);

  collaborationPage
    ?.querySelector('.collaboration__section')
    ?.prepend(feedback);

  window.setTimeout(() => {
    feedback.remove();
  }, 5000);
}

/**
 * Coloca o botão em estado de carregamento.
 */
function setButtonLoading(button, loading) {
  if (!button) {
    return;
  }

  button.disabled = loading;
  button.setAttribute('aria-busy', String(loading));

  if (loading) {
    button.dataset.originalLabel ??= button.textContent;

    button.textContent = 'Processando...';
  } else {
    restoreButtonLabel(
      button,
      button.dataset.originalLabel ?? button.textContent
    );
  }
}

/**
 * Restaura o texto original do botão.
 */
function restoreButtonLabel(button, label) {
  if (!button || typeof label !== 'string') {
    return;
  }

  button.textContent = label;
}

/**
 * Renderiza paginação somente quando o contrato da API
 * fornecer informações de paginação.
 */
function renderPaginationIfAvailable() {
  /*
   * Nenhuma paginação é inventada enquanto o formato de resposta
   * da API não estiver documentado.
   */
  hidePagination();
}

/**
 * Oculta a paginação.
 */
function hidePagination() {
  if (elements.pagination) {
    elements.pagination.hidden = true;
    elements.pagination.replaceChildren();
  }
}

/**
 * Normaliza erros para uma mensagem segura para a interface.
 */
function normalizeError(error) {
  if (error instanceof Error) {
    return error;
  }

  return new Error('Ocorreu um erro inesperado.');
}
