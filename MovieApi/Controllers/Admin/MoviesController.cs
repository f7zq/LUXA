using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieApi.DTOs;
using MovieApi.Services;

namespace MovieApi.Controllers.Admin
{
    [ApiController]
    [Route("api/admin/movies")]
    [Authorize(Roles = "Admin")]
    public class MoviesController : ControllerBase
    {
        private readonly IMovieService _movies;
        private readonly MovieApi.Data.ApplicationDbContext _db;
        private readonly IWebHostEnvironment _env;
        private readonly IConfiguration _config;

        public MoviesController(IMovieService movies, MovieApi.Data.ApplicationDbContext db, IWebHostEnvironment env, IConfiguration config)
        {
            _movies = movies;
            _db = db;
            _env = env;
            _config = config;
        }

        [HttpPost]
        public async Task<IActionResult> Create([FromBody] MovieCreateDto dto)
        {
            var created = await _movies.CreateAsync(dto);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, new ApiResponse<MovieDto> { Success = true, Data = created, Message = "Movie created." });
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(Guid id)
        {
            var m = await _movies.GetByIdAsync(id);
            if (m == null) return NotFound(new ApiResponse<object> { Success = false, Message = "Movie not found." });
            return Ok(new ApiResponse<MovieDto> { Success = true, Data = m });
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Update(Guid id, [FromBody] MovieUpdateDto dto)
        {
            var updated = await _movies.UpdateAsync(id, dto);
            if (updated == null) return NotFound(new ApiResponse<object> { Success = false, Message = "Movie not found." });
            return Ok(new ApiResponse<MovieDto> { Success = true, Data = updated, Message = "Movie updated." });
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            var ok = await _movies.DeleteAsync(id);
            if (!ok) return NotFound(new ApiResponse<object> { Success = false, Message = "Movie not found." });
            return Ok(new ApiResponse<object> { Success = true, Message = "Movie deleted." });
        }

        [HttpPost("{id}/video")]
        public async Task<IActionResult> UploadVideo(Guid id, IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest(new ApiResponse<object> { Success = false, Message = "No file uploaded." });
            }

            // validate movie exists
            var movie = await _db.Movies.FindAsync(id);
            if (movie == null)
            {
                return NotFound(new ApiResponse<object> { Success = false, Message = "Movie not found." });
            }

            // validate size
            var maxMb = _config.GetValue<long>("UploadSettings:MaximumVideoSizeMB", 2048);
            var maxBytes = maxMb * 1024 * 1024;
            if (file.Length > maxBytes)
            {
                return BadRequest(new ApiResponse<object> { Success = false, Message = $"File too large. Maximum is {maxMb} MB." });
            }

            // validate extension
            var permittedExtensions = new[] { ".mp4", ".webm", ".mov", ".mkv" };
            var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (string.IsNullOrEmpty(ext) || !permittedExtensions.Contains(ext))
            {
                return BadRequest(new ApiResponse<object> { Success = false, Message = "Invalid file extension." });
            }

            // validate file signature (basic check)
            if (!await IsLikelyVideoFile(file))
            {
                return BadRequest(new ApiResponse<object> { Success = false, Message = "Uploaded file does not appear to be a valid video." });
            }

            // ensure upload folder exists
            var uploadRoot = Path.Combine(_env.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"), "uploads", "videos");
            if (!Directory.Exists(uploadRoot)) Directory.CreateDirectory(uploadRoot);

            // generate unique filename
            var fileName = $"{Guid.NewGuid()}{ext}";
            var filePath = Path.Combine(uploadRoot, fileName);

            // save file
            try
            {
                await using (var stream = System.IO.File.Create(filePath))
                {
                    // copy stream from upload
                    await file.CopyToAsync(stream);
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new ApiResponse<object> { Success = false, Message = "Failed to save file.", Errors = new[] { ex.Message } });
            }

            // delete previous uploaded file if exists and is local
            try
            {
                if (!string.IsNullOrWhiteSpace(movie.VideoUrl) && movie.VideoUrl.StartsWith("/uploads/videos/", StringComparison.OrdinalIgnoreCase))
                {
                    var prev = movie.VideoUrl.Replace("/", Path.DirectorySeparatorChar.ToString()).TrimStart(Path.DirectorySeparatorChar);
                    var prevPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", prev.Replace(Path.AltDirectorySeparatorChar, Path.DirectorySeparatorChar));
                    if (System.IO.File.Exists(prevPath))
                    {
                        System.IO.File.Delete(prevPath);
                    }
                }
            }
            catch
            {
                // ignore deletion errors
            }

            // set new VideoUrl on movie (public relative path)
            movie.VideoUrl = $"/uploads/videos/{fileName}";
            await _db.SaveChangesAsync();

            return Ok(new ApiResponse<object> { Success = true, Message = "Video uploaded successfully", Data = new { videoUrl = movie.VideoUrl } });
        }

        [HttpPost("{id}/poster")]
        public async Task<IActionResult> UploadPoster(Guid id, IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest(new ApiResponse<object> { Success = false, Message = "No file uploaded." });
            }

            // validate movie exists
            var movie = await _db.Movies.FindAsync(id);
            if (movie == null)
            {
                return NotFound(new ApiResponse<object> { Success = false, Message = "Movie not found." });
            }

            // validate size
            var maxMb = _config.GetValue<long>("UploadSettings:MaximumImageSizeMB", 10);
            var maxBytes = maxMb * 1024 * 1024;
            if (file.Length > maxBytes)
            {
                return BadRequest(new ApiResponse<object> { Success = false, Message = $"File too large. Maximum is {maxMb} MB." });
            }

            // validate extension
            var permittedExtensions = new[] { ".jpg", ".jpeg", ".png", ".webp", ".gif" };
            var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (string.IsNullOrEmpty(ext) || !permittedExtensions.Contains(ext))
            {
                return BadRequest(new ApiResponse<object> { Success = false, Message = "Invalid file extension." });
            }

            // validate file signature
            if (!await IsLikelyImageFile(file))
            {
                return BadRequest(new ApiResponse<object> { Success = false, Message = "Uploaded file does not appear to be a valid image." });
            }

            // ensure upload folder exists
            var uploadRoot = Path.Combine(_env.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"), "uploads", "posters");
            if (!Directory.Exists(uploadRoot)) Directory.CreateDirectory(uploadRoot);

            // generate unique filename
            var fileName = $"{Guid.NewGuid()}{ext}";
            var filePath = Path.Combine(uploadRoot, fileName);

            // save file
            try
            {
                await using (var stream = System.IO.File.Create(filePath))
                {
                    await file.CopyToAsync(stream);
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new ApiResponse<object>
                {
                    Success = false,
                    Message = "Failed to save file.",
                    Errors = new[] { ex.Message }
                });
            }

            // delete previous uploaded file if exists and is local
            try
            {
                if (!string.IsNullOrWhiteSpace(movie.Poster) &&
                    movie.Poster.StartsWith(
                        "/uploads/posters/",
                        StringComparison.OrdinalIgnoreCase))
                {
                    var prev = movie.Poster
                        .Replace(
                            "/",
                            Path.DirectorySeparatorChar.ToString())
                        .TrimStart(Path.DirectorySeparatorChar);

                    var prevPath = Path.Combine(
                        Directory.GetCurrentDirectory(),
                        "wwwroot",
                        prev.Replace(
                            Path.AltDirectorySeparatorChar,
                            Path.DirectorySeparatorChar));

                    if (System.IO.File.Exists(prevPath))
                    {
                        System.IO.File.Delete(prevPath);
                    }
                }
            }
            catch
            {
                // Ignore deletion errors
            }

            // Set new Poster path
            movie.Poster = $"/uploads/posters/{fileName}";

            await _db.SaveChangesAsync();

            return Ok(new ApiResponse<object>
            {
                Success = true,
                Message = "Poster uploaded successfully",
                Data = new
                {
                    posterUrl = movie.Poster
                }
            });
        } // <-- تم إغلاق دالة UploadPoster هنا بشكل صحيح

        // الدوال المساعدة أصبحت مستقلة هنا
        private static async Task<bool> IsLikelyVideoFile(IFormFile file)
        {
            try
            {
                using var stream = file.OpenReadStream();
                var header = new byte[12];

                var read = await stream.ReadAsync(header, 0, header.Length);

                // MP4 / QuickTime -> 'ftyp' at position 4
                if (read >= 8 &&
                    header[4] == 'f' &&
                    header[5] == 't' &&
                    header[6] == 'y' &&
                    header[7] == 'p')
                {
                    return true;
                }

                // WebM / MKV -> EBML header
                if (read >= 4 &&
                    header[0] == 0x1A &&
                    header[1] == 0x45 &&
                    header[2] == 0xDF &&
                    header[3] == 0xA3)
                {
                    return true;
                }

                return true;
            }
            catch
            {
                return false;
            }
        }

        private static async Task<bool> IsLikelyImageFile(IFormFile file)
        {
            try
            {
                using var stream = file.OpenReadStream();
                var header = new byte[12];

                var read = await stream.ReadAsync(header, 0, header.Length);

                // JPG
                if (read >= 3 &&
                    header[0] == 0xFF &&
                    header[1] == 0xD8 &&
                    header[2] == 0xFF)
                {
                    return true;
                }

                // PNG
                if (read >= 8 &&
                    header[0] == 0x89 &&
                    header[1] == 0x50 &&
                    header[2] == 0x4E &&
                    header[3] == 0x47)
                {
                    return true;
                }

                // GIF
                if (read >= 6 &&
                    header[0] == 0x47 &&
                    header[1] == 0x49 &&
                    header[2] == 0x46)
                {
                    return true;
                }

                // WEBP
                if (read >= 12 &&
                    header[0] == 0x52 &&
                    header[1] == 0x49 &&
                    header[2] == 0x46 &&
                    header[8] == 0x57 &&
                    header[9] == 0x45 &&
                    header[10] == 0x42 &&
                    header[11] == 0x50)
                {
                    return true;
                }

                return false;
            }
            catch
            {
                return false;
            }
        }
    }
}