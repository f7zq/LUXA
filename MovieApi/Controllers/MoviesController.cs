using Microsoft.AspNetCore.Mvc;
using MovieApi.Services;
using MovieApi.DTOs;

namespace MovieApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class MoviesController : ControllerBase
    {
        private readonly IMovieService _movies;

        public MoviesController(IMovieService movies)
        {
            _movies = movies;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var items = await _movies.GetAllAsync();
            return Ok(new ApiResponse<IEnumerable<MovieDto>> { Success = true, Data = items, Message = "Movies retrieved." });
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var m = await _movies.GetByIdAsync(id);
            if (m == null) return NotFound(new ApiResponse<object> { Success = false, Message = "Movie not found." });
            return Ok(new ApiResponse<MovieDto> { Success = true, Data = m, Message = "Movie retrieved." });
        }

        [HttpGet("search")]
        public async Task<IActionResult> Search([FromQuery] string q)
        {
            var results = await _movies.SearchAsync(q);
            return Ok(new ApiResponse<IEnumerable<MovieDto>> { Success = true, Data = results, Message = "Search results." });
        }

        [HttpGet("top-rated")]
        public async Task<IActionResult> TopRated([FromQuery] decimal minRating = 8.0m, [FromQuery] int limit = 5)
        {
            var list = await _movies.GetTopRatedAsync(minRating, limit);
            return Ok(new ApiResponse<IEnumerable<MovieDto>> { Success = true, Data = list, Message = "Top rated movies." });
        }
    }
}
