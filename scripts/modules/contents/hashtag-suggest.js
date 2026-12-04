/* Sugestão de hashtags já usadas por outros usuários (RF014) na criação de conteúdos. */
import { get } from "../../core/api-client.js";
import { escapeHtml } from "../../core/ui.js";

const input = document.querySelector("#create-hashtags");
if (input) {
    const box = document.createElement("div");
    box.className = "tag-suggestions";
    box.setAttribute("aria-label", "Hashtags sugeridas");
    document.querySelector("#create-hashtags-box").after(box);

    let timer;
    const show = async () => {
        const prefix = input.value.replace(/^#/, "").trim();
        try {
            const tags = await get("/api/hashtags/suggest", { query: { prefix: prefix || "a" } });
            box.innerHTML = (Array.isArray(tags) ? tags : []).slice(0, 8).map((t) =>
                `<button type="button" class="hashtag" data-tag="${escapeHtml(t.normalizedName || t.name.replace(/^#/, ""))}">${escapeHtml(t.name)}</button>`).join("");
        } catch { box.innerHTML = ""; }
    };
    input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(show, 200); });
    input.addEventListener("focus", show, { once: true });
    box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-tag]");
        if (!b) return;
        input.value = b.dataset.tag;
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        input.focus();
        show();
    });
}
