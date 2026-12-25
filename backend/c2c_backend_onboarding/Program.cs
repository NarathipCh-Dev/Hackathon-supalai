using C2C.Onboarding.Endpoints;
using C2C.Onboarding.Infrastructure;
using C2C.Onboarding.Workers;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Onboarding")
    ?? throw new InvalidOperationException("ต้องตั้งค่า ConnectionStrings:Onboarding");

builder.Services.AddSingleton(NpgsqlDataSource.Create(connectionString));
builder.Services.AddSingleton<Db>();
builder.Services.AddScoped<CurrentUser>();
builder.Services.AddHttpClient("manpower");
builder.Services.AddHostedService<DailyJobsWorker>();
builder.Services.AddHostedService<NotificationWorker>();
builder.Services.AddHostedService<OutboxWorker>();

// frontend (Next.js) เรียกจากโดเมนอื่นได้ตามที่ตั้งค่า
var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:3000"];
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

app.UseApiErrors();
app.UseCors();

// ลงทะเบียน API key ของ Manpower (เก็บแค่ hash; ค่าจริงอยู่ใน env / secret store ไม่อยู่ใน Git)
var manpowerKey = app.Configuration["Onboarding:ManpowerApiKey"];
if (!string.IsNullOrWhiteSpace(manpowerKey))
{
    var db = app.Services.GetRequiredService<Db>();
    await db.ExecAsync("select onboarding.upsert_api_client('c2c_backend_manpower', @hash, array['new_hires:write'])",
        CancellationToken.None, ("hash", CurrentUser.Sha256Hex(manpowerKey)));
}
if (string.IsNullOrWhiteSpace(app.Configuration["Onboarding:EncryptionKey"]))
    app.Logger.LogWarning("Onboarding:EncryptionKey ยังไม่ได้ตั้งค่า — จะรับเลขบัตรประชาชนไม่ได้");

app.MapGet("/health", async (Db db, CancellationToken ct) =>
    Results.Ok(new { status = "ok", db = await db.ScalarAsync("select 'ok'", ct) }));

var api = app.MapGroup("/api/v1");
api.MapIntegrationEndpoints();
api.MapNewHireEndpoints();
api.MapTaskEndpoints();
api.MapPortalEndpoints();
api.MapDocumentEndpoints();
api.MapAdminEndpoints();

app.Run();
