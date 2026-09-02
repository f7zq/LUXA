using Microsoft.EntityFrameworkCore;
using MovieApi.Entities;
using Microsoft.AspNetCore.Identity;

namespace MovieApi.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options)
        {
        }

        public DbSet<Movie> Movies { get; set; } = null!;
        public DbSet<Advertisement> Advertisements { get; set; } = null!;
        public DbSet<User> Users { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // seed advertisement default
            modelBuilder.Entity<Advertisement>().HasData(new Advertisement
            {
                Id = 1,
                Enabled = false,
                Url = null
            });

            // seed some example movies similar to frontend defaults
            modelBuilder.Entity<Movie>().HasData(
                new Movie
                {
                    Id = Guid.Parse("00000000-0000-0000-0000-000000000001"),
                    Title = "Inception",
                    Poster = "https://m.media-amazon.com/images/M/MV5BMjAxMzY3NjcxNF5BMl5BanBnXkFtZTcwNTI5OTM0Mw@@._V1_SX300.jpg",
                    Year = "2010",
                    ImdbRating = 8.8m,
                    Genre = "Sci-Fi, Action",
                    Runtime = "148 min",
                    Plot = "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
                    VideoUrl = "https://www.w3schools.com/html/mov_bbb.mp4",
                    AddedAt = DateTime.UtcNow
                },
                new Movie
                {
                    Id = Guid.Parse("00000000-0000-0000-0000-000000000002"),
                    Title = "Interstellar",
                    Poster = "https://m.media-amazon.com/images/M/MV5BZjdkOTU3MDktN2IxOS00OTgyLWFmMjktY2FiMmZkNWIyODU3XkEyXkFqcGdeQXVyMTMxODk2OTU@._V1_SX300.jpg",
                    Year = "2014",
                    ImdbRating = 8.7m,
                    Genre = "Adventure, Drama",
                    Runtime = "169 min",
                    Plot = "A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival.",
                    VideoUrl = "https://www.w3schools.com/html/movie.mp4",
                    AddedAt = DateTime.UtcNow
                },
                new Movie
                {
                    Id = Guid.Parse("00000000-0000-0000-0000-000000000003"),
                    Title = "The Dark Knight",
                    Poster = "https://m.media-amazon.com/images/M/MV5BMTMxNTMwODM0NF5BMl5BanBnXkFtZTcwODAyMTk2Mw@@._V1_SX300.jpg",
                    Year = "2008",
                    ImdbRating = 9.0m,
                    Genre = "Action, Crime",
                    Runtime = "152 min",
                    Plot = "When the menace known as the Joker emerges, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice.",
                    VideoUrl = "https://www.w3schools.com/html/mov_bbb.mp4",
                    AddedAt = DateTime.UtcNow
                }
            );
        }
    }
}
