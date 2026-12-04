import { sentLog, saveSent, cancel, collaborators, STATUS } from "./collab-api.js";
import { appUrl } from "../../core/app-shell.js";
import { avatarHtml, escapeHtml, formatDate, toast, confirmDialog } from "../../core/ui.js";

const list = document.querySelector("#list");

async function load() {
    const log = await sentLog();
    if (!log.length) {
        list.innerHTML = `<div class="contents-state contents-state--empty"><p class="contents-state__title">Nenhum convite enviado neste navegador</p><p>Abra um documento seu e use “Gerenciar colaboradores” para convidar alguém.</p></div>`;
        return;
    }
    /* Convites pendentes viram ACEITO quando a pessoa aparece entre os colaboradores ativos. */
    const byContent = new Map();
    for (const inv of log.filter((i) => i.status === "PENDENTE")) {
        if (!byContent.has(inv.contentId)) byContent.set(inv.contentId, collaborators(inv.contentId).catch(() => null));
    }
    let changed = false;
    for (const inv of log) {
        if (inv.status !== "PENDENTE") continue;
        const cs = await byContent.get(inv.contentId);
        if (cs?.some((c) => String(c.userId) === String(inv.recipientId))) { inv.status = "ACEITO"; changed = true; }
    }
    if (changed) await saveSent(log);

    list.innerHTML = "";
    for (const inv of log) {
        const [label, cls] = STATUS[inv.status] || [inv.status, ""];
        const card = document.createElement("article");
        card.className = "invite-card";
        card.innerHTML = `${avatarHtml(inv.recipientName, "md")}
          <div class="invite-card__body"><div class="invite-card__title">${escapeHtml(inv.recipientName)}</div>
            <div class="invite-card__meta"><a href="${appUrl(`pages/contents/detail/index.html?id=${inv.contentId}`)}" style="color:inherit">${escapeHtml(inv.contentTitle)}</a> · ${formatDate(inv.sentAt)}</div></div>
          <span class="pill ${cls}">${label}</span>
          ${inv.status === "PENDENTE" ? `<button class="btn btn-secondary btn-sm" data-cancel>Cancelar</button>` : ""}`;
        card.querySelector("[data-cancel]")?.addEventListener("click", async (ev) => {
            if (!await confirmDialog({ title: "Cancelar convite?", message: `${inv.recipientName} não poderá mais aceitá-lo.`, confirmText: "Cancelar convite", cancelText: "Voltar", danger: true })) return;
            ev.currentTarget.disabled = true;
            try { await cancel(inv.id); inv.status = "CANCELADO"; await saveSent(log); toast("Convite cancelado."); load(); }
            catch (e) { toast(e.message, "error"); ev.currentTarget.disabled = false; }
        });
        list.append(card);
    }
}
load();
