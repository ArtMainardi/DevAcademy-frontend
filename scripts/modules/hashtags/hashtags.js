import { get } from "../../core/api-client.js";
import { appUrl } from "../../core/app-shell.js";
import { escapeHtml } from "../../core/ui.js";

const cloud = document.querySelector("#tag-cloud");
const empty = document.querySelector("#tag-empty");
const filter = document.querySelector("#tag-filter");
let all = [];

function render(tags) {
    cloud.innerHTML = tags.map((t, i) => `<a class="hashtag-cloud__item${i % 7 === 0 ? " is-big" : ""}"
        href="${appUrl(`pages/contents/explore/search/index.html?tags=${encodeURIComponent(t.normalizedName || t.name.replace(/^#/, ""))}`)}">${escapeHtml(t.name)}</a>`).join("");
    empty.hidden = tags.length > 0;
}

async function load(q = "") {
    try {
        const data = q ? await get("/api/hashtags/search", { query: { query: q } }) : await get("/api/hashtags");
        all = Array.isArray(data) ? data : [];
        render(all);
    } catch (e) {
        cloud.innerHTML = `<p class="alert alert-error">${escapeHtml(e.message)}</p>`;
    }
}

let timer;
filter.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => load(filter.value.trim()), 250); });
load();
