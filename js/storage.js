const STORAGE_KEYS = {
  movies: "movieLibrary",
  ads: "movieAds",
};

const SITE_NAME = "movie night";
const TOP_RATED_MINIMUM = 8.0;

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function readStorage(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return safeParse(stored, fallback);
  } catch (error) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

function getMovies() {
  return readStorage(STORAGE_KEYS.movies, []);
}

function saveMovies(movies) {
  return writeStorage(STORAGE_KEYS.movies, movies);
}

function getAdvertisementSettings() {
  return readStorage(STORAGE_KEYS.ads, {
    enabled: false,
    url: "",
  });
}

function saveAdvertisementSettings(settings) {
  return writeStorage(STORAGE_KEYS.ads, settings);
}

function seedDefaultMovies() {
  const existingMovies = getMovies();

  if (Array.isArray(existingMovies) && existingMovies.length > 0) {
    return existingMovies;
  }

  const defaultMovies = [
    {
      id: "movie-inception",
      title: "Inception",
      poster:
        "https://m.media-amazon.com/images/M/MV5BMjAxMzY3NjcxNF5BMl5BanBnXkFtZTcwNTI5OTM0Mw@@._V1_SX300.jpg",
      year: "2010",
      imdbRating: 8.8,
      genre: "Sci-Fi, Action",
      runtime: "148 min",
      plot:
        "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
      videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
      addedAt: new Date().toISOString(),
    },
    {
      id: "movie-interstellar",
      title: "Interstellar",
      poster:
        "https://m.media-amazon.com/images/M/MV5BZjdkOTU3MDktN2IxOS00OTgyLWFmMjktY2FiMmZkNWIyODU3XkEyXkFqcGdeQXVyMTMxODk2OTU@._V1_SX300.jpg",
      year: "2014",
      imdbRating: 8.7,
      genre: "Adventure, Drama",
      runtime: "169 min",
      plot:
        "A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival.",
      videoUrl: "https://www.w3schools.com/html/movie.mp4",
      addedAt: new Date().toISOString(),
    },
    {
      id: "movie-dark-knight",
      title: "The Dark Knight",
      poster:
        "https://m.media-amazon.com/images/M/MV5BMTMxNTMwODM0NF5BMl5BanBnXkFtZTcwODAyMTk2Mw@@._V1_SX300.jpg",
      year: "2008",
      imdbRating: 9.0,
      genre: "Action, Crime",
      runtime: "152 min",
      plot:
        "When the menace known as the Joker emerges, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice.",
      videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
      addedAt: new Date().toISOString(),
    },
    {
      id: "movie-avatar",
      title: "Avatar",
      poster:
        "https://m.media-amazon.com/images/M/MV5BMTYwOTEwNjAzMl5BMl5BanBnXkFtZTcwODc5MTUwMw@@._V1_SX300.jpg",
      year: "2009",
      imdbRating: 7.9,
      genre: "Action, Adventure",
      runtime: "162 min",
      plot:
        "A paraplegic Marine dispatched to the moon Pandora becomes torn between following his orders and protecting the world he feels is his home.",
      videoUrl: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      addedAt: new Date().toISOString(),
    },
  ];

  writeStorage(STORAGE_KEYS.movies, defaultMovies);
  return defaultMovies;
}

function ensureDefaultMovies() {
  return seedDefaultMovies();
}

function formatRating(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return "N/A";
  }

  return numeric.toFixed(1);
}
