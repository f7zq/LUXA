const VIDEO_SOURCE_TYPES = {
  MP4: "mp4",
  HLS: "hls",
  DASH: "dash",
  IFRAME: "iframe",
};

function isLikelyVideoUrl(url) {
  if (!url || typeof url !== "string") {
    return false;
  }

  return /\.(mp4|webm|ogg|m3u8|mpd)(\?.*)?$/i.test(url) || /youtube\.com|vimeo\.com|player\.vimeo\.com/i.test(url);
}

function getVideoSourceType(url) {
  if (!url || typeof url !== "string") {
    return null;
  }

  const trimmed = url.trim();

  if (/\.m3u8(?:\?|$)/i.test(trimmed)) {
    return VIDEO_SOURCE_TYPES.HLS;
  }

  if (/\.mpd(?:\?|$)/i.test(trimmed)) {
    return VIDEO_SOURCE_TYPES.DASH;
  }

  if (/\.mp4(?:\?|$)|\.webm(?:\?|$)|\.ogg(?:\?|$)/i.test(trimmed)) {
    return VIDEO_SOURCE_TYPES.MP4;
  }

  if (/youtube\.com|vimeo\.com|player\.vimeo\.com/i.test(trimmed)) {
    return VIDEO_SOURCE_TYPES.IFRAME;
  }

  return null;
}

function canPlayDirectVideo(url) {
  if (!url) {
    return false;
  }

  const type = getVideoSourceType(url);
  return type === VIDEO_SOURCE_TYPES.MP4 || type === VIDEO_SOURCE_TYPES.IFRAME;
}

function showPlayerFallback(message) {
  const fallback = document.getElementById("playerFallback");
  if (!fallback) {
    return;
  }

  fallback.textContent = message;
  fallback.classList.remove("hidden");
}

function hidePlayerFallback() {
  const fallback = document.getElementById("playerFallback");
  if (!fallback) {
    return;
  }

  fallback.classList.add("hidden");
}

function stopVideoPlayback() {
  const player = document.getElementById("moviePlayer");
  if (!player) {
    return;
  }

  player.pause();
  player.removeAttribute("src");
  player.load();
}

function clearEmbeddedIframes() {
  const player = document.getElementById("moviePlayer");
  if (!player) return;
  const parent = player.parentElement;
  if (!parent) return;
  // remove any previously added iframes
  parent.querySelectorAll('iframe[data-embed="true"]').forEach((f) => f.remove());
  // ensure video element is visible
  player.style.display = "block";
}

function setupVideoElement(videoElement) {
  videoElement.controls = true;
  videoElement.playsInline = true;
  videoElement.preload = "metadata";
}

function loadMp4Video(videoUrl) {
  const videoElement = document.getElementById("moviePlayer");
  if (!videoElement) {
    return;
  }

  clearEmbeddedIframes();
  hidePlayerFallback();
  stopVideoPlayback();
  setupVideoElement(videoElement);

  if (!videoUrl) {
    showPlayerFallback("This video source cannot be embedded here.");
    return;
  }

  videoElement.src = videoUrl;
  videoElement.load();
}

function loadHlsVideo(videoUrl) {
  const videoElement = document.getElementById("moviePlayer");
  if (!videoElement) {
    return;
  }

  clearEmbeddedIframes();
  hidePlayerFallback();
  stopVideoPlayback();
  setupVideoElement(videoElement);

  if (!window.Hls) {
    showPlayerFallback("This video source cannot be embedded here.");
    return;
  }

  if (Hls.isSupported()) {
    const hls = new Hls();
    hls.loadSource(videoUrl);
    hls.attachMedia(videoElement);
    hls.on(Hls.Events.ERROR, (event, data) => {
      if (data.fatal) {
        showPlayerFallback("This video source cannot be embedded here.");
      }
    });
    return;
  }

  showPlayerFallback("This video source cannot be embedded here.");
}

function loadDashVideo(videoUrl) {
  const videoElement = document.getElementById("moviePlayer");
  if (!videoElement) {
    return;
  }

  clearEmbeddedIframes();
  hidePlayerFallback();
  stopVideoPlayback();
  setupVideoElement(videoElement);

  if (!window.dashjs) {
    showPlayerFallback("This video source cannot be embedded here.");
    return;
  }

  try {
    const player = dashjs.MediaPlayer().create();
    player.initialize(videoElement, videoUrl, true);
    player.on(dashjs.MediaPlayer.events.ERROR, () => {
      showPlayerFallback("This video source cannot be embedded here.");
    });
  } catch (error) {
    showPlayerFallback("This video source cannot be embedded here.");
  }
}

function loadEmbeddedVideo(url) {
  const player = document.getElementById("moviePlayer");
  if (!player) {
    return;
  }

  stopVideoPlayback();
  // keep the video element in DOM so we can switch back to it later
  const iframe = document.createElement("iframe");
  iframe.src = url;
  iframe.allow = "autoplay; fullscreen; picture-in-picture";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.title = "Embedded video";
  iframe.setAttribute("allowfullscreen", "true");
  iframe.setAttribute('data-embed', 'true');

  const parent = player.parentElement;
  if (!parent) {
    return;
  }

  // hide native video and append iframe on top
  player.style.display = "none";
  parent.appendChild(iframe);
}

function loadVideoSource(movie) {
  if (!movie || !movie.videoUrl) {
    showPlayerFallback("This video source cannot be embedded here.");
    return;
  }

  const sourceType = getVideoSourceType(movie.videoUrl);

  if (sourceType === VIDEO_SOURCE_TYPES.MP4) {
    loadMp4Video(movie.videoUrl);
    return;
  }

  if (sourceType === VIDEO_SOURCE_TYPES.HLS) {
    loadHlsVideo(movie.videoUrl);
    return;
  }

  if (sourceType === VIDEO_SOURCE_TYPES.DASH) {
    loadDashVideo(movie.videoUrl);
    return;
  }

  if (sourceType === VIDEO_SOURCE_TYPES.IFRAME) {
    loadEmbeddedVideo(movie.videoUrl);
    return;
  }

  showPlayerFallback("This video source cannot be embedded here.");
}

function renderAdvertisement() {
  const adContainer = document.getElementById("adContainer");
  if (!adContainer) {
    return;
  }

  const settings = getAdvertisementSettings();
  if (!settings || !settings.enabled || !settings.url) {
    adContainer.innerHTML = '<div class="ad-fallback">Advertisement unavailable.</div>';
    return;
  }

  try {
    const url = settings.url.trim();
    if (!url) {
      adContainer.innerHTML = '<div class="ad-fallback">Advertisement unavailable.</div>';
      return;
    }

    if (url.includes("youtube.com") || url.includes("vimeo.com") || url.includes("drive.google.com")) {
      const iframe = document.createElement("iframe");
      iframe.src = url;
      iframe.title = "Advertisement";
      iframe.loading = "lazy";
      iframe.setAttribute("allowfullscreen", "true");
      adContainer.innerHTML = "";
      adContainer.appendChild(iframe);
      return;
    }

    const image = document.createElement("img");
    image.src = url;
    image.alt = "Advertisement";
    image.style.width = "100%";
    image.style.borderRadius = "14px";
    image.onerror = () => {
      adContainer.innerHTML = '<div class="ad-fallback">Advertisement unavailable.</div>';
    };

    adContainer.innerHTML = "";
    adContainer.appendChild(image);
  } catch (error) {
    adContainer.innerHTML = '<div class="ad-fallback">Advertisement unavailable.</div>';
  }
}
