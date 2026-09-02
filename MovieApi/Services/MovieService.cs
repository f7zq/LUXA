using Microsoft.EntityFrameworkCore;
using MovieApi.Data;
using MovieApi.DTOs;
using MovieApi.Entities;

namespace MovieApi.Services
{
    public class MovieService : IMovieService
    {
        private readonly ApplicationDbContext _db;

        public MovieService(ApplicationDbContext db)
        {
            _db = db;
        }

        public async Task<MovieDto> CreateAsync(MovieCreateDto dto)
        {
            var entity = new Movie
            {
                Id = Guid.NewGuid(),
                Title = dto.Title,
                Poster = dto.Poster,
                Year = dto.Year,
                ImdbRating = dto.ImdbRating ?? 0,
                Genre = dto.Genre,
                Runtime = dto.Runtime,
                Plot = dto.Plot,
                VideoUrl = dto.VideoUrl,
                AddedAt = DateTime.UtcNow
            };

            _db.Movies.Add(entity);
            await _db.SaveChangesAsync();

            return Map(entity);
        }

        public async Task<bool> DeleteAsync(Guid id)
        {
            var e = await _db.Movies.FindAsync(id);
            if (e == null) return false;
            _db.Movies.Remove(e);
            await _db.SaveChangesAsync();
            return true;
        }

        public async Task<IEnumerable<MovieDto>> GetAllAsync()
        {
            return await _db.Movies.OrderByDescending(m => m.AddedAt).Select(m => Map(m)).ToListAsync();
        }

        public async Task<MovieDto?> GetByIdAsync(Guid id)
        {
            var m = await _db.Movies.FindAsync(id);
            return m == null ? null : Map(m);
        }

        public async Task<IEnumerable<MovieDto>> GetTopRatedAsync(decimal minRating, int limit)
        {
            return await _db.Movies.Where(m => m.ImdbRating >= minRating).OrderByDescending(m => m.ImdbRating).Take(limit).Select(m => Map(m)).ToListAsync();
        }

        public async Task<IEnumerable<MovieDto>> SearchAsync(string query)
        {
            var q = (query ?? string.Empty).Trim().ToLower();
            if (string.IsNullOrWhiteSpace(q))
            {
                return await GetAllAsync();
            }

            return await _db.Movies.Where(m => m.Title.ToLower().Contains(q)).OrderByDescending(m => m.AddedAt).Select(m => Map(m)).ToListAsync();
        }

        public async Task<MovieDto?> UpdateAsync(Guid id, MovieUpdateDto dto)
        {
            var e = await _db.Movies.FindAsync(id);
            if (e == null) return null;

            if (!string.IsNullOrWhiteSpace(dto.Title)) e.Title = dto.Title!;
            if (!string.IsNullOrWhiteSpace(dto.Poster)) e.Poster = dto.Poster;
            if (!string.IsNullOrWhiteSpace(dto.Year)) e.Year = dto.Year;
            if (dto.ImdbRating.HasValue) e.ImdbRating = dto.ImdbRating.Value;
            if (!string.IsNullOrWhiteSpace(dto.Genre)) e.Genre = dto.Genre;
            if (!string.IsNullOrWhiteSpace(dto.Runtime)) e.Runtime = dto.Runtime;
            if (!string.IsNullOrWhiteSpace(dto.Plot)) e.Plot = dto.Plot;
            if (!string.IsNullOrWhiteSpace(dto.VideoUrl)) e.VideoUrl = dto.VideoUrl!;

            await _db.SaveChangesAsync();

            return Map(e);
        }

        private static MovieDto Map(Movie m) => new MovieDto
        {
            Id = m.Id,
            Title = m.Title,
            Poster = m.Poster,
            Year = m.Year,
            ImdbRating = m.ImdbRating,
            Genre = m.Genre,
            Runtime = m.Runtime,
            Plot = m.Plot,
            VideoUrl = m.VideoUrl,
            AddedAt = m.AddedAt
        };
    }
}
