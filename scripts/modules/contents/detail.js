import { apiClient } from "../../core/api-client.js";

/* =========================================================
   DETALHE DO CONTEÚDO
   Endpoint: GET /api/contents/{id}
   Interações:
   - POST/DELETE /api/interactions/contents/{contentId}/likes
   - GET/POST/PUT /api/interactions/contents/{contentId}/ratings

   Autorização: o front-end só decide o que MOSTRAR. Quem
   autoriza editar, ver histórico, excluir ou avaliar é sempre
   o backend, que pode recusar qualquer chamada mesmo com o
   controle visível.
   ========================================================= */

const ENDPOINT = "/api/contents";
const INTERACTIONS_ENDPOINT = "/api/interactions/contents";
const EXPLORE_PAGE = "../explore/index.html";
const EDIT_PAGE = "../edit/index.html";
const HISTORY_PAGE = "../history/index.html";
const SITE_NAME = "DevAcademy";

/* Formato aceito para o ID: número inteiro ou UUID.
   O contrato não define o tipo do ID. Se for só numérico, use /^\d{1,19}$/. */
const ID_PATTERN =
    /^(\d{1,19}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric"
});

const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
});

const averageFormatter = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
});

const elements = {
    region: document.querySelector("#detail-region"),
    loading: document.querySelector("#detail-loading"),
    error: document.querySelector("#detail-error"),
    errorText: document.querySelector("#detail-error-text"),
    retry: document.querySelector("#detail-retry"),
    notFound: document.querySelector("#detail-not-found"),
    article: document.querySelector("#detail-article"),

    statusWrapper: document.querySelector("#detail-status-wrapper"),
    title: document.querySelector("#detail-title"),
    author: document.querySelector("#detail-author"),
    created: document.querySelector("#detail-created"),
    updatedItem: document.querySelector("#detail-updated-item"),
    updated: document.querySelector("#detail-updated"),
    versionItem: document.querySelector("#detail-version-item"),
    version: document.querySelector("#detail-version"),
    tags: document.querySelector("#detail-tags"),
    tagTemplate: document.querySelector("#detail-tag-template"),
    body: document.querySelector("#detail-body"),

    /* Interações: curtidas e avaliações */
    interactionsSection: document.querySelector('[data-section="interactions"]'),
    likeButton: document.querySelector('[data-action="like"]'),
    likeLabel: document.querySelector('[data-field="like-label"]'),
    likeError: document.querySelector('[data-field="like-error"]'),

    ratingSummary: document.querySelector('[data-field="rating-summary"]'),
    ratingAverage: document.querySelector('[data-field="rating-average"]'),
    ratingCount: document.querySelector('[data-field="rating-count"]'),
    ownerRatingNotice: document.querySelector('[data-field="owner-rating-notice"]'),
    userRatingMessage: document.querySelector('[data-field="user-rating-message"]'),
    ratingForm: document.querySelector('[data-section="rating-form"]'),
    starsGroup: document.querySelector('[data-field="stars-group"]'),
    starButtons: Array.from(document.querySelectorAll('[data-action="select-rating"]')),
    selectedRating: document.querySelector('[data-field="selected-rating"]'),
    submitRatingButton: document.querySelector('[data-action="submit-rating"]'),
    ratingError: document.querySelector('[data-field="rating-error"]'),

    footer: document.querySelector("#detail-footer"),
    edit: document.querySelector("#detail-edit"),
    history: document.querySelector("#detail-history"),
    deleteButton: document.querySelector("#detail-delete"),
    deleteConfirm: document.querySelector("#detail-delete-confirm"),
    deleteConfirmButton: document.querySelector("#detail-delete-confirm-button"),
    deleteCancel: document.querySelector("#detail-delete-cancel"),
    actionError: document.querySelector("#detail-action-error")
};

const state = {
    id: null,
    currentUserId: null,
    isOwner: false,
    requestId: 0,
    isDeleting: false,

    /* Curtidas (sem estado inicial presumido da API) */
    isLiked: false,
    isLiking: false,

    /* Avaliações */
    ratings: [],
    userRating: null,
    selectedScore: null,
    isSubmittingRating: false
};

/* ---------------------------------------------------------
   Estados da tela
   --------------------------------------------------------- */
function showState(name) {
    const panels = {
        loading: elements.loading,
        error: elements.error,
        "not-found": elements.notFound,
        article: elements.article
    };

    for (const [key, panel] of Object.entries(panels)) {
        panel.hidden = key !== name;
    }

    elements.region.setAttribute(
        "aria-busy",
        name === "loading" ? "true" : "false"
    );
}

function showError(error) {
    elements.errorText.textContent =
        error?.status === 401
            ? "Você precisa entrar na sua conta para ver este conteúdo."
            : "Verifique sua conexão e tente novamente.";

    document.title = `Erro ao carregar | ${SITE_NAME}`;
    showState("error");
}

function showNotFound() {
    document.title = `Conteúdo não encontrado | ${SITE_NAME}`;
    showState("not-found");
}

/* ---------------------------------------------------------
   ID da URL
   --------------------------------------------------------- */
function getContentId() {
    const value = new URLSearchParams(window.location.search).get("id");
    const id = value ? value.trim() : "";

    return ID_PATTERN.test(id) ? id : null;
}

/* ---------------------------------------------------------
   Dados
   --------------------------------------------------------- */
async function fetchContent(id) {
    const content = await apiClient.get(
        `${ENDPOINT}/${encodeURIComponent(id)}`
    );

    if (!content || typeof content !== "object" || content.id == null) {
        throw new Error("Resposta inválida da API.");
    }

    return content;
}

async function fetchRatings(id) {
    const data = await apiClient.get(
        `${INTERACTIONS_ENDPOINT}/${encodeURIComponent(id)}/ratings`
    );

    if (!Array.isArray(data)) {
        throw new Error("Resposta inválida ao carregar avaliações.");
    }

    return data;
}

/* Quem é o usuário autenticado.
   Usa o módulo de sessão do projeto, se existir. Se não existir ou
   falhar, devolve null e nenhuma ação é exibida (falha segura). */
async function resolveCurrentUserId() {
    try {
        const session = await import("../../core/session.js");
        const id = await session.getCurrentUserId?.();

        return id == null || id === "" ? null : String(id);
    } catch {
        return null;
    }
}

/* O ownerId serve só para decidir o que mostrar na tela.
   Não é autorização: o backend valida cada chamada. */
function shouldShowOwnerActions(content, currentUserId) {
    return (
        Boolean(currentUserId) &&
        content.ownerId != null &&
        String(content.ownerId) === currentUserId
    );
}

/* ---------------------------------------------------------
   Formatação
   --------------------------------------------------------- */
function parseDate(value) {
    if (!value) return null;

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeTags(hashtags) {
    if (!Array.isArray(hashtags)) return [];

    return hashtags
        .filter(tag => typeof tag === "string")
        .map(tag => tag.replace(/^#+/, "").trim())
        .filter(Boolean);
}

function setTime(timeElement, date, formatter) {
    timeElement.dateTime = date.toISOString();
    timeElement.textContent = formatter.format(date);
}

function isValidScore(score) {
    return Number.isInteger(score) && score >= 1 && score <= 5;
}

function formatScoreLabel(score) {
    return score === 1 ? "1 estrela" : `${score} estrelas`;
}

/* ---------------------------------------------------------
   Renderização do conteúdo
   --------------------------------------------------------- */
function renderTags(hashtags) {
    const tags = normalizeTags(hashtags);

    const items = tags.map(tag => {
        const fragment = elements.tagTemplate.content.cloneNode(true);
        fragment.querySelector('[data-field="tag"]').textContent = tag;
        return fragment;
    });

    elements.tags.replaceChildren(...items);
    elements.tags.hidden = items.length === 0;
}

function renderDates(content) {
    const created = parseDate(content.createdAt);
    const updated = parseDate(content.updatedAt);

    elements.created.closest("li").hidden = !created;

    if (created) setTime(elements.created, created, dateFormatter);

    /* Só mostra "Atualizado em" se houve alteração depois da criação */
    const wasUpdated =
        updated && (!created || updated.getTime() - created.getTime() > 1000);

    elements.updatedItem.hidden = !wasUpdated;

    if (wasUpdated) setTime(elements.updated, updated, dateTimeFormatter);
}

function renderContent(content, isOwner) {
    const title = content.title?.trim() || "Sem título";

    elements.title.textContent = title;
    elements.author.textContent =
        content.ownerName?.trim() || "autor não informado";
    elements.body.textContent =
        typeof content.body === "string" ? content.body : "";

    document.title = `${title} | ${SITE_NAME}`;

    renderDates(content);
    renderTags(content.hashtags);

    const hasVersion =
        content.version != null && String(content.version).trim() !== "";

    elements.versionItem.hidden = !hasVersion;

    if (hasVersion) elements.version.textContent = String(content.version);

    /* Aviso de rascunho: só aparece se a API marcar como não publicado */
    const isDraft = content.published === false;
    const badge = elements.statusWrapper.querySelector(".content-status");

    badge.textContent = isOwner
        ? "Rascunho: só você pode ver"
        : "Rascunho: conteúdo não publicado";
    elements.statusWrapper.hidden = !isDraft;
}

function renderActions(content, isOwner) {
    resetActions();

    if (!isOwner) {
        elements.footer.hidden = true;
        return;
    }

    const id = encodeURIComponent(String(content.id));

    elements.edit.href = `${EDIT_PAGE}?id=${id}`;
    elements.history.href = `${HISTORY_PAGE}?id=${id}`;

    elements.edit.hidden = false;
    elements.history.hidden = false;
    elements.deleteButton.hidden = false;
    elements.footer.hidden = false;
}

function resetActions() {
    elements.edit.hidden = true;
    elements.history.hidden = true;
    elements.deleteButton.hidden = true;
    elements.deleteConfirm.hidden = true;
    elements.actionError.hidden = true;
    elements.actionError.textContent = "";
}

/* ---------------------------------------------------------
   Curtidas
   --------------------------------------------------------- */
function updateLikeButtonUI() {
    if (!elements.likeButton) return;

    elements.likeButton.setAttribute("aria-pressed", state.isLiked ? "true" : "false");
    elements.likeButton.setAttribute(
        "aria-label",
        state.isLiked ? "Descurtir conteúdo" : "Curtir conteúdo"
    );
    elements.likeButton.classList.toggle("is-liked", state.isLiked);

    if (elements.likeLabel) {
        elements.likeLabel.textContent = state.isLiked ? "Descurtir" : "Curtir";
    }
}

function setLikeLoading(isLoading) {
    state.isLiking = isLoading;

    if (!elements.likeButton) return;

    elements.likeButton.disabled = isLoading;
    elements.likeButton.setAttribute("aria-busy", isLoading ? "true" : "false");
    elements.likeButton.classList.toggle("is-loading", isLoading);
}

function showLikeError(message) {
    if (!elements.likeError) return;

    elements.likeError.textContent = message;
    elements.likeError.hidden = false;
}

function clearLikeError() {
    if (!elements.likeError) return;

    elements.likeError.textContent = "";
    elements.likeError.hidden = true;
}

function getLikeErrorMessage(error) {
    switch (error?.status) {
        case 401:
        case 403:
            return "Você precisa estar autenticado para curtir este conteúdo.";
        case 404:
            return "Este conteúdo não foi encontrado.";
        default:
            return "Não foi possível atualizar a curtida. Tente novamente.";
    }
}

async function handleLikeClick() {
    if (!state.id || state.isLiking) return;

    const path = `${INTERACTIONS_ENDPOINT}/${encodeURIComponent(state.id)}/likes`;

    setLikeLoading(true);
    clearLikeError();

    try {
        if (state.isLiked) {
            await apiClient.delete(path);
            state.isLiked = false;
        } else {
            await apiClient.post(path);
            state.isLiked = true;
        }

        updateLikeButtonUI();
    } catch (error) {
        showLikeError(getLikeErrorMessage(error));
    } finally {
        setLikeLoading(false);
    }
}

/* ---------------------------------------------------------
   Avaliações
   --------------------------------------------------------- */
function calculateRatingStats(ratings) {
    const validScores = ratings
        .map(item => Number(item?.score))
        .filter(isValidScore);

    const count = ratings.length;
    const average =
        validScores.length > 0
            ? validScores.reduce((sum, score) => sum + score, 0) / validScores.length
            : 0;

    return { count, average };
}

function findUserRating(ratings, currentUserId) {
    if (!currentUserId) return null;

    return (
        ratings.find(
            item =>
                item &&
                item.evaluatorId != null &&
                String(item.evaluatorId) === currentUserId
        ) || null
    );
}

function renderRatingSummary() {
    if (!elements.ratingSummary) return;

    const { count, average } = calculateRatingStats(state.ratings);

    if (elements.ratingAverage) {
        elements.ratingAverage.textContent =
            count > 0 ? `Média: ${averageFormatter.format(average)} / 5` : "Sem avaliações";
    }

    if (elements.ratingCount) {
        elements.ratingCount.textContent =
            count === 1 ? "(1 avaliação)" : `(${count} avaliações)`;
    }

    elements.ratingSummary.hidden = false;
}

function renderStarSelection() {
    const score = state.selectedScore;

    for (const button of elements.starButtons) {
        const buttonScore = Number.parseInt(button.dataset.score, 10);
        const isSelected = score !== null && buttonScore <= score;
        const isExact = score !== null && buttonScore === score;

        button.classList.toggle("is-selected", isSelected);
        button.setAttribute("aria-pressed", isExact ? "true" : "false");
    }

    if (elements.selectedRating) {
        elements.selectedRating.textContent =
            score !== null
                ? `Nota selecionada: ${formatScoreLabel(score)}`
                : "Selecione uma nota de 1 a 5 estrelas.";
    }

    if (elements.submitRatingButton) {
        elements.submitRatingButton.disabled =
            state.isSubmittingRating || !isValidScore(score);
        elements.submitRatingButton.textContent = state.isSubmittingRating
            ? "Enviando…"
            : state.userRating
                ? "Atualizar avaliação"
                : "Enviar avaliação";
    }
}

function renderUserRatingStatus() {
    if (!elements.userRatingMessage) return;

    if (state.isOwner || !state.userRating) {
        elements.userRatingMessage.textContent = "";
        elements.userRatingMessage.hidden = true;
        return;
    }

    const score = Number(state.userRating.score);

    elements.userRatingMessage.textContent = isValidScore(score)
        ? `Você já avaliou este conteúdo com ${formatScoreLabel(score)}.`
        : "Você já avaliou este conteúdo.";
    elements.userRatingMessage.hidden = false;
}

function renderRatingAccess() {
    if (state.isOwner) {
        if (elements.ownerRatingNotice) {
            elements.ownerRatingNotice.textContent =
                "Você não pode avaliar seu próprio conteúdo.";
            elements.ownerRatingNotice.hidden = false;
        }

        if (elements.ratingForm) elements.ratingForm.hidden = true;
        if (elements.userRatingMessage) elements.userRatingMessage.hidden = true;
        return;
    }

    if (elements.ownerRatingNotice) elements.ownerRatingNotice.hidden = true;
    if (elements.ratingForm) elements.ratingForm.hidden = false;
}

function showRatingError(message) {
    if (!elements.ratingError) return;

    elements.ratingError.textContent = message;
    elements.ratingError.hidden = false;
}

function clearRatingError() {
    if (!elements.ratingError) return;

    elements.ratingError.textContent = "";
    elements.ratingError.hidden = true;
}

function setRatingSubmitting(isSubmitting) {
    state.isSubmittingRating = isSubmitting;

    for (const button of elements.starButtons) {
        button.disabled = isSubmitting;
    }

    renderStarSelection();
}

function getRatingErrorMessage(error) {
    switch (error?.status) {
        case 400:
            return "Nota inválida. Escolha uma nota inteira entre 1 e 5.";
        case 401:
            return "Você precisa entrar na sua conta para avaliar este conteúdo.";
        case 403:
            return "Você não tem permissão para avaliar este conteúdo.";
        case 404:
            return "Este conteúdo não foi encontrado.";
        default:
            return "Não foi possível enviar sua avaliação. Tente novamente.";
    }
}

function applyRatings(ratings) {
    state.ratings = ratings;
    state.userRating = findUserRating(ratings, state.currentUserId);

    if (state.userRating && isValidScore(Number(state.userRating.score))) {
        state.selectedScore = Number(state.userRating.score);
    }

    renderRatingSummary();
    renderRatingAccess();
    renderUserRatingStatus();
    renderStarSelection();
}

async function loadRatings(requestId) {
    try {
        const ratings = await fetchRatings(state.id);

        if (requestId !== state.requestId) return;

        clearRatingError();
        applyRatings(ratings);
    } catch {
        if (requestId !== state.requestId) return;

        renderRatingAccess();
        renderStarSelection();
        showRatingError("Não foi possível carregar as avaliações no momento.");
    }
}

function handleSelectStar(score) {
    if (state.isSubmittingRating || state.isOwner) return;
    if (!isValidScore(score)) return;

    state.selectedScore = score;
    clearRatingError();
    renderStarSelection();
}

async function handleSubmitRating() {
    if (!state.id || state.isSubmittingRating || state.isOwner) return;

    const score = state.selectedScore;

    if (!isValidScore(score)) {
        showRatingError("Selecione uma nota inteira entre 1 e 5 estrelas.");
        return;
    }

    const path = `${INTERACTIONS_ENDPOINT}/${encodeURIComponent(state.id)}/ratings`;
    const isUpdate = Boolean(state.userRating);

    setRatingSubmitting(true);
    clearRatingError();

    try {
        const savedRating = isUpdate
            ? await apiClient.put(path, { score })
            : await apiClient.post(path, { score });

        /* Recarrega a lista oficial para manter média e contagem sincronizadas;
           se a consulta falhar, atualiza localmente sem perder os dados da tela. */
        try {
            const refreshedRatings = await fetchRatings(state.id);
            applyRatings(refreshedRatings);
        } catch {
            const updatedEntry =
                savedRating && typeof savedRating === "object"
                    ? savedRating
                    : {
                        ...(state.userRating || {}),
                        score,
                        evaluatorId: state.currentUserId,
                        contentId: state.id
                    };

            const nextRatings = isUpdate
                ? state.ratings.map(item =>
                    String(item?.evaluatorId) === state.currentUserId
                        ? updatedEntry
                        : item
                )
                : [...state.ratings, updatedEntry];

            applyRatings(nextRatings);
        }
    } catch (error) {
        showRatingError(getRatingErrorMessage(error));
    } finally {
        setRatingSubmitting(false);
    }
}

function initInteractionsSection() {
    if (!elements.interactionsSection) return;

    state.isLiked = false;
    state.isLiking = false;
    state.ratings = [];
    state.userRating = null;
    state.selectedScore = null;
    state.isSubmittingRating = false;

    clearLikeError();
    clearRatingError();
    updateLikeButtonUI();
    renderRatingAccess();
    renderStarSelection();

    elements.interactionsSection.hidden = false;
}

/* ---------------------------------------------------------
   Carregamento
   --------------------------------------------------------- */
async function loadContent() {
    const requestId = ++state.requestId;

    showState("loading");

    let content;

    try {
        content = await fetchContent(state.id);
    } catch (error) {
        if (requestId !== state.requestId) return;

        /* Inexistente (404) ou sem acesso (403) */
        if (error?.status === 404 || error?.status === 403) {
            showNotFound();
        } else {
            showError(error);
        }

        return;
    }

    const currentUserId = await resolveCurrentUserId();

    if (requestId !== state.requestId) return;

    const isOwner = shouldShowOwnerActions(content, currentUserId);

    state.currentUserId = currentUserId;
    state.isOwner = isOwner;

    renderContent(content, isOwner);
    renderActions(content, isOwner);
    initInteractionsSection();
    showState("article");

    await loadRatings(requestId);
}

/* ---------------------------------------------------------
   Exclusão
   --------------------------------------------------------- */
function showActionError(message) {
    elements.actionError.textContent = message;
    elements.actionError.hidden = false;
}

function getDeleteErrorMessage(error) {
    switch (error?.status) {
        case 401:
            return "Sua sessão expirou. Entre novamente para excluir.";
        case 403:
            return "Você não tem permissão para excluir este conteúdo.";
        case 404:
            return "Este conteúdo já foi removido.";
        default:
            return "Não foi possível excluir o conteúdo. Tente novamente.";
    }
}

function setDeleting(isDeleting) {
    state.isDeleting = isDeleting;

    elements.deleteConfirmButton.disabled = isDeleting;
    elements.deleteCancel.disabled = isDeleting;
    elements.deleteConfirmButton.textContent = isDeleting
        ? "Excluindo…"
        : "Excluir definitivamente";
}

function openDeleteConfirm() {
    elements.actionError.hidden = true;
    elements.deleteConfirm.hidden = false;
    elements.deleteCancel.focus();
}

function closeDeleteConfirm() {
    elements.deleteConfirm.hidden = true;
    elements.deleteButton.focus();
}

async function deleteContent() {
    if (state.isDeleting) return;

    /* Sem usuário identificado não há como enviar o X-User-Id exigido */
    if (!state.currentUserId) {
        elements.deleteConfirm.hidden = true;
        showActionError("Não foi possível identificar sua conta. Entre novamente.");
        return;
    }

    setDeleting(true);

    try {
        /* X-User-Id é exigido pelo contrato. A autenticação (JWT)
           continua sendo responsabilidade do cliente HTTP compartilhado. */
        await apiClient.delete(
            `${ENDPOINT}/${encodeURIComponent(state.id)}`,
            { headers: { "X-User-Id": state.currentUserId } }
        );
    } catch (error) {
        setDeleting(false);
        elements.deleteConfirm.hidden = true;
        showActionError(getDeleteErrorMessage(error));
        elements.deleteButton.focus();
        return;
    }

    /* 204 No Content: volta para a exploração */
    window.location.assign(EXPLORE_PAGE);
}

/* ---------------------------------------------------------
   Eventos
   --------------------------------------------------------- */
elements.likeButton?.addEventListener("click", handleLikeClick);

elements.starsGroup?.addEventListener("click", event => {
    const button = event.target.closest('button[data-action="select-rating"]');

    if (!button || button.disabled) return;

    const score = Number.parseInt(button.dataset.score, 10);
    handleSelectStar(score);
});

elements.submitRatingButton?.addEventListener("click", handleSubmitRating);

elements.deleteButton.addEventListener("click", openDeleteConfirm);
elements.deleteCancel.addEventListener("click", closeDeleteConfirm);
elements.deleteConfirmButton.addEventListener("click", deleteContent);

elements.deleteConfirm.addEventListener("keydown", event => {
    if (event.key === "Escape" && !state.isDeleting) {
        closeDeleteConfirm();
    }
});

elements.retry.addEventListener("click", loadContent);

/* ---------------------------------------------------------
   Início
   --------------------------------------------------------- */
state.id = getContentId();

if (state.id) {
    loadContent();
} else {
    /* ID ausente ou em formato inválido: nem chega a consultar a API */
    showNotFound();
}