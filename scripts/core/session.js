/*
 * Dados da sessão (ID e e-mail do usuário autenticado).
 *
 * O login documentado retorna apenas o JWT. Para descobrir o ID do usuário
 * sem inventar valores, este módulo:
 *   1) usa userId/id da resposta de login, se o backend já fornecer;
 *   2) lê o e-mail (claim "sub") do JWT e procura, via GET /api/users/{id},
 *      o usuário cujo e-mail confere EXATAMENTE com o do token.
 * Quando o backend passar a devolver userId no login, o passo 2 deixa de ser usado.
 */
import { API_BASE_URL } from "../config/api-config.js";
import { getToken } from "./storage.js";

const USER_ID_KEY = "devacademy_current_user_id";
const USER_KEY = "devacademy_current_user";

export function getCurrentUserId() {
    try {
        const value = sessionStorage.getItem(USER_ID_KEY);
        return value && value.trim() ? value.trim() : null;
    } catch { return null; }
}

export function setCurrentUserId(userId) {
    if (userId === null || userId === undefined || String(userId).trim() === "") {
        clearCurrentUserId();
        return;
    }
    try { sessionStorage.setItem(USER_ID_KEY, String(userId).trim()); }
    catch { throw new Error("Não foi possível salvar o identificador da sessão."); }
}

export function getCurrentUser() {
    try { return JSON.parse(sessionStorage.getItem(USER_KEY) || "null"); }
    catch { return null; }
}

export function setCurrentUser(user) {
    try { sessionStorage.setItem(USER_KEY, JSON.stringify(user)); } catch { /* ignora */ }
}

export function clearCurrentUserId() {
    try {
        sessionStorage.removeItem(USER_ID_KEY);
        sessionStorage.removeItem(USER_KEY);
    } catch { /* não deve impedir o logout */ }
}

export function parseJwt(token = getToken()) {
    try {
        const part = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const json = decodeURIComponent(atob(part).split("").map(
            (c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0")).join(""));
        return JSON.parse(json);
    } catch { return null; }
}

async function fetchUser(id, token) {
    try {
        const res = await fetch(`${API_BASE_URL.replace(/\/+$/, "")}/api/users/${id}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (res.status === 404) return { missing: true };
        if (!res.ok) return null;
        return await res.json();
    } catch { return null; }
}

/** Descobre o usuário autenticado pelo e-mail do token. */
export async function resolveCurrentUser(token = getToken()) {
    const claims = parseJwt(token) || {};
    const direct = claims.userId ?? claims.uid ?? claims.id;
    if (direct && /^[1-9]\d*$/.test(String(direct))) {
        const u = await fetchUser(direct, token);
        if (u && !u.missing) { setCurrentUserId(u.id); setCurrentUser(u); return u; }
    }
    const email = String(claims.sub || claims.email || "").toLowerCase();
    if (!email) return null;

    const BATCH = 8, LIMIT = 400;
    let misses = 0;
    for (let start = 1; start <= LIMIT; start += BATCH) {
        const ids = Array.from({ length: BATCH }, (_, i) => start + i);
        const users = await Promise.all(ids.map((id) => fetchUser(id, token)));
        for (const u of users) {
            if (u && !u.missing && String(u.email || "").toLowerCase() === email) {
                setCurrentUserId(u.id); setCurrentUser(u);
                return u;
            }
        }
        misses = users.every((u) => u && u.missing) ? misses + 1 : 0;
        if (misses >= 3) break; /* acabaram os IDs existentes */
    }
    return null;
}

/** Garante que o ID esteja disponível; retorna o ID ou null. */
export async function ensureCurrentUserId() {
    const known = getCurrentUserId();
    if (known) return known;
    const user = await resolveCurrentUser();
    return user ? String(user.id) : null;
}
