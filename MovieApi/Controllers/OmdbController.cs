using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using System.Net.Http.Headers;

namespace MovieApi.Controllers
{
    [ApiController]
    [Route("api/admin/omdb")]
    [Authorize(Roles = "Admin")]
    public class OmdbController : ControllerBase
    {
        private readonly IConfiguration _config;
        private readonly IHttpClientFactory _clientFactory;

        public OmdbController(IConfiguration config, IHttpClientFactory clientFactory)
        {
            _config = config;
            _clientFactory = clientFactory;
        }

        [HttpGet]
        public async Task<IActionResult> Get([FromQuery] string t)
        {
            if (string.IsNullOrWhiteSpace(t))
            {
                return BadRequest(new { success = false, message = "Missing title" });
            }

            var key = _config["Omdb:ApiKey"] ?? Environment.GetEnvironmentVariable("OMDB_API_KEY");
            if (string.IsNullOrWhiteSpace(key))
            {
                return StatusCode(500, new { success = false, message = "OMDb API key not configured on server." });
            }

            var client = _clientFactory.CreateClient();
            var url = $"http://www.omdbapi.com/?apikey={key}&t={System.Net.WebUtility.UrlEncode(t)}";
            try
            {
                var resp = await client.GetAsync(url);
                var body = await resp.Content.ReadAsStringAsync();
                return Content(body, "application/json");
            }
            catch
            {
                return StatusCode(502, new { success = false, message = "Failed to fetch OMDb data." });
            }
        }
    }
}
