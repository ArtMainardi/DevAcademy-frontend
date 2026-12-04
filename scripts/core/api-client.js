
/*
 * Cliente HTTP central da aplicação.
 *
 * Responsabilidades:
 * - Centralizar as requisições HTTP com fetch.
 * - Configurar os cabeçalhos das requisições.
 * - Adicionar o token JWT nas rotas protegidas.
 * - Tratar respostas JSON, respostas sem corpo e erros HTTP.
 *
 * Não realiza autenticação, autorização ou redirecionamentos.
 */

import { API_BASE_URL } from "../config/api-config.js";
import { getToken, removeToken } from "./storage.js";

/* =========================================================
   1. CONFIGURAÇÃO
   ========================================================= */

// Endpoints públicos que não recebem Authorization.
const PUBLIC_ENDPOINTS = new Set([
    "POST /api/users",
    "POST /api/auth/login"
]);

/* =========================================================
   2. ERRO DA API
   ========================================================= */

export class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

/* =========================================================
   3. UTILITÁRIOS INTERNOS
   ========================================================= */

function normalizePath(path) {
    const pathname = new URL(path, API_BASE_URL).pathname;
    return pathname.replace(/\/+$/, "") || "/";
}

function isPublicEndpoint(method, path) {
    const normalizedMethod = method.toUpperCase();
    const normalizedPath = normalizePath(path);

    return PUBLIC_ENDPOINTS.has(
        `${normalizedMethod} ${normalizedPath}`
    );
}

function buildUrl(path, query) {
    const url = new URL(
        path,
        `${API_BASE_URL.replace(/\/+$/, "")}/`
    );

    if (!query) {
        return url.toString();
    }

    const params = query instanceof URLSearchParams
        ? query
        : new URLSearchParams();

    if (!(query instanceof URLSearchParams)) {
        for (const [key, value] of Object.entries(query)) {
            if (value === undefined || value === null) {
                continue;
            }

            if (Array.isArray(value)) {
                for (const item of value) {
                    params.append(key, String(item));
                }
            } else {
                params.append(key, String(value));
            }
        }
    }

    params.forEach((value, key) => {
        url.searchParams.append(key, value);
    });

    return url.toString();
}

async function parseResponse(response) {
    if (response.status === 204) {
        return null;
    }

    const text = await response.text();

    if (!text.trim()) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}

function extractErrorMessage(data) {
    if (!data || typeof data !== "object") {
        return null;
    }

    const fields = [
        data.detail,
        data.message,
        data.title
    ];

    for (const value of fields) {
        if (typeof value === "string" && value.trim()) {
            return value.trim();
        }
    }

    return null;
}

function createHttpError(response, data) {
    const message = extractErrorMessage(data);

    return new ApiError(
        message || `A API retornou um erro HTTP ${response.status}.`,
        response.status
    );
}

/* =========================================================
   4. CLIENTE HTTP CENTRAL
   ========================================================= */

export async function request(
    method,
    path,
    {
        query,
        body,
        headers = {}
    } = {}
) {
    const normalizedMethod = method.toUpperCase();
    const url = buildUrl(path, query);

    const requestHeaders = new Headers(headers);
    const hasBody = body !== undefined && body !== null;

    if (hasBody) {
        requestHeaders.set(
            "Content-Type",
            "application/json"
        );
    }

    // Adiciona JWT automaticamente nas rotas protegidas.
    if (!isPublicEndpoint(normalizedMethod, path)) {
        const token = getToken();

        if (token) {
            requestHeaders.set(
                "Authorization",
                `Bearer ${token}`
            );
        }
    } else {
        requestHeaders.delete("Authorization");
    }

    let response;

    try {
        response = await fetch(url, {
            method: normalizedMethod,
            headers: requestHeaders,
            body: hasBody
                ? JSON.stringify(body)
                : undefined
        });
    } catch {
        throw new Error(
            "Não foi possível conectar à API. Verifique sua conexão e tente novamente."
        );
    }

    let data;

    try {
        data = await parseResponse(response);
    } catch {
        throw new Error(
            "Não foi possível interpretar a resposta da API."
        );
    }

    if (!response.ok) {
        // Token expirado/inválido em rota protegida: encerra a sessão.
        if (response.status === 401 && !isPublicEndpoint(normalizedMethod, path)) {
            try { removeToken(); sessionStorage.clear(); } catch { /* ignora */ }
            const here = `${location.pathname}${location.search}`;
            if (!location.pathname.endsWith("login.html")) {
                const login = new URL("pages/auth/login.html", new URL("../../", import.meta.url));
                login.searchParams.set("returnTo", here);
                login.searchParams.set("expired", "1");
                location.replace(login.href);
            }
        }
        throw createHttpError(response, data);
    }

    return data;
}

/* =========================================================
   5. MÉTODOS HTTP
   ========================================================= */

export function get(path, options = {}) {
    return request("GET", path, options);
}

export function post(path, body, options = {}) {
    return request("POST", path, {
        ...options,
        body
    });
}

export function put(path, body, options = {}) {
    return request("PUT", path, {
        ...options,
        body
    });
}

export function patch(path, body, options = {}) {
    return request("PATCH", path, {
        ...options,
        body
    });
}

export function del(path, options = {}) {
    return request("DELETE", path, options);
}

/* =========================================================
   6. FACHADA COMPATÍVEL COM OS MÓDULOS DO FRONTEND
   ========================================================= */

// Mantém compatibilidade com imports nomeados e com módulos
// que utilizam apiClient.get(), apiClient.post() etc.
export const apiClient = Object.freeze({
    request,
    get,
    post,
    put,
    patch,
    delete: del,
    del
});