// quick lil note: backend startup wiring lives here, like cors, db, swagger, and services.
// This using lets us access the AppDbContext class
// that we created inside the Infrastructure project.
using LinguaCoach.Infrastructure.Persistence;
using LinguaCoach.Api.Services.Ai;
using LinguaCoach.Api.Services.Email;
using LinguaCoach.Api.Services.Scenarios;
using LinguaCoach.Api.Services;
// This using gives us access to Entity Framework Core methods,
// including UseNpgsql which connects EF Core to PostgreSQL.
using Microsoft.EntityFrameworkCore;

const string LocalFrontendCorsPolicy = "LocalFrontendCorsPolicy";

// This creates the web application builder.
// It prepares services, configuration, and the app pipeline.
var builder = WebApplication.CreateBuilder(args);

// CORS is configured from environment variables for deployments. Development
// additionally allows local browser and Expo origins on localhost.
builder.Services.AddCors(options =>
{
    options.AddPolicy(LocalFrontendCorsPolicy, policy =>
    {
        policy
            .SetIsOriginAllowed(origin =>
            {
                if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri))
                {
                    return false;
                }

                if (builder.Environment.IsDevelopment() &&
                    (uri.Host == "localhost" || uri.Host == "127.0.0.1"))
                {
                    return true;
                }

                return (builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>())
                    .Contains(origin, StringComparer.OrdinalIgnoreCase);
            })
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

// Add services to the container.
// This enables support for API controllers.
builder.Services.AddControllers();

builder.Services.AddScoped<DemoDataSeeder>();

// Register the AI scenario service.
// This allows controllers to request IAiScenarioService.
// Register the AI scenario service.
// This allows our backend to communicate with the local Ollama model.
builder.Services.AddHttpClient<IAiScenarioService, OllamaAiScenarioService>((serviceProvider, client) =>
{
    // Read configuration values from appsettings.json.
    var configuration = serviceProvider.GetRequiredService<IConfiguration>();

    // Read the local Ollama URL.
    // Default Ollama URL is http://localhost:11434
    var baseUrl = configuration["Ollama:BaseUrl"] ?? "http://localhost:11434";

    // Set the base URL for all Ollama requests.
    client.BaseAddress = new Uri(baseUrl);

    // Give Ollama more time to generate the response.
    // Local AI models can be slow, especially on the first request.
    client.Timeout = TimeSpan.FromMinutes(5);
});

// Register the email service used by forgot password.
// The implementation reads Gmail SMTP settings from configuration.
builder.Services.AddScoped<IEmailService, SmtpEmailService>();

// Register the service that keeps the three starter learner scenarios ready.
builder.Services.AddScoped<IBasicScenarioService, BasicScenarioService>();

// This adds support for endpoint discovery.
// Swagger needs this to detect your API endpoints.
builder.Services.AddEndpointsApiExplorer();

// This enables Swagger generation.
builder.Services.AddSwaggerGen();

// This registers AppDbContext in the dependency injection container.
// It tells the app:
// "Use AppDbContext whenever needed, and connect it to PostgreSQL
// using the connection string named 'Default' from appsettings.json."
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

// This builds the app after all services are registered.
var app = builder.Build();

if (app.Configuration.GetValue<bool>("Database:ApplyMigrations") ||
    app.Configuration.GetValue<bool>("Database:SeedDemoData"))
{
    using var scope = app.Services.CreateScope();
    var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    if (app.Configuration.GetValue<bool>("Database:ApplyMigrations"))
    {
        await context.Database.MigrateAsync();
    }

    if (app.Configuration.GetValue<bool>("Database:SeedDemoData"))
    {
        var seeder = scope.ServiceProvider.GetRequiredService<DemoDataSeeder>();
        await seeder.SeedAsync();
    }
}

// If the app is running in Development mode,
// enable Swagger and the Swagger UI page.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// In Development, Expo Go on a physical phone uses the laptop HTTP LAN URL.
// HTTPS localhost still works directly, but we do not redirect HTTP to HTTPS.
if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

// This enables endpoint routing before CORS, authorization, and controllers.
app.UseRouting();

// This enables the configured CORS policy for incoming requests.
app.UseCors(LocalFrontendCorsPolicy);

// This enables authorization middleware.
// We are not using authentication yet, but this is okay to keep.
app.UseAuthorization();

app.MapGet("/healthz", async (AppDbContext context, ILoggerFactory loggerFactory) =>
{
    try
    {
        var canConnect = await context.Database.CanConnectAsync();
        return canConnect
            ? Results.Ok(new { status = "healthy", database = "connected" })
            : Results.Json(
                new { status = "unhealthy", database = "unavailable" },
                statusCode: StatusCodes.Status503ServiceUnavailable);
    }
    catch (Exception exception)
    {
        loggerFactory.CreateLogger("HealthCheck").LogError(
            exception,
            "Database health check failed.");
        return Results.Json(
            new { status = "unhealthy", database = "unavailable" },
            statusCode: StatusCodes.Status503ServiceUnavailable);
    }
});

// This maps controller routes so API endpoints can work.
app.MapControllers();

// This starts the application.
app.Run();
