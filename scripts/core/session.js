/*
 * Dados mínimos da sessão.
 *
 * O login atual retorna somente o JWT; portanto, este módulo não
 * inventa nem tenta deduzir o userId. Ele fica null até que o backend
 * forneça o identificador por uma resposta autenticada confiável.
 */
const USER_ID_KEY = "devacademy_current_user_id";

export function getCurrentUserId() {
    try {
        const value = sessionStorage.getItem(USER_ID_KEY);
        return value && value.trim() ? value.trim() : null;
    } catch {
        return null;
    }
}

/* Chamar somente com ID retornado por resposta confiável do backend. */
export function setCurrentUserId(userId) {
    if (userId === null || userId === undefined || String(userId).trim() === "") {
        clearCurrentUserId();
        return;
    }

    try {
        sessionStorage.setItem(USER_ID_KEY, String(userId).trim());
    } catch {
        throw new Error("Não foi possível salvar o identificador da sessão.");
    }
}

export function clearCurrentUserId() {
    try {
        sessionStorage.removeItem(USER_ID_KEY);
    } catch {
        // A ausência do armazenamento não deve impedir o logout.
    }
}
