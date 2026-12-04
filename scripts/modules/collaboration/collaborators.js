import { collaborators, removeCollaborator, invite, logInvite } from "./collab-api.js";
import { get } from "../../core/api-client.js";
import { ensureCurrentUserId } from "../../core/session.js";
import { appUrl } from "../../core/app-shell.js";
import { avatarHtml, escapeHtml, formatDate, toast, confirmDialog } from "../../core/ui.js";

const contentId = new URLSearchParams(location.search).get("contentId");
const list = document.querySelector("#list");
const panel = document.querySelector("#invite-panel");
let content = null, userId = null, owner = false;

async function renderList() {
    try {
        const cs = await collaborators(contentId);
        document.querySelector("#count").textContent = cs.length;
        if (!cs.length) { list.innerHTML = `<p class="info-hint">Este documento ainda não tem colaboradores.</p>`; return; }
        list.innerHTML = "";
        for (const c of cs) {
            const row = document.createElement("div");
            row.className = "invite-card";
            row.innerHTML = `${avatarHtml(c.userName, "md")}<div class="invite-card__body"><div class="invite-card__title">
                <a href="${appUrl(`pages/profile/index.html?id=${c.userId}`)}" style="color:inherit">${escapeHtml(c.userName)}</a></div>
                <div class="invite-card__meta">${escapeHtml(c.userEmail)} · desde ${formatDate(c.joinedAt, false)}</div></div>
                ${owner ? `<button class="btn btn-secondary btn-sm" data-rm>Remover</button>` : ""}`;
            row.querySelector("[data-rm]")?.addEventListener("click", async (ev) => {
                if (!await confirmDialog({ title: "Remover colaborador?", message: `${c.userName} perderá o acesso de edição.`, confirmText: "Remover", danger: true })) return;
                ev.currentTarget.disabled = true;
                try { await removeCollaborator(contentId, c.userId); toast("Colaborador removido."); renderList(); }
                catch (e) { toast(e.message, "error"); ev.currentTarget.disabled = false; }
            });
            list.append(row);
        }
    } catch (e) { list.innerHTML = `<div class="alert alert-error">${escapeHtml(e.message)}</div>`; }
}

async function main() {
    if (!contentId) { list.innerHTML = `<div class="alert alert-error">Abra esta página a partir de um documento.</div>`; return; }
    userId = await ensureCurrentUserId();
    try { content = await get(`/api/contents/${contentId}`); } catch (e) { list.innerHTML = `<div class="alert alert-error">${escapeHtml(e.message)}</div>`; return; }
    owner = String(content.ownerId) === String(userId);
    document.querySelector("#doc-title").textContent = content.title;
    document.querySelector("#back").href = appUrl(`pages/contents/detail/index.html?id=${contentId}`);
    panel.hidden = !owner;
    renderList();
}

const preview = document.querySelector("#preview");
document.querySelector("#lookup")?.addEventListener("click", async () => {
    const rid = document.querySelector("#rid").value.trim();
    if (!/^[1-9]\d*$/.test(rid)) { toast("Informe um ID numérico válido.", "error"); return; }
    if (String(rid) === String(userId)) { toast("Você já é o proprietário deste documento.", "error"); return; }
    try {
        const u = await get(`/api/users/${rid}`);
        preview.innerHTML = `<div class="invite-card">${avatarHtml(u.name, "md")}<div class="invite-card__body"><div class="invite-card__title">${escapeHtml(u.name)}</div>
            <div class="invite-card__meta">${escapeHtml(u.email)}</div></div><button class="btn btn-primary" data-send>Enviar convite</button></div>`;
        preview.querySelector("[data-send]").addEventListener("click", async (ev) => {
            ev.currentTarget.disabled = true;
            try {
                const inv = await invite(contentId, u.id);
                await logInvite({ id: inv.id, contentId: inv.contentId, contentTitle: inv.contentTitle, recipientId: inv.recipientId, recipientName: inv.recipientName, sentAt: inv.sentAt, status: inv.status });
                toast(`Convite enviado para ${u.name}.`); preview.innerHTML = ""; document.querySelector("#rid").value = "";
            } catch (e) { toast(e.message, "error"); ev.currentTarget.disabled = false; }
        });
    } catch (e) { preview.innerHTML = ""; toast(e.status === 404 ? "Usuário não encontrado." : e.message, "error"); }
});
main();
