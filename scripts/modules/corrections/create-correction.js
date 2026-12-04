import { getAuthenticatedUserId, ensureCurrentUserId } from '../../core/auth.js';
import { post } from '../../core/api-client.js';
import { toast } from '../../core/ui.js';

/**
 * INTEGRAÇÃO COM BACKEND PENDENTE DE CONFIRMAÇÃO
 * ---------------------------------------------------------------------------
 * Os endpoints, métodos HTTP, parâmetros e DTOs do módulo de Solicitações de
 * Correção ainda não foram definidos na documentação da API.
 *
 * Por esse motivo:
 * - Nenhum endpoint, método HTTP ou payload foi inventado neste arquivo.
 * - A função `submitCorrectionRequest` está isolada e documentada como pendente.
 * - Assim que o contrato real do backend for confirmado, importe `httpClient`
 *   de `../../core/http.js` e conecte o endpoint e o DTO reais em
 *   `submitCorrectionRequest`.
 *
 * Dependência de autenticação:
 * - O usuário autenticado é obtido exclusivamente via `getAuthenticatedUserId()`
 *   de `scripts/core/auth.js`, sem decodificar JWT nem usar ID fixo.
 */

const elements = {
    page: document.querySelector('[data-create-correction-page]'),
    errorBox: document.querySelector('[data-correction-error]'),
    errorText: document.querySelector('[data-correction-error-text]'),
    successBox: document.querySelector('[data-correction-success]'),
    successText: document.querySelector('[data-correction-success-text]'),
    loadingBox: document.querySelector('[data-correction-loading]'),
    loadingText: document.querySelector('[data-correction-loading-text]'),
    contentSummary: document.querySelector('[data-content-summary]'),
    contentTitle: document.querySelector('[data-content-title]'),
    form: document.querySelector('[data-correction-form]'),
    contentIdField: document.querySelector('[data-field-content-id]'),
    contentIdError: document.querySelector('[data-error-content-id]'),
    problemField: document.querySelector('[data-field-problem]'),
    problemError: document.querySelector('[data-error-problem]'),
    justificationField: document.querySelector('[data-field-justification]'),
    justificationError: document.querySelector('[data-error-justification]'),
    submitButton: document.querySelector('[data-submit-correction]')
};

const state = {
    userId: null,
    initialContentId: '',
    isSubmitting: false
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

function getContentContextFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const contentId = (params.get('contentId') || '').trim();
    const contentTitle = (params.get('contentTitle') || '').trim();

    return { contentId, contentTitle };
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

function setLoading(isLoading, message = 'Enviando solicitação de correção...') {
    state.isSubmitting = isLoading;

    if (elements.loadingBox) {
        elements.loadingBox.hidden = !isLoading;
    }

    if (elements.loadingText && isLoading) {
        elements.loadingText.textContent = message;
    }

    const fields = [
        elements.contentIdField,
        elements.problemField,
        elements.justificationField,
        elements.submitButton
    ];

    for (const field of fields) {
        if (field) {
            field.disabled = isLoading;
        }
    }

    if (elements.submitButton) {
        elements.submitButton.textContent = isLoading
            ? 'Enviando...'
            : 'Enviar solicitação';
    }
}

function setFieldError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;

    if (message) {
        inputEl.setAttribute('aria-invalid', 'true');
        errorEl.textContent = message;
        errorEl.hidden = false;
    } else {
        inputEl.removeAttribute('aria-invalid');
        errorEl.textContent = '';
        errorEl.hidden = true;
    }
}

function clearAllFieldErrors() {
    setFieldError(elements.contentIdField, elements.contentIdError, '');
    setFieldError(elements.problemField, elements.problemError, '');
    setFieldError(elements.justificationField, elements.justificationError, '');
}

function validateForm() {
    clearAllFieldErrors();

    const contentId = (elements.contentIdField?.value || '').trim();
    const problemDescription = (elements.problemField?.value || '').trim();
    const justification = (elements.justificationField?.value || '').trim();

    let firstInvalidField = null;

    if (!contentId) {
        setFieldError(
            elements.contentIdField,
            elements.contentIdError,
            'Informe a identificação do conteúdo.'
        );
        firstInvalidField = firstInvalidField || elements.contentIdField;
    }

    if (!problemDescription) {
        setFieldError(
            elements.problemField,
            elements.problemError,
            'Descreva o problema encontrado no conteúdo.'
        );
        firstInvalidField = firstInvalidField || elements.problemField;
    }

    if (!justification) {
        setFieldError(
            elements.justificationField,
            elements.justificationError,
            'Informe a justificativa da solicitação.'
        );
        firstInvalidField = firstInvalidField || elements.justificationField;
    }

    if (firstInvalidField) {
        firstInvalidField.focus();
        return null;
    }

    return {
        contentId,
        problemDescription,
        justification
    };
}

/**
 * Integração pendente com o backend.
 * Substituir pelo contrato real (endpoint, método HTTP e DTO) assim que
 * a documentação da API de Solicitações de Correção for confirmada.
 */
async function submitCorrectionRequest(formData, _userId) {
    /* O contrato tem um único campo "description": problema + justificativa. */
    const description = `${formData.problemDescription}\n\nJustificativa: ${formData.justification}`;
    return post('/api/corrections', {
        contentId: Number(formData.contentId),
        description
    });
}

function resetFormAfterSuccess() {
    if (elements.problemField) elements.problemField.value = '';
    if (elements.justificationField) elements.justificationField.value = '';

    if (elements.contentIdField) {
        elements.contentIdField.value = state.initialContentId;
    }

    clearAllFieldErrors();
}

async function handleSubmit(event) {
    event.preventDefault();

    if (state.isSubmitting) {
        return;
    }

    hideFeedback();

    if (!state.userId) {
        showError(
            'Não foi possível identificar o usuário autenticado. Faça login novamente para enviar uma solicitação de correção.'
        );
        return;
    }

    const validatedData = validateForm();
    if (!validatedData) {
        return;
    }

    setLoading(true, 'Enviando solicitação de correção...');

    try {
        await submitCorrectionRequest(validatedData, state.userId);
        resetFormAfterSuccess();
        showSuccess('Solicitação de correção enviada com sucesso.');
        toast('Solicitação enviada ao autor do conteúdo.');
    } catch (error) {
        const message =
            error instanceof Error && error.message
                ? error.message
                : 'Não foi possível enviar a solicitação de correção.';
        showError(message);
    } finally {
        setLoading(false);
    }
}

function bindFieldValidationListeners() {
    if (elements.contentIdField) {
        elements.contentIdField.addEventListener('input', () => {
            if (elements.contentIdField.value.trim()) {
                setFieldError(elements.contentIdField, elements.contentIdError, '');
            }
        });
    }

    if (elements.problemField) {
        elements.problemField.addEventListener('input', () => {
            if (elements.problemField.value.trim()) {
                setFieldError(elements.problemField, elements.problemError, '');
            }
        });
    }

    if (elements.justificationField) {
        elements.justificationField.addEventListener('input', () => {
            if (elements.justificationField.value.trim()) {
                setFieldError(elements.justificationField, elements.justificationError, '');
            }
        });
    }
}

export async function initCreateCorrectionPage() {
    if (!elements.page || !elements.form) {
        return;
    }

    const { contentId, contentTitle } = getContentContextFromUrl();
    if (contentId && elements.contentIdField) {
        state.initialContentId = contentId;
        elements.contentIdField.value = contentId;
    }

    if (contentTitle && elements.contentSummary && elements.contentTitle) {
        elements.contentTitle.textContent = contentTitle;
        elements.contentSummary.hidden = false;
    }

    bindFieldValidationListeners();
    elements.form.addEventListener('submit', handleSubmit);

    state.userId = getTrustedUserId();
    if (!state.userId) {
        const id = await ensureCurrentUserId().catch(() => null);
        state.userId = id ? String(id) : null;
    }

    if (!state.userId) {
        showError(
            'Não foi possível identificar o usuário autenticado. Faça login novamente para solicitar uma correção.'
        );
        if (elements.submitButton) {
            elements.submitButton.disabled = true;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initCreateCorrectionPage();
});