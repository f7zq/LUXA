using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieApi.Data;
using MovieApi.DTOs;
using MovieApi.Entities;

namespace MovieApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AdsController : ControllerBase
    {
        private readonly ApplicationDbContext _db;

        public AdsController(ApplicationDbContext db)
        {
            _db = db;
        }

        [HttpGet]
        public IActionResult Get()
        {
            var ad = _db.Advertisements.FirstOrDefault();
            return Ok(new ApiResponse<Advertisement> { Success = true, Data = ad, Message = "Advertisement settings." });
        }

        [HttpPut]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> Update([FromBody] Advertisement model)
        {
            var existing = _db.Advertisements.FirstOrDefault();
            if (existing == null)
            {
                _db.Advertisements.Add(model);
            }
            else
            {
                existing.Enabled = model.Enabled;
                existing.Url = model.Url;
            }

            await _db.SaveChangesAsync();
            return Ok(new ApiResponse<Advertisement> { Success = true, Data = model, Message = "Advertisement updated." });
        }
    }
}
