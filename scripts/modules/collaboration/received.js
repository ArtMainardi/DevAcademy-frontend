import { received, respond, STATUS } from "./collab-api.js";
import { appUrl } from "../../core/app-shell.js";
import { avatarHtml, escapeHtml, formatDate, toast, confirmDialog } from "../../core/ui.js";

const list = document.querySelector("#list");

async function load() {
    try {
        const invites = (await received()).sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt));
        if (!invites.length) {
            list.innerHTML = `<div class="contents-state contents-state--empty"><p class="contents-state__title">Nenhum convite por aqui</p><p>Quando alguém convidar você para colaborar, o convite aparece nesta lista.</p></div>`;
            return;
        }
        list.innerHTML = "";
        for (const inv of invites) {
            const [label, cls] = STATUS[inv.status] || [inv.status, ""];
            const card = document.createElement("article");
            card.className = "invite-card";
            card.innerHTML = `${avatarHtml(inv.senderName, "md")}
              <div class="invite-card__body">
                <div class="invite-card__title"><a href="${appUrl(`pages/contents/detail/index.html?id=${inv.contentId}`)}" style="color:inherit">${escapeHtml(inv.contentTitle)}</a></div>
                <div class="invite-card__meta">${escapeHtml(inv.senderName)} convidou você · ${formatDate(inv.sentAt)}</div></div>
              <span class="pill ${cls}">${label}</span>
              ${inv.status === "PENDENTE" ? `<div class="invite-card__actions"><button class="btn btn-primary btn-sm" data-a="accept">Aceitar</button><button class="btn btn-secondary btn-sm" data-a="reject">Recusar</button></div>` : ""}`;
            card.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", async () => {
                if (b.dataset.a === "reject" && !await confirmDialog({ title: "Recusar convite?", message: `Você não poderá editar “${inv.contentTitle}”.`, confirmText: "Recusar", danger: true })) return;
                card.querySelectorAll("button").forEach((x) => (x.disabled = true));
                try { await respond(inv.id, b.dataset.a); toast(b.dataset.a === "accept" ? "Convite aceito. Você já pode editar o documento." : "Convite recusado."); load(); }
                catch (e) { toast(e.message, "error"); load(); }
            }));
            list.append(card);
        }
    } catch (e) {
        list.innerHTML = `<div class="alert alert-error">${escapeHtml(e.message)}</div>`;
    }
}
load();
