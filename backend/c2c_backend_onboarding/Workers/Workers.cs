using System.Net.Http.Json;
using System.Text.Json;
using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Workers;

/// <summary>งานรายวัน: เปลี่ยนสถานะเมื่อถึงวันเริ่มงาน, เตือนงานใกล้ครบกำหนด, ยกระดับงานค้าง, เตือนประเมินโปร</summary>
public sealed class DailyJobsWorker(Db db, IConfiguration config, ILogger<DailyJobsWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        var tz = TimeZoneInfo.FindSystemTimeZoneById(config["Onboarding:TimeZone"] ?? "Asia/Bangkok");
        var runHour = int.Parse(config["Onboarding:DailyJobHour"] ?? "6");
        DateOnly? lastRun = null;

        while (!ct.IsCancellationRequested)
        {
            try
            {
                var now = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, tz);
                var today = DateOnly.FromDateTime(now.DateTime);
                if (now.Hour >= runHour && lastRun != today)
                {
                    // รันซ้ำได้ปลอดภัย: การแจ้งเตือนมี dedupe_key ในฐานข้อมูล
                    var result = await db.ScalarAsync("select onboarding.run_daily_jobs(@today)", ct, ("today", today));
                    log.LogInformation("Daily jobs {Date}: {Result}", today, result);
                    lastRun = today;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Daily jobs failed");
            }
            await Task.Delay(TimeSpan.FromMinutes(5), ct);
        }
    }
}

/// <summary>
/// ส่งการแจ้งเตือนที่อยู่ในคิว
/// ตอนนี้: เขียน log (โหมด demo) — ต่อ SMTP / Google Chat webhook ได้ที่ SendAsync
/// </summary>
public sealed class NotificationWorker(Db db, ILogger<NotificationWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var json = await db.ScalarAsync("select onboarding.claim_notifications(50)", ct);
                using var doc = JsonDocument.Parse(json ?? "[]");
                foreach (var n in doc.RootElement.EnumerateArray())
                {
                    var id = n.GetProperty("id").GetGuid();
                    try
                    {
                        Send(n);
                        await db.ExecAsync("select onboarding.mark_notification(@id, true, null)", ct, ("id", id));
                    }
                    catch (Exception ex)
                    {
                        await db.ExecAsync("select onboarding.mark_notification(@id, false, @err)", ct,
                            ("id", id), ("err", ex.Message));
                    }
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Notification worker failed");
            }
            await Task.Delay(TimeSpan.FromSeconds(30), ct);
        }
    }

    private void Send(JsonElement n)
    {
        // TODO: ส่งจริงตาม channel (email = SMTP ขององค์กร, google_chat = webhook ของทีม)
        log.LogInformation("[notify:{Channel}] to={To} template={Template} payload={Payload}",
            n.GetProperty("channel").GetString(), n.GetProperty("to").ToString(),
            n.GetProperty("template").ToString(), n.GetProperty("payload").GetRawText());
    }
}

/// <summary>
/// ส่งผลกลับ c2c_backend_manpower (onboarding.started, probation.passed, ...)
/// ทำงานเมื่อตั้งค่า Manpower:CallbackUrl เท่านั้น — ระหว่างนี้ event รอใน integration_outbox
/// </summary>
public sealed class OutboxWorker(Db db, IHttpClientFactory http, IConfiguration config, ILogger<OutboxWorker> log)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        var url = config["Manpower:CallbackUrl"];
        if (string.IsNullOrWhiteSpace(url))
        {
            log.LogInformation("Manpower:CallbackUrl not set — outbox events stay pending");
            return;
        }
        var client = http.CreateClient("manpower");
        client.DefaultRequestHeaders.Add("X-Api-Key", config["Manpower:CallbackApiKey"] ?? "");

        while (!ct.IsCancellationRequested)
        {
            try
            {
                var json = await db.ScalarAsync("select onboarding.claim_outbox(20)", ct);
                using var doc = JsonDocument.Parse(json ?? "[]");
                foreach (var e in doc.RootElement.EnumerateArray())
                {
                    var id = e.GetProperty("id").GetInt64();
                    int? code = null;
                    string? error = null;
                    try
                    {
                        using var res = await client.PostAsJsonAsync(url, new
                        {
                            eventType = e.GetProperty("eventType").GetString(),
                            idempotencyKey = $"onboarding-outbox-{id}",
                            payload = e.GetProperty("payload"),
                        }, ct);
                        code = (int)res.StatusCode;
                        if (!res.IsSuccessStatusCode) error = $"HTTP {code}";
                    }
                    catch (HttpRequestException ex)
                    {
                        error = ex.Message;
                    }
                    await db.ExecAsync("select onboarding.mark_outbox(@id, @ok, @code, @err)", ct,
                        ("id", id), ("ok", error is null), ("code", code), ("err", error));
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                log.LogError(ex, "Outbox worker failed");
            }
            await Task.Delay(TimeSpan.FromSeconds(30), ct);
        }
    }
}
