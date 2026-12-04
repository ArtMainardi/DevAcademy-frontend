/*
 * Complementos da página de detalhe (DRS RF020, RF025, RF026, RF032–RF035):
 * painel de informações, ações contextuais e comentários.
 * Os dados vêm dos endpoints existentes; permissões continuam sendo validadas pelo backend.
 */
import { get, post, put, del } from "../../core/api-client.js";
import { ensureCurrentUserId } from "../../core/session.js";
import { appUrl } from "../../core/app-shell.js";
import { avatarHtml, escapeHtml, formatDate, relativeTime, stars, toast, confirmDialog } from "../../core/ui.js";

const id = new URLSearchParams(location.search).get("id");
if (id) init();

async function init() {
    const article = await waitFor(() => {
        const a = document.querySelector("#detail-article");
        return a && !a.hidden ? a : null;
    });
    if (!article) return;

    const [userId, content] = await Promise.all([ensureCurrentUserId(), get(`/api/contents/${id}`).catch(() => null)]);
    if (!content) return;

    const isOwner = String(content.ownerId) === String(userId);
    const [ratings, collaborators] = await Promise.all([
        get(`/api/interactions/contents/${id}/ratings`).catch(() => []),
        get(`/api/collaborations/contents/${id}/collaborators`).catch(() => [])
    ]);
    const isCollaborator = collaborators.some((c) => String(c.userId) === String(userId) && c.active !== false);
    const avg = ratings.length ? ratings.reduce((s, r) => s + r.score, 0) / ratings.length : 0;

    const wrap = document.createElement("div");
    wrap.className = "detail-extras";
    wrap.innerHTML = `
      <section class="panel info-panel" aria-labelledby="info-title">
        <h2 id="info-title">Sobre este conteúdo</h2>
        <div class="info-author">
          ${avatarHtml(content.ownerName, "md")}
          <div><a class="info-author__name" href="${appUrl(`pages/profile/index.html?id=${content.ownerId}`)}">${escapeHtml(content.ownerName)}</a>
          <div class="info-hint">Autor original · proprietário</div></div>
        </div>
        <dl class="info-grid">
          <div><dt>Avaliação</dt><dd>${ratings.length ? `${stars(avg)} <b>${avg.toFixed(1)}</b>` : "Sem avaliações"} <span class="info-hint">(${ratings.length})</span></dd></div>
          <div><dt>Publicado em</dt><dd>${formatDate(content.createdAt, false)}</dd></div>
          <div><dt>Última atualização</dt><dd>${formatDate(content.updatedAt)}</dd></div>
          <div><dt>Colaboradores</dt><dd>${collaborators.length ? collaborators.map((c) => escapeHtml(c.userName)).join(", ") : "Nenhum"}</dd></div>
        </dl>
        <p class="info-hint info-disclaimer">A avaliação mostra a qualidade percebida pela comunidade e não garante que a informação seja verdadeira.</p>
      </section>
      <div class="detail-actions" data-actions></div>
      <section class="panel" aria-labelledby="comments-title">
        <h2 id="comments-title">Comentários <span class="pill" data-count>0</span></h2>
        <div class="comment-form field">
          <label class="form-label" for="comment-text">Deixe um comentário</label>
          <textarea class="form-control" id="comment-text" rows="3" maxlength="5000" placeholder="Compartilhe uma dúvida, sugestão ou agradecimento…"></textarea>
          <div><button type="button" class="btn btn-primary" data-send>Comentar</button></div>
        </div>
        <ul class="comment-list" data-comments></ul>
      </section>`;
    article.after(wrap);

    const actions = wrap.querySelector("[data-actions]");
    const add = (html) => actions.insertAdjacentHTML("beforeend", html);
    if (isOwner) {
        add(`<a class="btn btn-secondary" href="${appUrl(`pages/collaboration/collaborators/index.html?contentId=${id}`)}">Gerenciar colaboradores</a>`);
    } else {
        add(`<a class="btn btn-secondary" href="${appUrl(`pages/corrections/create/index.html?contentId=${id}&contentTitle=${encodeURIComponent(content.title)}`)}">Solicitar correção</a>`);
        if (isCollaborator) add(`<a class="btn btn-primary" href="${appUrl(`pages/contents/edit/index.html?id=${id}`)}">Editar como colaborador</a>`);
    }
    add(`<a class="btn btn-secondary" href="${appUrl(`pages/contents/history/index.html?id=${id}`)}">Histórico de alterações</a>`);

    /* ---- comentários ---- */
    const list = wrap.querySelector("[data-comments]");
    const counter = wrap.querySelector("[data-count]");
    const textarea = wrap.querySelector("#comment-text");

    async function load() {
        const comments = await get(`/api/interactions/contents/${id}/comments`).catch(() => []);
        counter.textContent = comments.length;
        list.innerHTML = comments.length ? "" : `<li class="info-hint">Ainda não há comentários. Seja a primeira pessoa a comentar.</li>`;
        for (const c of comments) {
            const mine = String(c.authorId) === String(userId);
            const li = document.createElement("li");
            li.className = "comment";
            li.innerHTML = `
              ${avatarHtml(c.authorName, "md")}
              <div class="comment__body">
                <div class="comment__head"><b>${escapeHtml(c.authorName)}</b>
                  <span class="info-hint" title="${formatDate(c.createdAt)}">${relativeTime(c.createdAt)}${c.updatedAt !== c.createdAt ? " · editado" : ""}</span></div>
                <p class="comment__text"></p>
                ${mine ? `<div class="comment__actions"><button type="button" class="btn btn-secondary btn-sm" data-edit>Editar</button> <button type="button" class="btn btn-secondary btn-sm" data-del>Excluir</button></div>` : ""}
              </div>`;
            li.querySelector(".comment__text").textContent = c.text;
            li.querySelector("[data-edit]")?.addEventListener("click", async () => {
                const { promptDialog } = await import("../../core/ui.js");
                const text = await promptDialog({ title: "Editar comentário", confirmText: "Salvar", required: true });
                if (!text) return;
                try { await put(`/api/interactions/comments/${c.id}`, { text }); toast("Comentário atualizado."); load(); }
                catch (e) { toast(e.message, "error"); }
            });
            li.querySelector("[data-del]")?.addEventListener("click", async () => {
                if (!await confirmDialog({ title: "Excluir comentário?", message: "Essa ação não pode ser desfeita.", confirmText: "Excluir", danger: true })) return;
                try { await del(`/api/interactions/comments/${c.id}`); toast("Comentário excluído."); load(); }
                catch (e) { toast(e.message, "error"); }
            });
            list.append(li);
        }
    }

    wrap.querySelector("[data-send]").addEventListener("click", async (ev) => {
        const text = textarea.value.trim();
        if (!text) { toast("Escreva algo antes de comentar.", "error"); return; }
        ev.currentTarget.disabled = true;
        try { await post(`/api/interactions/contents/${id}/comments`, { text }); textarea.value = ""; toast("Comentário publicado."); await load(); }
        catch (e) { toast(e.message, "error"); }
        finally { ev.currentTarget.disabled = false; }
    });
    load();
}

function waitFor(fn, tries = 80) {
    return new Promise((resolve) => {
        const tick = (n) => { const v = fn(); if (v) return resolve(v); if (n <= 0) return resolve(null); setTimeout(() => tick(n - 1), 150); };
        tick(tries);
    });
}
