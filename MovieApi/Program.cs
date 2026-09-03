    using Microsoft.AspNetCore.Authentication.JwtBearer;
    using Microsoft.EntityFrameworkCore;
    using Microsoft.IdentityModel.Tokens;
    using Microsoft.OpenApi.Models;
    using MovieApi.Data;
    using MovieApi.Helpers;
    using MovieApi.Services;
    using System.Text;

    var builder = WebApplication.CreateBuilder(args);

    // configuration
    builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));
    var jwt = builder.Configuration.GetSection("Jwt").Get<JwtSettings>() ?? new JwtSettings();

    // Load sensitive settings from environment when available
    var envJwtKey = Environment.GetEnvironmentVariable("JWT_KEY");
    if (!string.IsNullOrWhiteSpace(envJwtKey))
    {
        jwt.Key = envJwtKey;
    }

    // fail early if JWT key is not configured securely
    if (string.IsNullOrWhiteSpace(jwt.Key) || jwt.Key.Contains("CHANGE_THIS"))
    {
        // require operator to set JWT_KEY environment variable in dev/production
        Console.WriteLine("ERROR: JWT key is not configured. Set environment variable JWT_KEY with a strong secret.");
        throw new InvalidOperationException("JWT key is not configured. Set JWT_KEY environment variable.");
    }

    // db
    builder.Services.AddDbContext<ApplicationDbContext>(options =>
        options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

    // services
    builder.Services.AddScoped<IMovieService, MovieService>();
    builder.Services.AddScoped<IAuthService, AuthService>();

    // identity helpers
    builder.Services.AddScoped<Microsoft.AspNetCore.Identity.IPasswordHasher<MovieApi.Entities.User>, Microsoft.AspNetCore.Identity.PasswordHasher<MovieApi.Entities.User>>();

    // auth
    var keyBytes = Encoding.UTF8.GetBytes(jwt.Key ?? "");
    builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.RequireHttpsMetadata = false;
        options.SaveToken = true;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwt.Issuer,
            ValidAudience = jwt.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(keyBytes)
        };
    });

    builder.Services.AddAuthorization();

    // configure multipart size limits from UploadSettings
    var uploadSettings = builder.Configuration.GetSection("UploadSettings").Get<MovieApi.Helpers.UploadSettings>() ?? new MovieApi.Helpers.UploadSettings();
    // configure Kestrel request body size
    builder.WebHost.ConfigureKestrel(options =>
    {
        options.Limits.MaxRequestBodySize = uploadSettings.MaximumVideoSizeMB * 1024 * 1024; // bytes
    });

    // configure form options for multipart uploads
    builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(options =>
    {
        options.MultipartBodyLengthLimit = uploadSettings.MaximumVideoSizeMB * 1024 * 1024; // bytes
    });

    builder.Services.AddControllers();

    // register HttpClient for OMDb proxy
    builder.Services.AddHttpClient();

    // swagger
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(c =>
    {
        c.SwaggerDoc("v1", new OpenApiInfo { Title = "MovieApi", Version = "v1" });
        var jwtScheme = new OpenApiSecurityScheme
        {
            Name = "Authorization",
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            In = ParameterLocation.Header,
            Description = "JWT Authorization header using the Bearer scheme."
        };
        c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
        {
            Name = "Authorization",
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            In = ParameterLocation.Header,
            Description = "أدخل الـ JWT Token هنا"
        });

        c.AddSecurityRequirement(new OpenApiSecurityRequirement
{
    {
        new OpenApiSecurityScheme
        {
            Reference = new OpenApiReference
            {
                Type = ReferenceType.SecurityScheme,
                Id = "Bearer"
            }
        },
        Array.Empty<string>()
    }
});
    });

    // CORS - allow local development origins
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("DefaultCors", policy =>
        {
            policy.AllowAnyHeader().AllowAnyMethod().AllowCredentials().WithOrigins("http://localhost:5500", "http://127.0.0.1:5500", "http://localhost:5000");
        });
    });

    var app = builder.Build();

    // ensure wwwroot exists for static files
    var wwwroot = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
    if (!Directory.Exists(wwwroot)) Directory.CreateDirectory(wwwroot);

    app.UseStaticFiles();

    // apply migrations at startup (best effort - may fail if no SQL localdb)
    using (var scope = app.Services.CreateScope())
    {
        try
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            db.Database.Migrate();

            // seed admin user only if ADMIN_EMAIL and ADMIN_PASSWORD are provided as env vars
            var authService = scope.ServiceProvider.GetRequiredService<IAuthService>();
            var usersExist = db.Users.Any();
            var adminEmail = Environment.GetEnvironmentVariable("ADMIN_EMAIL");
            var adminPassword = Environment.GetEnvironmentVariable("ADMIN_PASSWORD");
            if (!usersExist && !string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword))
            {
                authService.RegisterAsync(new MovieApi.DTOs.AuthRequestDto { Email = adminEmail, Password = adminPassword }, "Admin").GetAwaiter().GetResult();
            }
        }
        catch
        {
            // swallow - migration may not be possible in this environment
        }
    }

if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
}

app.UseSwagger();
app.UseSwaggerUI();

app.UseHttpsRedirection();
    app.UseCors("DefaultCors");
    app.UseAuthentication();
    app.UseAuthorization();

    app.MapControllers();

    app.Run();
