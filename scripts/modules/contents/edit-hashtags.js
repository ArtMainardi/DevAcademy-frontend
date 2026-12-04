/* Gerenciamento de hashtags na edição: adicionar/remover e sugestões (RF013, RF014). */
import { get, post, del } from "../../core/api-client.js";
import { ensureCurrentUserId } from "../../core/session.js";
import { escapeHtml, toast } from "../../core/ui.js";

const id = new URLSearchParams(location.search).get("id");
if (id) init();

async function init() {
    const form = await new Promise((resolve) => {
        let n = 60;
        const t = setInterval(() => {
            const f = document.querySelector("form");
            if ((f && !f.hidden && f.offsetParent !== null) || --n <= 0) { clearInterval(t); resolve(f && !f.hidden ? f : null); }
        }, 150);
    });
    if (!form) return;
    const userId = await ensureCurrentUserId();
    const opts = { headers: { "X-User-Id": userId } };

    const panel = document.createElement("section");
    panel.className = "panel";
    panel.innerHTML = `<h2>Hashtags</h2><div class="hashtag-list" data-list></div>
        <div class="field" style="margin-top:1rem"><label class="form-label" for="eh-input">Adicionar hashtag</label>
        <input class="form-control" id="eh-input" placeholder="Digite e pressione Enter" autocomplete="off"></div>
        <div class="tag-suggestions" data-sug></div>`;
    form.after(panel);
    const list = panel.querySelector("[data-list]"), sug = panel.querySelector("[data-sug]"), input = panel.querySelector("#eh-input");

    async function render() {
        const c = await get(`/api/contents/${id}`);
        list.innerHTML = (c.hashtags || []).map((t) => `<span class="hashtag hashtag--removable">${escapeHtml(t)}</span>`).join("") || '<span class="info-hint">Nenhuma hashtag.</span>';
        const all = await get("/api/hashtags").catch(() => []);
        const byName = new Map(all.map((h) => [h.name, h.id]));
        list.querySelectorAll(".hashtag--removable").forEach((chip) => {
            const hid = byName.get(chip.textContent);
            if (!hid) return;
            const x = document.createElement("button");
            x.type = "button"; x.className = "hashtag__remove"; x.setAttribute("aria-label", `Remover ${chip.textContent}`); x.textContent = "×";
            x.addEventListener("click", async () => {
                try { await del(`/api/contents/${id}/hashtags/${hid}`, opts); toast("Hashtag removida."); render(); } catch (e) { toast(e.message, "error"); }
            });
            chip.append(x);
        });
    }
    async function add(raw) {
        const tag = raw.replace(/^#/, "").trim();
        if (!tag) return;
        if (/[\s,#]/.test(tag)) { toast("Use uma única palavra, sem espaços.", "error"); return; }
        try { await post(`/api/contents/${id}/hashtags?tag=${encodeURIComponent(tag)}`, undefined, opts); input.value = ""; toast(`#${tag} adicionada.`); render(); suggest(); }
        catch (e) { toast(e.message, "error"); }
    }
    async function suggest() {
        const p = input.value.replace(/^#/, "").trim();
        const tags = await get("/api/hashtags/suggest", { query: { prefix: p || "a" } }).catch(() => []);
        sug.innerHTML = tags.slice(0, 8).map((t) => `<button type="button" class="hashtag" data-tag="${escapeHtml(t.normalizedName)}">${escapeHtml(t.name)}</button>`).join("");
    }
    let timer;
    input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(suggest, 200); });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(input.value); } });
    sug.addEventListener("click", (e) => { const b = e.target.closest("[data-tag]"); if (b) add(b.dataset.tag); });
    render(); suggest();
}
