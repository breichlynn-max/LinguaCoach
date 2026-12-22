using Microsoft.AspNetCore.Mvc;
namespace LinguaCoach.Api.Controllers;

// Account creation and account lookup belong to the authenticated auth/operator APIs.
// This public controller exposes only a non-sensitive health response.
[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    [HttpGet("test")]
    public IActionResult Test() => Ok(new { message = "Users API is working." });
}
