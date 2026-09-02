using System.ComponentModel.DataAnnotations;

namespace MovieApi.DTOs
{
    public class MovieCreateDto
    {
        [Required]
        public string Title { get; set; } = string.Empty;
        public string? Poster { get; set; }
        public string? Year { get; set; }
        public decimal? ImdbRating { get; set; }
        public string? Genre { get; set; }
        public string? Runtime { get; set; }
        public string? Plot { get; set; }
        public string? VideoUrl { get; set; }
    }
}
