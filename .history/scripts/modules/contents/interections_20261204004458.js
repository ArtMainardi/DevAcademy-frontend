import { apiClient } from "../../core/api-client.js";

const INTERACTIONS_ENDPOINT = "/api/interactions/contents";

let controller = null;

export async function initContentInteractions({ contentId, ownerId, currentUserId }) {
    const container = document.getElementById("content-interactions");
    if (!container || !contentId) return;

    // Evita duplicar eventos se o usuário clicar em "Tentar novamente"
    if (controller) controller.abort();
    controller = new AbortController();
    const { signal } = controller;

    container.hidden = false;

    const avgEl = document.getElementById("rating-average");
    const countEl = document.getElementById("rating-count");
    const btnLike = document.getElementById("btn-like");
    const btnUnlike = document.getElementById("btn-unlike");
    const ownerNotice = document.getElementById("owner-rating-notice");
    const ratingBox = document.getElementById("rating-box");
    const ratingTitle = document.getElementById("rating-title");
    const myRatingBadge = document.getElementById("my-rating-badge");
    const starButtons = Array.from(document.querySelectorAll("#stars-container .star-btn"));
    const btnSubmitRating = document.getElementById("btn-submit-rating");
    const feedbackEl = document.getElementById("interactions-feedback");

    const encodedId = encodeURIComponent(String(contentId));
    const likesPath = `${INTERACTIONS_ENDPOINT}/${encodedId}/likes`;
    const ratingsPath = `${INTERACTIONS_ENDPOINT}/${encodedId}/ratings`;

    let ratings = [];
    let selectedScore = 0;
    let existingUserRating = null;

    const isOwner =
        Boolean(currentUserId) &&
        ownerId != null &&
        String(ownerId) === String(currentUserId);

    // Reseta o estado visual das curtidas (sem inventar estado inicial após reload)
    btnLike.hidden = false;
    btnUnlike.hidden = true;
    feedbackEl.hidden = true;

    function showFeedback(message, type = "success") {
        feedbackEl.textContent = message;
        feedbackEl.className = `interactions-feedback ${type}`;
        feedbackEl.hidden = false;
    }

    function renderSummary() {
        const total = ratings.length;
        const avg =
            total > 0
                ? (ratings.reduce((acc, item) => acc + Number(item.score), 0) / total).toFixed(1)
                : "0.0";

        avgEl.textContent = avg;
        countEl.textContent = `(${total} ${total === 1 ? "avaliação" : "avaliações"})`;
    }

    function renderStars(highlightScore) {
        starButtons.forEach((btn) => {
            const value = Number(btn.dataset.score);
            btn.classList.toggle("active", value <= highlightScore);
        });
    }

    function renderUserRatingState() {
        if (isOwner) {
            ownerNotice.hidden = false;
            ratingBox.hidden = true;
            return;
        }

        ownerNotice.hidden = true;
        ratingBox.hidden = false;

        if (existingUserRating) {
            ratingTitle.textContent = "Deseja alterar sua avaliação?";
            myRatingBadge.textContent = `Sua avaliação atual: ${existingUserRating.score} ★`;
            myRatingBadge.hidden = false;
            btnSubmitRating.textContent = "Atualizar avaliação";
            selectedScore = Number(existingUserRating.score);
        } else {
            ratingTitle.textContent = "Como você avalia este conteúdo?";
            myRatingBadge.hidden = true;
            btnSubmitRating.textContent = "Enviar avaliação";
            selectedScore = 0;
        }

        renderStars(selectedScore);
        btnSubmitRating.disabled = selectedScore < 1 || selectedScore > 5;
    }

    // Eventos das estrelas (hover e clique)
    starButtons.forEach((btn) => {
        const score = Number(btn.dataset.score);

        btn.addEventListener("mouseenter", () => renderStars(score), { signal });
        btn.addEventListener("mouseleave", () => renderStars(selectedScore), { signal });
        btn.addEventListener(
            "click",
            () => {
                selectedScore = score;
                renderStars(selectedScore);
                btnSubmitRating.disabled = false;
            },
            { signal }
        );
    });

    // POST /api/interactions/contents/{contentId}/likes (sem body, 201)
    btnLike.addEventListener(
        "click",
        async () => {
            btnLike.disabled = true;
            try {
                await apiClient.post(likesPath);
                btnLike.hidden = true;
                btnUnlike.hidden = false;
                showFeedback("Conteúdo curtido!", "success");
            } catch (err) {
                showFeedback(err?.message || "Não foi possível curtir o conteúdo.", "error");
            } finally {
                btnLike.disabled = false;
            }
        },
        { signal }
    );

    // DELETE /api/interactions/contents/{contentId}/likes (sem body, 204)
    btnUnlike.addEventListener(
        "click",
        async () => {
            btnUnlike.disabled = true;
            try {
                await apiClient.delete(likesPath);
                btnUnlike.hidden = true;
                btnLike.hidden = false;
                showFeedback("Curtida removida.", "success");
            } catch (err) {
                showFeedback(err?.message || "Não foi possível remover a curtida.", "error");
            } finally {
                btnUnlike.disabled = false;
            }
        },
        { signal }
    );

    // POST ou PUT /api/interactions/contents/{contentId}/ratings
    btnSubmitRating.addEventListener(
        "click",
        async () => {
            if (isOwner || selectedScore < 1 || selectedScore > 5) return;

            btnSubmitRating.disabled = true;
            try {
                const payload = { score: Number(selectedScore) };
                let saved;

                if (existingUserRating) {
                    saved = await apiClient.put(ratingsPath, payload);
                    showFeedback("Sua avaliação foi atualizada!", "success");
                } else {
                    saved = await apiClient.post(ratingsPath, payload);
                    showFeedback("Avaliação enviada com sucesso!", "success");
                }

                existingUserRating = saved;

                const idx = ratings.findIndex(
                    (r) =>
                        (currentUserId && String(r.evaluatorId) === String(currentUserId)) ||
                        (saved?.id != null && String(r.id) === String(saved.id))
                );

                if (idx >= 0) {
                    ratings[idx] = saved;
                } else {
                    ratings.push(saved);
                }

                renderSummary();
                renderUserRatingState();
            } catch (err) {
                showFeedback(err?.message || "Não foi possível salvar sua avaliação.", "error");
                btnSubmitRating.disabled = false;
            }
        },
        { signal }
    );

    // GET /api/interactions/contents/{contentId}/ratings
    try {
        const data = await apiClient.get(ratingsPath);
        ratings = Array.isArray(data) ? data : [];

        existingUserRating = currentUserId
            ? ratings.find((r) => String(r.evaluatorId) === String(currentUserId)) || null
            : null;

        renderSummary();
        renderUserRatingState();
    } catch (err) {
        showFeedback(err?.message || "Erro ao carregar avaliações.", "error");
    }
}