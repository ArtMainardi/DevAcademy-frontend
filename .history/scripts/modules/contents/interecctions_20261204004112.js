const INTERACTIONS_BASE_URL = "http://localhost:28080/api/interactions";

function getAuthHeaders(withJson = false) {
  // Tenta encontrar o token JWT nos nomes mais comuns do localStorage/sessionStorage
  const token =
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    sessionStorage.getItem("token") ||
    sessionStorage.getItem("accessToken");

  return {
    ...(withJson ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function apiLikeContent(contentId) {
  const res = await fetch(`${INTERACTIONS_BASE_URL}/contents/${contentId}/likes`, {
    method: "POST",
    headers: getAuthHeaders(false),
  });
  if (!res.ok) throw new Error("Não foi possível curtir o conteúdo.");
}

async function apiUnlikeContent(contentId) {
  const res = await fetch(`${INTERACTIONS_BASE_URL}/contents/${contentId}/likes`, {
    method: "DELETE",
    headers: getAuthHeaders(false),
  });
  if (!res.ok) throw new Error("Não foi possível remover a curtida.");
}

async function apiGetRatings(contentId) {
  const res = await fetch(`${INTERACTIONS_BASE_URL}/contents/${contentId}/ratings`, {
    method: "GET",
    headers: getAuthHeaders(false),
  });
  if (!res.ok) throw new Error("Erro ao carregar avaliações.");
  return res.json();
}

async function apiCreateRating(contentId, score) {
  const res = await fetch(`${INTERACTIONS_BASE_URL}/contents/${contentId}/ratings`, {
    method: "POST",
    headers: getAuthHeaders(true),
    body: JSON.stringify({ score: Number(score) }),
  });
  if (!res.ok) throw new Error("Erro ao enviar avaliação.");
  return res.json();
}

async function apiUpdateRating(contentId, score) {
  const res = await fetch(`${INTERACTIONS_BASE_URL}/contents/${contentId}/ratings`, {
    method: "PUT",
    headers: getAuthHeaders(true),
    body: JSON.stringify({ score: Number(score) }),
  });
  if (!res.ok) throw new Error("Erro ao atualizar avaliação.");
  return res.json();
}

export async function initContentInteractions({ contentId, ownerId, currentUserId }) {
  const container = document.getElementById("content-interactions");
  if (!container || !contentId) return;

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

  let ratings = [];
  let selectedScore = 0;
  let existingUserRating = null;

  const isOwner = Number(ownerId) === Number(currentUserId);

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

    btn.addEventListener("mouseenter", () => renderStars(score));
    btn.addEventListener("mouseleave", () => renderStars(selectedScore));
    btn.addEventListener("click", () => {
      selectedScore = score;
      renderStars(selectedScore);
      btnSubmitRating.disabled = false;
    });
  });

  // Evento de Curtir (sem inventar estado inicial após reload)
  btnLike.addEventListener("click", async () => {
    btnLike.disabled = true;
    try {
      await apiLikeContent(contentId);
      btnLike.hidden = true;
      btnUnlike.hidden = false;
      showFeedback("Conteúdo curtido!", "success");
    } catch (err) {
      showFeedback(err.message, "error");
    } finally {
      btnLike.disabled = false;
    }
  });

  // Evento de Remover Curtida
  btnUnlike.addEventListener("click", async () => {
    btnUnlike.disabled = true;
    try {
      await apiUnlikeContent(contentId);
      btnUnlike.hidden = true;
      btnLike.hidden = false;
      showFeedback("Curtida removida.", "success");
    } catch (err) {
      showFeedback(err.message, "error");
    } finally {
      btnUnlike.disabled = false;
    }
  });

  // Evento de Enviar / Atualizar Avaliação
  btnSubmitRating.addEventListener("click", async () => {
    if (isOwner || selectedScore < 1 || selectedScore > 5) return;

    btnSubmitRating.disabled = true;
    try {
      let saved;
      if (existingUserRating) {
        saved = await apiUpdateRating(contentId, selectedScore);
        showFeedback("Sua avaliação foi atualizada!", "success");
      } else {
        saved = await apiCreateRating(contentId, selectedScore);
        showFeedback("Avaliação enviada com sucesso!", "success");
      }

      existingUserRating = saved;

      // Atualiza lista local e recalcula média/quantidade
      const idx = ratings.findIndex(
        (r) => Number(r.evaluatorId) === Number(currentUserId)
      );
      if (idx >= 0) {
        ratings[idx] = saved;
      } else {
        ratings.push(saved);
      }

      renderSummary();
      renderUserRatingState();
    } catch (err) {
      showFeedback(err.message, "error");
      btnSubmitRating.disabled = false;
    }
  });

  // Carregamento inicial das avaliações (GET)
  try {
    ratings = await apiGetRatings(contentId);
    existingUserRating =
      ratings.find((r) => Number(r.evaluatorId) === Number(currentUserId)) || null;

    renderSummary();
    renderUserRatingState();
  } catch (err) {
    showFeedback(err.message, "error");
  }
}