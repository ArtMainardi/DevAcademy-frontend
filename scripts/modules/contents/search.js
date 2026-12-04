import { apiClient } from "../../core/api-client.js";

/* =========================================================
   BUSCAR CONTEÚDOS
   Endpoint: GET /api/contents/search?keyword={termo}

   O termo também fica na URL do navegador (?keyword=), para
   que recarregar, voltar e compartilhar o link funcionem.
   ========================================================= */

const ENDPOINT = "/api/contents/search";
const DETAIL_PAGE = "../../detail/index.html";
const EXCERPT_LENGTH = 220;

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "short",
    year: "numeric"
});

const elements = {
    form: document.querySelector("#search-form"),
    input: document.querySelector("#search-keyword"),
    submit: document.querySelector("#search-submit"),
    region: document.querySelector("#search-region"),
    summary: document.querySelector("#search-summary"),
    idle: document.querySelector("#search-idle"),
    loading: document.querySelector("#search-loading"),
    error: document.querySelector("#search-error"),
    errorText: document.querySelector("#search-error-text"),
    retry: document.querySelector("#search-retry"),
    empty: document.querySelector("#search-empty"),
    emptyText: document.querySelector("#search-empty-text"),
    list: document.querySelector("#search-list"),
    cardTemplate: document.querySelector("#search-card-template"),
    tagTemplate: document.querySelector("#search-tag-template")
};

const defaultSubmitLabel = elements.submit.textContent.trim();

const state = {
    term: "",
    requestId: 0,
    isSearching: false
};

/* ---------------------------------------------------------
   Estados da tela
   --------------------------------------------------------- */
function showState(name) {
    const panels = {
        idle: elements.idle,
        loading: elements.loading,
        error: elements.error,
        empty: elements.empty,
        list: elements.list
    };

    for (const [key, panel] of Object.entries(panels)) {
        panel.hidden = key !== name;
    }

    elements.region.setAttribute(
        "aria-busy",
        name === "loading" ? "true" : "false"
    );

    if (name === "idle" || name === "loading" || name === "error") {
        elements.summary.hidden = true;
    }
}

function showError(error) {
    const status = error?.status;

    elements.errorText.textContent =
        status === 401 || status === 403
            ? "Você precisa entrar na sua conta para buscar conteúdos."
            : "Verifique sua conexão e tente novamente.";

    showState("error");
}

/* Bloqueia novos envios enquanto a busca está em andamento */
function setSearching(isSearching) {
    state.isSearching = isSearching;

    elements.submit.disabled = isSearching;
    elements.submit.setAttribute("aria-disabled", String(isSearching));
    elements.submit.textContent = isSearching
        ? "Pesquisando…"
        : defaultSubmitLabel;
}

/* ---------------------------------------------------------
   URL e navegação
   --------------------------------------------------------- */
function getTermFromUrl() {
    const value = new URLSearchParams(window.location.search).get("keyword");
    const tags = getTagsFromUrl().map((t) => `#${t}`).join(" ");
    return [value ? value.trim() : "", tags].filter(Boolean).join(" ");
}

function getTagsFromUrl() {
    return new URLSearchParams(window.location.search).getAll("tags").map((t) => t.replace(/^#/, "").trim()).filter(Boolean);
}

/* Separa "java #spring #web" em termo ("java") e tags (spring, web). */
function parseQuery(raw) {
    const tags = [];
    const words = [];
    for (const w of String(raw).split(/\s+/).filter(Boolean)) {
        if (w.startsWith("#") && w.length > 1) tags.push(w.slice(1)); else words.push(w);
    }
    return { term: words.join(" "), tags };
}

function updateUrl(term) {
    const url = new URL(window.location.href);
    const { term: kw, tags } = parseQuery(term);

    url.searchParams.delete("keyword");
    url.searchParams.delete("tags");
    if (kw) url.searchParams.set("keyword", kw);
    for (const t of tags) url.searchParams.append("tags", t);

    window.history.pushState({ term }, "", url.href);
}

function buildDetailUrl(id) {
    const params = new URLSearchParams({ id: String(id) });
    return `${DETAIL_PAGE}?${params}`;
}

/* ---------------------------------------------------------
   Dados
   --------------------------------------------------------- */
async function fetchResults(raw) {
    const { term, tags } = parseQuery(raw);
    let data;

    if (tags.length) {
        data = await apiClient.get("/api/contents/search/hashtags", { query: { tags, size: 50 } });
    } else {
        data = await apiClient.get(`${ENDPOINT}?${new URLSearchParams({ keyword: term, size: 50 })}`);
    }

    /* Página Spring (data.content). Um array simples também é aceito. */
    let items = Array.isArray(data) ? data : data?.content;

    if (!Array.isArray(items)) {
        throw new Error("Resposta inválida da API.");
    }

    /* Hashtags + palavras: o filtro de palavras é aplicado sobre o resultado por hashtags. */
    if (tags.length && term) {
        const needle = term.toLowerCase();
        items = items.filter((i) => `${i.title} ${i.body}`.toLowerCase().includes(needle));
    }

    const totalElements = tags.length && term
        ? items.length
        : Number.isInteger(data?.totalElements) ? data.totalElements : items.length;

    return { items, totalElements };
}

/* Só exibe o que pode ser linkado e que não foi marcado como rascunho */
function isPublicItem(item) {
    return Boolean(item) && item.id != null && item.published !== false;
}

/* ---------------------------------------------------------
   Formatação
   --------------------------------------------------------- */
function createExcerpt(body) {
    if (typeof body !== "string") return "";

    const text = body.replace(/\s+/g, " ").trim();

    if (text.length <= EXCERPT_LENGTH) return text;

    let cut = text.slice(0, EXCERPT_LENGTH);
    const lastSpace = cut.lastIndexOf(" ");

    if (lastSpace > EXCERPT_LENGTH * 0.6) {
        cut = cut.slice(0, lastSpace);
    }

    return `${cut.replace(/[\s.,;:!?-]+$/, "")}…`;
}

function parseDate(value) {
    if (!value) return null;

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeTags(hashtags) {
    if (!Array.isArray(hashtags)) return [];

    return hashtags
        .filter(tag => typeof tag === "string")
        .map(tag => tag.replace(/^#+/, "").trim())
        .filter(Boolean);
}

/* ---------------------------------------------------------
   Cartões (mesmo padrão da exploração)
   --------------------------------------------------------- */
function createCard(item) {
    const fragment = elements.cardTemplate.content.cloneNode(true);
    const field = name => fragment.querySelector(`[data-field="${name}"]`);

    const link = field("link");
    link.textContent = item.title?.trim() || "Sem título";
    link.href = buildDetailUrl(item.id);

    const summary = field("summary");
    const excerpt = createExcerpt(item.body);

    if (excerpt) {
        summary.textContent = excerpt;
    } else {
        summary.remove();
    }

    const tagList = field("tags");
    const tags = normalizeTags(item.hashtags);

    if (tags.length > 0) {
        for (const tag of tags) {
            const tagItem = elements.tagTemplate.content.cloneNode(true);
            const chip = tagItem.querySelector('[data-field="tag"]');
            chip.textContent = tag;
            if (chip.tagName === "A") chip.href = `?tags=${encodeURIComponent(tag.replace(/^#/, ""))}`;
            tagList.append(tagItem);
        }
    } else {
        tagList.remove();
    }

    field("author").textContent =
        item.ownerName?.trim() || "autor não informado";

    const time = field("date");
    const date = parseDate(item.createdAt);

    if (date) {
        time.dateTime = date.toISOString();
        time.textContent = dateFormatter.format(date);
    } else {
        time.closest("li").remove();
    }

    return fragment;
}

function renderList(items) {
    elements.list.replaceChildren(...items.map(createCard));
}

/* ---------------------------------------------------------
   Resumo e mensagem de lista vazia
   --------------------------------------------------------- */
function renderSummary({ term, shown, total, hasHiddenItems }) {
    const nodes = [];

    if (hasHiddenItems) {
        /* Algum item foi descartado: o total da API não vale para a tela */
        nodes.push(`Resultados para “${term}”`);
    } else if (shown < total) {
        const strong = document.createElement("strong");
        strong.textContent = String(shown);

        nodes.push(
            "Mostrando ",
            strong,
            ` de ${total} resultados para “${term}”`
        );
    } else {
        const strong = document.createElement("strong");
        strong.textContent = String(total);

        nodes.push(
            strong,
            ` ${total === 1 ? "resultado" : "resultados"} para “${term}”`
        );
    }

    elements.summary.replaceChildren(...nodes);
    elements.summary.classList.remove("contents-sr-only");
    elements.summary.hidden = false;
}

function renderEmpty(term) {
    elements.emptyText.textContent =
        `Não encontramos conteúdos para “${term}”. ` +
        "Tente outras palavras ou confira a grafia.";

    /* Mantém o aviso para leitores de tela sem repetir o texto na tela */
    elements.summary.textContent = `Nenhum resultado para “${term}”`;
    elements.summary.classList.add("contents-sr-only");
    elements.summary.hidden = false;
}

/* ---------------------------------------------------------
   Busca
   --------------------------------------------------------- */
function sortItems(items) {
    const mode = document.querySelector("#search-sort")?.value || "recent";
    const by = { recent: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
        oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
        updated: (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
        title: (a, b) => String(a.title).localeCompare(String(b.title), "pt-BR") }[mode];
    return [...items].sort(by);
}

(function addSortControl() {
    const form = elements.form;
    const wrap = document.createElement("div");
    wrap.className = "sort-bar";
    wrap.innerHTML = `<label for="search-sort">Ordenar por</label>
        <select id="search-sort" class="form-control">
          <option value="recent">Mais recentes</option><option value="updated">Atualizados recentemente</option>
          <option value="oldest">Mais antigos</option><option value="title">Título (A–Z)</option></select>`;
    form.after(wrap);
    wrap.querySelector("select").addEventListener("change", () => {
        if (state.lastItems?.length) renderList(sortItems(state.lastItems));
    });
})();

async function runSearch(term, { pushHistory = false } = {}) {
    const requestId = ++state.requestId;

    state.term = term;
    elements.input.value = term;
    elements.input.setCustomValidity("");

    if (pushHistory) updateUrl(term);

    setSearching(true);
    showState("loading");

    let result;

    try {
        result = await fetchResults(term);
    } catch (error) {
        /* Uma busca mais nova já assumiu a tela */
        if (requestId !== state.requestId) return;

        setSearching(false);
        showError(error);
        return;
    }

    if (requestId !== state.requestId) return;

    setSearching(false);

    const items = result.items.filter(isPublicItem);

    if (items.length === 0) {
        showState("empty");
        renderEmpty(term);
        return;
    }

    state.lastItems = items;
    renderList(sortItems(items));
    showState("list");
    renderSummary({
        term,
        shown: items.length,
        total: result.totalElements,
        hasHiddenItems: items.length !== result.items.length
    });
}

function resetToIdle() {
    state.requestId += 1;
    state.term = "";

    elements.input.value = "";
    elements.input.setCustomValidity("");

    setSearching(false);
    showState("idle");
}

/* ---------------------------------------------------------
   Eventos
   --------------------------------------------------------- */
elements.form.addEventListener("submit", event => {
    event.preventDefault();

    /* Impede envios duplicados durante a busca */
    if (state.isSearching) return;

    const term = elements.input.value.trim();

    if (!term) {
        elements.input.setCustomValidity("Digite um termo ou uma #hashtag para buscar.");
        elements.input.reportValidity();
        return;
    }

    elements.input.setCustomValidity("");

    runSearch(term, { pushHistory: term !== state.term });
});

elements.input.addEventListener("input", () => {
    elements.input.setCustomValidity("");
});

elements.retry.addEventListener("click", () => {
    if (state.isSearching || !state.term) return;

    runSearch(state.term);
});

window.addEventListener("popstate", () => {
    const term = getTermFromUrl();

    if (term) {
        runSearch(term);
    } else {
        resetToIdle();
    }
});

const initialTerm = getTermFromUrl();

if (initialTerm) {
    runSearch(initialTerm);
} else {
    resetToIdle();
}