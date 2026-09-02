// API base (leave empty for same origin) - change if your API runs on different host
const API_BASE = "";

const adminState = {
  editingMovieId: null,
  lastFetched: null,
};

function setStatus(element, message, type = "") {
  if (!element) {
    return;
  }

async function updateMovieOnServer(movieId, dto, token) {
  const url = `${API_BASE}/api/admin/movies/${movieId}`;
  const resp = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(dto),
  });
  return resp.json();
}

  element.textContent = message;
  element.classList.remove("error", "success");
  if (type) {
    element.classList.add(type);
  }
}

function getMoviePreview() {
  return {
    title: document.getElementById("movieNameInput")?.value || "",
    poster: document.getElementById("posterUrlInput")?.value || "",
    videoUrl: document.getElementById("videoUrlInput")?.value || "",
    selectedFileName: (document.getElementById("videoFileInput")?.files && document.getElementById("videoFileInput").files.length) ? document.getElementById("videoFileInput").files[0].name : null
  };
}

function buildPreviewHtml(movieInfo) {
  const { title, poster, videoUrl } = movieInfo;
  const escapeHtml = (s) => (s || "").toString().replace(/[&<>\"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;" })[c]);

  if (!title && !poster && !videoUrl) {
    return '<div class="movie-preview empty-state"><p>Movie data will appear here.</p></div>';
  }

  const safeTitle = escapeHtml(title) || "Untitled Movie";
  const safePoster = poster ? escapeHtml(poster) : "assets/images/default-poster.svg";
  const safeVideoUrl = escapeHtml(videoUrl) || "Not provided";
  return `
    <div class="preview-card">
      <img src="${safePoster}" alt="${safeTitle} poster" />
      <div>
        <h3>${safeTitle}</h3>
        <div class="preview-meta">
          <span>${escapeHtml(movieInfo.year) || "N/A"}</span>
          <span>IMDb: ${escapeHtml(movieInfo.imdbRating) || "N/A"}</span>
          <span>${escapeHtml(movieInfo.genre) || "Genre N/A"}</span>
          <span>${escapeHtml(movieInfo.runtime) || "Runtime N/A"}</span>
        </div>
      </div>
      <p class="plot">${escapeHtml(movieInfo.plot) || "No plot available."}</p>
      <div class="video-link">Streaming URL: ${safeVideoUrl}</div>
      ${movieInfo.selectedFileName ? `<div class="video-link muted">${escapeHtml(movieInfo.selectedFileName)}</div>` : ''}
    </div>
  `;
}

function renderMoviePreview() {
  const preview = document.getElementById("moviePreview");
  if (!preview) {
    return;
  }

  const movieInfo = getMoviePreview();
  preview.className = "movie-preview";
  preview.innerHTML = buildPreviewHtml(movieInfo);
}

async function fetchMovieData() {
  const titleInput = document.getElementById("movieNameInput");
  const formMessage = document.getElementById("movieFormMessage");

  if (!titleInput || !formMessage) {
    return;
  }

  const title = titleInput.value.trim();
  if (!title) {
    setStatus(formMessage, "Please enter a movie title.", "error");
    return;
  }

  setStatus(formMessage, "Loading movie information...", "");

  try {
    let data = null;
    const token = localStorage.getItem('apiToken') || sessionStorage.getItem('apiToken');
    if (API_BASE && token) {
      // use server-side OMDb proxy to avoid exposing API key
      const res = await fetch(`${API_BASE}/api/admin/omdb?t=${encodeURIComponent(title)}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        setStatus(formMessage, 'Unable to fetch movie information from server.', 'error');
        return;
      }
      data = await res.json();
    } else {
      setStatus(formMessage, 'OMDb lookup requires server proxy and admin authentication. Configure API_BASE and authenticate.', 'error');
      return;
    }

    if (data.Response === "False") {
      setStatus(formMessage, "Movie not found in OMDb.", "error");
      return;
    }

    const preview = {
      title: data.Title || title,
      poster: document.getElementById("posterUrlInput")?.value?.trim() || data.Poster || "",
      videoUrl: document.getElementById("videoUrlInput")?.value?.trim() || "",
      year: data.Year || "",
      imdbRating: data.imdbRating || "",
      genre: data.Genre || "",
      runtime: data.Runtime || "",
      plot: data.Plot || "",
    };

    // store fetched data so saveMovie can use it
    adminState.lastFetched = preview;

    const previewContainer = document.getElementById("moviePreview");
    if (previewContainer) {
      previewContainer.innerHTML = buildPreviewHtml(preview);
    }

    setStatus(formMessage, "Movie information loaded successfully.", "success");
  } catch (error) {
    setStatus(formMessage, "Unable to fetch movie information right now.", "error");
  }
}

function getMovieFormData() {
  const title = document.getElementById("movieNameInput")?.value?.trim() || "";
  const poster = document.getElementById("posterUrlInput")?.value?.trim() || "";
  const videoUrl = document.getElementById("videoUrlInput")?.value?.trim() || "";
  const fileInput = document.getElementById("videoFileInput");
  const file = fileInput && fileInput.files && fileInput.files.length ? fileInput.files[0] : null;
  const posterInput = document.getElementById("posterFileInput");
  const posterFile = posterInput && posterInput.files && posterInput.files.length ? posterInput.files[0] : null;

  if (!title) {
    throw new Error("Missing title");
  }

  // require either a videoUrl or a file
  if (!videoUrl && !file) {
    throw new Error("Please provide a video URL or upload a video file.");
  }

  // do not allow both
  if (videoUrl && file) {
    throw new Error("Please use either a Video URL or an uploaded video, not both.");
  }

  // do not allow both poster url and poster file
  if (poster && posterFile) {
    throw new Error("Please use either a Poster URL or upload a poster image, not both.");
  }

  return { title, poster, videoUrl, file, posterFile };
}

function renderMovieTable() {
  const tableBody = document.getElementById("movieTableBody");
  if (!tableBody) {
    return;
  }

  const movies = getMovies();

  if (!movies.length) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6">No movies available.</td>
      </tr>
    `;
    return;
  }

  const escapeHtml = (s) => (s || "").toString().replace(/[&<>\"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;" })[c]);
  tableBody.innerHTML = movies
    .map((movie) => {
      const title = escapeHtml(movie.title);
      const poster = movie.poster ? escapeHtml(movie.poster) : "assets/images/default-poster.svg";
      const rating = escapeHtml(String(movie.imdbRating || "N/A"));
      const year = escapeHtml(movie.year || "N/A");
      const url = escapeHtml(movie.videoUrl || "N/A");
      const id = escapeHtml(movie.id);
      return `
        <tr>
          <td><img class="poster-thumb" src="${poster}" alt="${title}" /></td>
          <td>${title}</td>
          <td>${rating}</td>
          <td>${year}</td>
          <td class="url-cell">${url}</td>
          <td>
            <div class="table-actions">
              <button type="button" class="action-button edit" data-action="edit" data-id="${id}">Edit</button>
              <button type="button" class="action-button delete" data-action="delete" data-id="${id}">Delete</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

  tableBody.querySelectorAll("[data-action='edit']").forEach((button) => {
    button.addEventListener("click", () => {
      const movie = getMovies().find((item) => item.id === button.dataset.id);
      if (!movie) {
        return;
      }

      adminState.editingMovieId = movie.id;
      adminState.lastFetched = movie;
      document.getElementById("movieNameInput").value = movie.title || "";
      document.getElementById("posterUrlInput").value = movie.poster || "";
      document.getElementById("videoUrlInput").value = movie.videoUrl || "";
      document.getElementById("saveMovieButton").textContent = "Update Movie";
      renderMoviePreview();
      setStatus(document.getElementById("movieFormMessage"), "Editing selected movie.", "success");
    });
  });

  tableBody.querySelectorAll("[data-action='delete']").forEach((button) => {
    button.addEventListener("click", () => {
      const movieId = button.dataset.id;
      const movie = getMovies().find((item) => item.id === movieId);
      if (!movie) {
        return;
      }

      const confirmed = window.confirm(`Are you sure you want to delete ${movie.title}?`);
      if (!confirmed) {
        return;
      }

      const remainingMovies = getMovies().filter((item) => item.id !== movieId);
      saveMovies(remainingMovies);
      renderMovieTable();
      setStatus(document.getElementById("movieFormMessage"), "Movie deleted successfully.", "success");
      if (adminState.editingMovieId === movieId) {
        resetMovieForm();
      }
    });
  });
}

function resetMovieForm(message = "", type = "") {
  adminState.editingMovieId = null;
  document.getElementById("movieForm")?.reset();
  const saveButton = document.getElementById("saveMovieButton");
  if (saveButton) {
    saveButton.textContent = "Add Movie";
  }
  if (message) {
    setStatus(document.getElementById("movieFormMessage"), message, type);
  } else {
    setStatus(document.getElementById("movieFormMessage"), "", "");
  }
  renderMoviePreview();
}

function saveMovie(event) {
  event.preventDefault();
  const formMessage = document.getElementById("movieFormMessage");

  try {
    const { title, poster, videoUrl, file, posterFile } = getMovieFormData();
    const movies = getMovies();

    if (adminState.editingMovieId) {
      const index = movies.findIndex((movie) => movie.id === adminState.editingMovieId);
      const token = localStorage.getItem('apiToken') || sessionStorage.getItem('apiToken');
      if (token) {
        // update on server then upload poster/video if provided
        const dto = {
          title,
          poster: poster || undefined,
          year: fetched.year || undefined,
          imdbRating: fetched.imdbRating || undefined,
          genre: fetched.genre || undefined,
          runtime: fetched.runtime || undefined,
          plot: fetched.plot || undefined,
          videoUrl: videoUrl || undefined
        };

        updateMovieOnServer(adminState.editingMovieId, dto, token).then(async (res) => {
          if (!res || !res.success) {
            setStatus(formMessage, 'Failed to update movie on server.', 'error');
            return;
          }

          try {
            if (posterFile) {
              await uploadPosterToServer(adminState.editingMovieId, posterFile, token);
            }
            if (file) {
              const progressEl = document.getElementById('uploadProgress');
              if (progressEl) progressEl.style.display = 'block';
              await uploadFileToServer(adminState.editingMovieId, file, token, (percent) => {
                if (progressEl) progressEl.value = percent;
              });
              if (progressEl) { progressEl.style.display = 'none'; progressEl.value = 0; }
            }
            setStatus(formMessage, 'Movie updated successfully on server.', 'success');
            resetMovieForm();
            renderMovieTable();
          } catch (err) {
            setStatus(formMessage, 'Update failed: ' + String(err), 'error');
          }
        }).catch((e) => setStatus(formMessage, 'Update failed: ' + String(e), 'error'));

        return; // server flow handled
      }

      if (index >= 0) {
        const updatedMovie = {
          ...movies[index],
          title,
          poster,
          videoUrl,
          imdbRating: movies[index].imdbRating || 0,
          year: movies[index].year || "",
          genre: movies[index].genre || "",
          runtime: movies[index].runtime || "",
          plot: movies[index].plot || "",
        };
        movies[index] = updatedMovie;
      }
    } else {
      const movieId = `movie-${Date.now()}`;
      // if we previously fetched OMDb data, reuse those fields
      const fetched = adminState.lastFetched || {};
      const newMovie = {
        id: movieId,
        title,
        poster: poster || fetched.poster || "",
        videoUrl,
        year: fetched.year || "",
        imdbRating: Number(fetched.imdbRating) || 0,
        genre: fetched.genre || "",
        runtime: fetched.runtime || "",
        plot: fetched.plot || "",
        addedAt: new Date().toISOString(),
      };

      // if posterFile selected and no token, read it as data URL for local preview/storage
      if (posterFile && !token) {
        const reader = new FileReader();
        reader.onload = function(e) {
          newMovie.poster = e.target.result;
          // continue saving locally
          movies.push(newMovie);
          saveMovies(movies);
          renderMovieTable();
          const successMessage = adminState.editingMovieId ? "Movie updated successfully." : "Movie added successfully.";
          resetMovieForm(successMessage, "success");
        };
        reader.readAsDataURL(posterFile);
        return; // handled via reader callback
      }
      // if a local file was selected but no server token, save locally and notify admin to upload via server
      const token = localStorage.getItem('apiToken') || sessionStorage.getItem('apiToken');
      if (file && token) {
        // create movie on server then upload file
        setStatus(formMessage, 'Creating movie on server and uploading video...', '');
        const dto = {
          title: newMovie.title,
          poster: newMovie.poster,
          year: newMovie.year,
          imdbRating: newMovie.imdbRating,
          genre: newMovie.genre,
          runtime: newMovie.runtime,
          plot: newMovie.plot,
          videoUrl: ''
        };

        createMovieOnServer(dto, token).then(async (res) => {
          if (!res || !res.success) {
            setStatus(formMessage, 'Failed to create movie on server.', 'error');
            return;
          }
          const created = res.data;
          try {
            const progressEl = document.getElementById('uploadProgress');
            if (progressEl) progressEl.style.display = 'block';

            // upload poster first (if provided)
            if (posterFile) {
              await uploadPosterToServer(created.id, posterFile, token);
            }

            if (file) {
              await uploadFileToServer(created.id, file, token, (percent) => {
                if (progressEl) progressEl.value = percent;
              });
            }

            // refresh table by reloading from server or update local list
            setStatus(formMessage, 'Movie created and video uploaded successfully.', 'success');
            resetMovieForm();
            renderMovieTable();
          } catch (err) {
            setStatus(formMessage, 'Video upload failed: ' + String(err), 'error');
          } finally {
            const progressEl2 = document.getElementById('uploadProgress');
            if (progressEl2) { progressEl2.style.display = 'none'; progressEl2.value = 0; }
          }
        }).catch((e) => {
          setStatus(formMessage, 'Failed creating movie: ' + String(e), 'error');
        });

        return; // exit because server flow will handle adding
      }

      movies.push(newMovie);
    }

    saveMovies(movies);
    renderMovieTable();
    const successMessage = adminState.editingMovieId ? "Movie updated successfully." : "Movie added successfully.";
    resetMovieForm(successMessage, "success");
  } catch (error) {
    setStatus(formMessage, error.message || "Invalid movie details.", "error");
  }
}

function saveAdvertisement(event) {
  event.preventDefault();
  const adUrlInput = document.getElementById("adUrlInput");
  const adEnabledInput = document.getElementById("adEnabledInput");
  const message = document.getElementById("adFormMessage");

  if (!adUrlInput || !adEnabledInput || !message) {
    return;
  }

  const adUrl = adUrlInput.value.trim();
  if (!adUrl) {
    setStatus(message, "Advertisement URL is required.", "error");
    return;
  }

  const settings = {
    enabled: adEnabledInput.checked,
    url: adUrl,
  };

  const saved = saveAdvertisementSettings(settings);
  if (!saved) {
    setStatus(message, "Unable to save advertisement settings.", "error");
    return;
  }

  setStatus(message, "Advertisement updated successfully.", "success");
  renderAdvertisement();
}

function loadAdvertisementSettings() {
  const settings = getAdvertisementSettings();
  const adUrlInput = document.getElementById("adUrlInput");
  const adEnabledInput = document.getElementById("adEnabledInput");

  if (adUrlInput) {
    adUrlInput.value = settings?.url || "";
  }

  if (adEnabledInput) {
    adEnabledInput.checked = Boolean(settings?.enabled);
  }
}

function bindAdminEvents() {
  const fetchButton = document.getElementById("fetchMovieButton");
  const movieForm = document.getElementById("movieForm");
  const adForm = document.getElementById("adForm");

  const fileInput = document.getElementById("videoFileInput");
  const selectedFile = document.getElementById("selectedFile");
  const uploadProgress = document.getElementById("uploadProgress");
  const posterInput = document.getElementById("posterFileInput");
  const selectedPoster = document.getElementById("selectedPoster");

  if (fileInput) {
    fileInput.addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) {
        selectedFile.textContent = `Selected: ${f.name} (${Math.round(f.size / 1024)} KB)`;
      } else {
        selectedFile.textContent = "No file selected.";
      }
      renderMoviePreview();
    });
  }

  if (posterInput) {
    posterInput.addEventListener("change", (e) => {
      const p = e.target.files && e.target.files[0];
      if (p) {
        selectedPoster.textContent = `Selected: ${p.name} (${Math.round(p.size / 1024)} KB)`;
      } else {
        selectedPoster.textContent = "No poster selected.";
      }
      renderMoviePreview();
    });
  }

  if (fetchButton) {
    fetchButton.addEventListener("click", fetchMovieData);
  }

// ----- server integration helpers -----
async function createMovieOnServer(dto, token) {
  const url = `${API_BASE}/api/admin/movies`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(dto),
  });
  return resp.json();
}

function uploadFileToServer(movieId, file, token, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = `${API_BASE}/api/admin/movies/${movieId}/video`;
    const fd = new FormData();
    fd.append("file", file, file.name);

    xhr.open("POST", url, true);
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && typeof onProgress === "function") {
        const percent = Math.round((e.loaded / e.total) * 100);
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (err) {
          resolve({ success: true, data: {} });
        }
      } else {
        reject(xhr.responseText || xhr.statusText);
      }
    };

    xhr.onerror = () => reject(xhr.statusText || "Upload failed");
    xhr.send(fd);
  });
}

  if (movieForm) {
    movieForm.addEventListener("submit", saveMovie);
  }

  if (adForm) {
    adForm.addEventListener("submit", saveAdvertisement);
  }

  document.getElementById("movieNameInput")?.addEventListener("input", renderMoviePreview);
  document.getElementById("posterUrlInput")?.addEventListener("input", renderMoviePreview);
  document.getElementById("videoUrlInput")?.addEventListener("input", renderMoviePreview);
}

function initializeAdminPage() {
  bindAdminEvents();
  loadAdvertisementSettings();
  renderMovieTable();
  renderMoviePreview();
}

document.addEventListener("DOMContentLoaded", () => {
  initializeAdminPage();
});
