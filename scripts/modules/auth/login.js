import { post } from "../../core/api-client.js";
import { saveToken } from "../../core/storage.js";
import { clearCurrentUserId } from "../../core/session.js";
import { showFormMessage } from "../../components/form-message.js";

const form = document.querySelector("#login-form");
const emailInput = document.querySelector("#login-email");
const passwordInput = document.querySelector("#login-password");
const submitButton = document.querySelector("#login-submit");
const submitLabel = document.querySelector("#login-submit-label");
const spinner = document.querySelector("#login-spinner");
const messageArea = document.querySelector("#login-message");

let isSubmitting = false;

function setLoading(isLoading) {
    isSubmitting = isLoading;
    submitButton.disabled = isLoading;
    submitButton.classList.toggle("is-loading", isLoading);
    submitLabel.textContent = isLoading ? "Entrando..." : "Entrar";
    spinner.hidden = !isLoading;
}

function showMessage(message, type = "error") {
    showFormMessage(messageArea, message, type);
}

function getErrorMessage(error) {
    if (error?.status === 401) {
        return typeof error.message === "string" && error.message.trim()
            ? error.message
            : "Email ou senha inválidos.";
    }

    if (error?.status === 0 || error?.name === "TypeError") {
        return "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.";
    }

    return "Não foi possível entrar. Tente novamente.";
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (isSubmitting) return;

    const email = emailInput.value.trim();
    const senha = passwordInput.value;

    if (!email || !senha) {
        showMessage("Informe seu email e sua senha.");
        return;
    }

    setLoading(true);

    try {
        const response = await post("/api/auth/login", {
            email,
            senha
        });

        if (typeof response?.token !== "string" || !response.token.trim()) {
            showMessage("O servidor não retornou um token válido. Tente novamente.");
            return;
        }

        if (
            response?.userId === undefined ||
            response?.userId === null ||
            Number.isNaN(Number(response.userId))
        ) {
            showMessage("O servidor não retornou o identificador do usuário. Tente novamente.");
            return;
        }

        saveToken(response.token);
        // O endpoint de login atual não retorna userId; evita reutilizar ID antigo.
        clearCurrentUserId();

        const appRoot = new URL("../../../", import.meta.url);
        const fallback = new URL("pages/contents/explore/index.html", appRoot);
        const requested = new URLSearchParams(window.location.search).get("returnTo");
        let destination = fallback;

        if (requested) {
            try {
                const candidate = new URL(requested, window.location.origin);
                if (
                    candidate.origin === window.location.origin &&
                    candidate.pathname.startsWith(appRoot.pathname) &&
                    !candidate.pathname.endsWith("/pages/auth/login.html")
                ) {
                    destination = candidate;
                }
            } catch {
                // Ignora returnTo inválido e usa Explorar.
            }
        }

        window.location.replace(destination.href);
    } catch (error) {
        showMessage(getErrorMessage(error));
    } finally {
        setLoading(false);
    }
});