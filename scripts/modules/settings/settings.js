/* Configurações (RF006): dados pessoais e preferências de notificação. */
import { get, patch } from "../../core/api-client.js";
import { ensureCurrentUserId, setCurrentUser } from "../../core/session.js";
import { escapeHtml, toast } from "../../core/ui.js";

const root = document.querySelector("#settings-root");
const PREFS = [["PLATFORM", "Somente na plataforma"], ["EMAIL", "Plataforma e e-mail"], ["NONE", "Não notificar"]];

async function main() {
    const id = await ensureCurrentUserId();
    if (!id) { root.innerHTML = `<p class="alert alert-error">Não foi possível identificar sua conta. Entre novamente.</p>`; return; }
    try {
        const [user, settings] = await Promise.all([get(`/api/users/${id}`), get(`/api/users/${id}/settings`)]);
        const current = PREFS.some(([v]) => v === settings.notificationPreferences) ? settings.notificationPreferences : "PLATFORM";
        root.removeAttribute("aria-busy");
        root.innerHTML = `
        <form class="panel" id="profile-form" novalidate>
          <h2>Dados pessoais</h2>
          <div class="field"><label class="form-label" for="s-name">Nome</label>
            <input class="form-control" id="s-name" maxlength="100" required value="${escapeHtml(user.name)}"></div>
          <div class="field"><label class="form-label" for="s-email">E-mail</label>
            <input class="form-control" id="s-email" value="${escapeHtml(user.email)}" disabled><small>O e-mail não pode ser alterado.</small></div>
          <div class="field"><label class="form-label" for="s-bio">Biografia</label>
            <textarea class="form-control" id="s-bio" rows="4" maxlength="500">${escapeHtml(user.biography || "")}</textarea></div>
          <div class="field"><label class="form-label" for="s-img">Imagem de perfil (URL)</label>
            <input class="form-control" id="s-img" value="${escapeHtml(user.profileImage || "")}" placeholder="https://…"></div>
          <button class="btn btn-primary" type="submit">Salvar perfil</button>
        </form>
        <form class="panel" id="prefs-form">
          <h2>Notificações</h2>
          <div class="field"><label class="form-label" for="s-pref">Como você quer ser avisado</label>
            <select class="form-control" id="s-pref">${PREFS.map(([v, l]) => `<option value="${v}" ${v === current ? "selected" : ""}>${l}</option>`).join("")}</select>
            <small>Vale para curtidas, comentários, correções, convites e mudanças de reputação.</small></div>
          <button class="btn btn-primary" type="submit">Salvar preferências</button>
        </form>
        <section class="panel"><h2>Senha</h2>
          <p class="info-hint">A alteração de senha ainda não está disponível na API do sistema. Assim que o endpoint existir, ela será habilitada aqui.</p>
          <button class="btn btn-secondary" disabled>Alterar senha</button></section>`;

        document.querySelector("#profile-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const name = document.querySelector("#s-name").value.trim();
            if (!name) { toast("Informe seu nome.", "error"); return; }
            const btn = e.submitter; btn.disabled = true;
            try {
                const updated = await patch(`/api/users/${id}`, { name,
                    biography: document.querySelector("#s-bio").value.trim() || null,
                    profileImage: document.querySelector("#s-img").value.trim() || null });
                setCurrentUser(updated);
                toast("Perfil atualizado.");
            } catch (err) { toast(err.message, "error"); } finally { btn.disabled = false; }
        });
        document.querySelector("#prefs-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const btn = e.submitter; btn.disabled = true;
            try { await patch(`/api/users/${id}/settings`, { notificationPreferences: document.querySelector("#s-pref").value }); toast("Preferências salvas."); }
            catch (err) { toast(err.message, "error"); } finally { btn.disabled = false; }
        });
    } catch (e) {
        root.innerHTML = `<p class="alert alert-error">${escapeHtml(e.message)}</p>`;
    }
}
main();
