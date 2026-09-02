using MovieApi.DTOs;

namespace MovieApi.Services
{
    public interface IAuthService
    {
        Task<AuthResponseDto?> LoginAsync(AuthRequestDto dto);
        Task<bool> RegisterAsync(AuthRequestDto dto, string role = "Admin");
    }
}
