using Microsoft.AspNetCore.Mvc;
using MovieApi.DTOs;
using MovieApi.Services;

namespace MovieApi.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _auth;

        public AuthController(IAuthService auth)
        {
            _auth = auth;
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] AuthRequestDto dto)
        {
            var ok = await _auth.RegisterAsync(dto);
            if (!ok) return BadRequest(new ApiResponse<object> { Success = false, Message = "Unable to register. Email may already exist." });
            return Ok(new ApiResponse<object> { Success = true, Message = "Registered." });
        }

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] AuthRequestDto dto)
        {
            var res = await _auth.LoginAsync(dto);
            if (res == null) return Unauthorized(new ApiResponse<object> { Success = false, Message = "Invalid credentials." });
            return Ok(new ApiResponse<AuthResponseDto> { Success = true, Data = res, Message = "Authenticated." });
        }
    }
}
