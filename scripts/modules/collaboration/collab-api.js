/* Chamadas e utilitários de colaboração. Permissões são validadas pelo backend. */
import { get, post, patch, del } from "../../core/api-client.js";
import { ensureCurrentUserId } from "../../core/session.js";

export const STATUS = {
    PENDENTE: ["Pendente", "pill--wait"], ACEITO: ["Aceito", "pill--ok"], RECUSADO: ["Recusado", "pill--no"], CANCELADO: ["Cancelado", "pill--off"]
};

async function asUser() {
    const id = await ensureCurrentUserId();
    if (!id) throw new Error("Não foi possível identificar o usuário logado. Entre novamente.");
    return { headers: { "X-User-Id": id } };
}

export const received = async () => get("/api/collaborations/invites/received", await asUser());
export const respond = async (id, action) => patch(`/api/collaborations/invites/${id}/${action}`, undefined, await asUser());
export const cancel = async (id) => patch(`/api/collaborations/invites/${id}/cancel`, undefined, await asUser());
export const invite = async (contentId, recipientId) =>
    post(`/api/collaborations/invites?contentId=${encodeURIComponent(contentId)}&recipientId=${encodeURIComponent(recipientId)}`, undefined, await asUser());
export const collaborators = (contentId) => get(`/api/collaborations/contents/${contentId}/collaborators`);
export const removeCollaborator = async (contentId, userId) => del(`/api/collaborations/contents/${contentId}/collaborators/${userId}`, await asUser());

/* Registro local de convites enviados (não existe listagem na API). */
const key = (uid) => `devacademy_sent_invites_${uid}`;
export async function sentLog() {
    const uid = await ensureCurrentUserId();
    try { return JSON.parse(localStorage.getItem(key(uid)) || "[]"); } catch { return []; }
}
export async function saveSent(list) {
    const uid = await ensureCurrentUserId();
    try { localStorage.setItem(key(uid), JSON.stringify(list.slice(0, 200))); } catch { /* sem espaço */ }
}
export async function logInvite(inv) {
    const list = (await sentLog()).filter((i) => i.id !== inv.id);
    await saveSent([inv, ...list]);
}
