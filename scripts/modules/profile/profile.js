/* Perfil (RF004, RF005, RF023). Reputação = avaliações recebidas + pendências; curtidas totais não têm endpoint. */
import { get } from "../../core/api-client.js";
import { ensureCurrentUserId } from "../../core/session.js";
import { appUrl } from "../../core/app-shell.js";
import { avatarHtml, escapeHtml, formatDate, relativeTime, stars } from "../../core/ui.js";

const root = document.querySelector("#profile-root");
const ICONS = { ACCOUNT_CREATED: "🎉", PROFILE_UPDATED: "✏️", CONTENT_CREATED: "📝", CONTENT_UPDATED: "🛠️", LIKE: "❤️", COMMENT: "💬", RATING: "⭐" };

async function main() {
    const me = await ensureCurrentUserId();
    const id = new URLSearchParams(location.search).get("id") || me;
    const isMine = String(id) === String(me);
    try {
        const user = await get(`/api/users/${id}`);
        root.innerHTML = `
          <div class="page-hero">
            ${avatarHtml(user.name, "xl")}
            <div><h1>${escapeHtml(user.name)}</h1>
              <p>${escapeHtml(user.biography || (isMine ? "Adicione uma biografia nas configurações." : "Este usuário ainda não escreveu uma biografia."))}</p>
              <p class="info-hint" style="color:#fff;opacity:.8">Membro desde ${formatDate(user.createdAt, false)}</p></div>
            ${isMine ? `<a class="btn btn-secondary" style="margin-left:auto" href="${appUrl("pages/settings/index.html")}">Editar perfil</a>` : ""}
          </div>
          <div class="stats-grid" id="stats">${[1,2,3,4].map(() => `<div class="stat-tile"><div class="skeleton" style="height:56px"></div></div>`).join("")}</div>
          <section class="panel"><h2>Conteúdos publicados</h2><div id="contents" class="profile-contents"></div></section>
          ${isMine ? `<section class="panel"><h2>Histórico de atividades</h2><ol class="timeline" id="activities"></ol></section>` : ""}`;
        root.removeAttribute("aria-busy");
        loadStats(user, isMine);
        if (isMine) loadActivities(id);
    } catch (e) {
        root.innerHTML = `<div class="contents-state contents-state--error"><p class="contents-state__title">Perfil indisponível</p><p>${escapeHtml(e.status === 404 ? "Usuário não encontrado." : e.message)}</p></div>`;
    }
}

async function userContents(userId) {
    const found = [];
    for (let page = 0; page < 6; page++) {
        const data = await get("/api/contents/explore", { query: { page, size: 50 } });
        found.push(...data.content.filter((c) => String(c.ownerId) === String(userId)));
        if (data.last) break;
    }
    return found;
}

async function loadStats(user, isMine) {
    const contents = await userContents(user.id).catch(() => []);
    const ratingLists = await Promise.all(contents.map((c) => get(`/api/interactions/contents/${c.id}/ratings`).catch(() => [])));
    const scores = ratingLists.flat().map((r) => r.score);
    const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    let pending = "—";
    if (isMine) { try { pending = (await get("/api/corrections/pending-count")).pending; } catch { /* mantém — */ } }

    const tile = (label, value, hint) => `<div class="stat-tile"><div class="stat-tile__label">${label}</div><div class="stat-tile__value" data-count="${typeof value === "number" ? value : ""}">${value}</div><div class="stat-tile__hint">${hint}</div></div>`;
    document.querySelector("#stats").innerHTML =
        tile("Avaliação média", scores.length ? avg.toFixed(1) : "—", scores.length ? stars(avg) : "Sem avaliações") +
        tile("Avaliações recebidas", scores.length, "em todos os documentos") +
        tile("Documentos", contents.length, "publicados") +
        tile("Pendências de correção", pending, isMine ? "solicitações em aberto" : "visível apenas ao próprio autor");

    document.querySelectorAll("[data-count]").forEach((el) => {
        const end = Number(el.dataset.count);
        if (!el.dataset.count || Number.isNaN(end)) return;
        const t0 = performance.now();
        const step = (t) => { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
    });

    document.querySelector("#contents").innerHTML = contents.length
        ? contents.map((c) => `<a class="invite-card" href="${appUrl(`pages/contents/detail/index.html?id=${c.id}`)}" style="text-decoration:none;color:inherit">
            <div class="invite-card__body"><div class="invite-card__title">${escapeHtml(c.title)}</div>
            <div class="invite-card__meta">Atualizado ${relativeTime(c.updatedAt)} · ${(c.hashtags || []).map(escapeHtml).join(" ")}</div></div>
            ${c.published ? "" : '<span class="pill pill--off">Rascunho</span>'}</a>`).join("")
        : '<p class="info-hint">Nenhum documento publicado ainda.</p>';
}

async function loadActivities(id) {
    const list = document.querySelector("#activities");
    try {
        const acts = await get(`/api/users/${id}/activities`);
        list.innerHTML = acts.length ? acts.map((a) => `<li class="timeline__item"><div class="timeline__title">${ICONS[a.activityType] || "•"} ${escapeHtml(a.description)}</div>
            <div class="timeline__time">${formatDate(a.createdAt)}</div></li>`).join("") : '<li class="info-hint">Sem atividades registradas.</li>';
    } catch (e) { list.innerHTML = `<li class="info-hint">${escapeHtml(e.message)}</li>`; }
}
main();
