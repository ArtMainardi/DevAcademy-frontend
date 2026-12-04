
import { post } from "../../core/api-client.js";
import { saveToken, removeToken } from "../../core/storage.js";
import {
    setCurrentUserId,
    clearCurrentUserId,
    resolveCurrentUser
} from "../../core/session.js";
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

        if (
            typeof response?.token !== "string" ||
            !response.token.trim()
        ) {
            showMessage(
                "O servidor não retornou um token válido. Tente novamente."
            );
            return;
        }

        // 1) Salva o token. 2) Descobre o ID: resposta do login ou, se ausente, pelo e-mail do JWT.
        try {
            saveToken(response.token);
            let userId = response?.userId ?? response?.id ?? response?.user?.id;
            if (userId !== undefined && userId !== null && /^[1-9]\d*$/.test(String(userId))) {
                setCurrentUserId(userId);
            } else {
                const user = await resolveCurrentUser(response.token);
                if (!user) {
                    throw new Error("Não foi possível identificar sua conta. Tente novamente.");
                }
            }
        } catch (error) {
            try { removeToken(); } catch { /* preserva o erro original */ }
            clearCurrentUserId();
            throw error;
        }

        // Após o login, direciona para Explorar conteúdos.
        const appRoot = new URL("../../../", import.meta.url);
        let destination = new URL("pages/contents/explore/index.html", appRoot);
        const returnTo = new URLSearchParams(location.search).get("returnTo");
        if (returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") && !returnTo.includes("login.html")) {
            destination = new URL(returnTo, location.origin);
        }

        window.location.replace(destination.href);
        return;

    } catch (error) {
        showMessage(error?.status ? getErrorMessage(error) : (error?.message || getErrorMessage(error)));
    } finally {
        setLoading(false);
    }
});
if (new URLSearchParams(location.search).get("expired") === "1") {
    showMessage("Sua sessão expirou. Entre novamente para continuar.", "error");
}
