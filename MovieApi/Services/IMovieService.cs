using MovieApi.DTOs;

namespace MovieApi.Services
{
    public interface IMovieService
    {
        Task<IEnumerable<MovieDto>> GetAllAsync();
        Task<MovieDto?> GetByIdAsync(Guid id);
        Task<IEnumerable<MovieDto>> SearchAsync(string query);
        Task<IEnumerable<MovieDto>> GetTopRatedAsync(decimal minRating, int limit);
        Task<MovieDto> CreateAsync(MovieCreateDto dto);
        Task<MovieDto?> UpdateAsync(Guid id, MovieUpdateDto dto);
        Task<bool> DeleteAsync(Guid id);
    }
}
