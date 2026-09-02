const SEARCH_PLACEHOLDER = "Search movies...";

const appState = {
  selectedMovieId: null,
};

function setStatus(message, isError = false) {
  const statusElement = document.getElementById("searchStatus");
  if (!statusElement) {
    return;
  }

  statusElement.textContent = message;
  statusElement.style.color = isError ? "#b91c1c" : "#64748b";
}

function normalizeSearchText(value) {
  return String(value || "").trim().toLowerCase();
}

function getVisibleMovies() {
  const movies = ensureDefaultMovies();
  return movies;
}

function renderMovieCards(movies) {
  const resultsEl = document.getElementById("movieResults");
  if (!resultsEl) {
    return;
  }

  if (!movies || movies.length === 0) {
    resultsEl.innerHTML = '<div class="empty-state">No movie found.</div>';
    return;
  }

  const escapeHtml = (s) => (s || "").toString().replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;" })[c]);

  resultsEl.innerHTML = movies
    .map((movie) => {
      const id = escapeHtml(movie.id);
      const title = escapeHtml(movie.title);
      const poster = movie.poster ? escapeHtml(movie.poster) : "assets/images/default-poster.svg";
      const year = escapeHtml(movie.year || "N/A");
      const rating = escapeHtml(String(movie.imdbRating || "N/A"));
      return `
        <article class="movie-card" data-movie-id="${id}" tabindex="0" role="button" aria-label="Play ${title}">
          <img class="poster" src="${poster}" alt="${title} poster" />
          <div class="content">
            <h3 class="title">${title}</h3>
            <div class="meta">${year}</div>
            <div class="rating"><i class="fa-solid fa-star"></i> IMDb ${rating}</div>
          </div>
        </article>
      `;
    })
    .join("");

  resultsEl.querySelectorAll(".movie-card").forEach((card) => {
    card.addEventListener("click", () => {
      const movieId = card.dataset.movieId;
      const selectedMovie = getVisibleMovies().find((movie) => movie.id === movieId);
      if (selectedMovie) {
        selectMovie(selectedMovie);
      }
    });
  });
}

function renderHighestRatedMovies() {
  const list = document.getElementById("highestRatedList");
  if (!list) {
    return;
  }

  const movies = getVisibleMovies()
    .filter((movie) => Number(movie.imdbRating) >= TOP_RATED_MINIMUM)
    .sort((a, b) => Number(b.imdbRating) - Number(a.imdbRating))
    .slice(0, 5);

  if (!movies.length) {
    list.innerHTML = '<div class="empty-state">No featured titles available.</div>';
    return;
  }

  list.innerHTML = movies
    .map((movie, index) => {
      const escapeHtml = (s) => (s || "").toString().replace(/[&<>\"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;" })[c]);
      const title = escapeHtml(movie.title);
      const rating = Number(movie.imdbRating || 0).toFixed(1);
      return `
        <div class="featured-item">
          <div class="featured-rank">${index + 1}</div>
          <div class="info">
            <div class="title">${title}</div>
          </div>
          <div class="rating">${rating}</div>
        </div>
      `;
    }).join("");
}

function applySearch(query) {
  const normalized = normalizeSearchText(query);
  const movies = getVisibleMovies();

  if (!normalized) {
    renderMovieCards(movies);
    setStatus("Type a movie name to begin.");
    return;
  }

  const matches = movies.filter((movie) =>
    normalizeSearchText(movie.title).includes(normalized),
  );

  if (!matches.length) {
    renderMovieCards([]);
    setStatus("No movie found.", true);
    return;
  }

  renderMovieCards(matches);
  setStatus(`Showing ${matches.length} result${matches.length > 1 ? "s" : ""}.`);
}

function searchMovies(event) {
  event.preventDefault();
  const input = document.getElementById("searchInput");
  if (!input) {
    return;
  }

  const query = input.value.trim();
  setStatus("Searching...");
  applySearch(query);
}

function selectMovie(movie) {
  appState.selectedMovieId = movie.id;
  loadVideoSource(movie);

  const playerFallback = document.getElementById("playerFallback");
  if (playerFallback) {
    playerFallback.textContent = `Now playing: ${movie.title}`;
  }
}

function initSearchForm() {
  const searchForm = document.getElementById("searchForm");
  const searchInput = document.getElementById("searchInput");

  if (searchForm) {
    searchForm.addEventListener("submit", searchMovies);
  }

  if (searchInput) {
    searchInput.placeholder = SEARCH_PLACEHOLDER;
    searchInput.addEventListener("input", (event) => {
      const value = event.target.value.trim();
      if (!value) {
        renderMovieCards(getVisibleMovies());
        setStatus("Type a movie name to begin.");
      }
    });
  }
}

function initSiteName() {
  const siteNameEl = document.getElementById("siteName");
  if (siteNameEl) {
    siteNameEl.textContent = SITE_NAME;
  }
}

function initializeMoviePage() {
  initSiteName();
  initSearchForm();
  renderAdvertisement();

  const movies = getVisibleMovies();
  renderMovieCards(movies);
  renderHighestRatedMovies();

  if (movies[0]) {
    selectMovie(movies[0]);
  } else {
    showPlayerFallback("Select a movie to start watching.");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initializeMoviePage();
});

// when another tab (admin) updates localStorage, refresh UI
window.addEventListener("storage", (e) => {
  if (!e.key) return;
  if (e.key === STORAGE_KEYS?.movies || e.key === undefined) {
    // refresh lists
    const movies = getVisibleMovies();
    renderMovieCards(movies);
    renderHighestRatedMovies();
  }
  if (e.key === STORAGE_KEYS?.ads || e.key === undefined) {
    renderAdvertisement();
  }
});
