using System.Text.Json;
using System.Text.Json.Nodes;
using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

/// <summary>
/// จุดรับข้อมูลจาก c2c_backend_manpower (ยืนยันด้วย API key แบบเดียวกับ Recruitment → Manpower)
/// ทุก request ต้องมี header Idempotency-Key: ส่งซ้ำด้วย key เดิม = ได้ผลเดิม ไม่สร้างซ้ำ
/// </summary>
public static class IntegrationEndpoints
{
    public sealed record StartDateBody(DateOnly StartDate, string? Reason);
    public sealed record ReasonBody(string? Reason);

    public static void MapIntegrationEndpoints(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/integrations/manpower");

        // สร้าง/แก้ไขพนักงานใหม่ (upsert ตาม employeeId)
        g.MapPost("/new-hires", async (HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            await RequireApiKeyAsync(ctx, db, ct);
            var payload = await ReadJsonObjectAsync(ctx.Request, ct);
            return await SendAsync(ctx, db, config, "new_hire.created", payload, ct);
        });

        g.MapPost("/new-hires/{employeeId}/start-date", async (string employeeId, StartDateBody body,
            HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            await RequireApiKeyAsync(ctx, db, ct);
            var payload = new JsonObject
            {
                ["employeeId"] = employeeId,
                ["startDate"] = body.StartDate.ToString("yyyy-MM-dd"),
                ["reason"] = body.Reason,
            };
            return await SendAsync(ctx, db, config, "start_date.changed", payload, ct);
        });

        g.MapPost("/new-hires/{employeeId}/cancel", async (string employeeId, ReasonBody body,
            HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            await RequireApiKeyAsync(ctx, db, ct);
            var payload = new JsonObject { ["employeeId"] = employeeId, ["reason"] = body.Reason };
            return await SendAsync(ctx, db, config, "new_hire.cancelled", payload, ct);
        });
    }

    private static async Task RequireApiKeyAsync(HttpContext ctx, Db db, CancellationToken ct)
    {
        var key = ctx.Request.Headers["X-Api-Key"].FirstOrDefault();
        if (string.IsNullOrEmpty(key))
            throw new ApiException(StatusCodes.Status401Unauthorized, "ต้องมี X-Api-Key");
        var client = await db.ScalarAsync("select onboarding.verify_api_client(@hash, @scope)", ct,
            ("hash", CurrentUser.Sha256Hex(key)), ("scope", "new_hires:write"));
        if (client is null)
            throw new ApiException(StatusCodes.Status401Unauthorized, "API key ไม่ถูกต้อง");
    }

    private static async Task<JsonObject> ReadJsonObjectAsync(HttpRequest req, CancellationToken ct)
    {
        try
        {
            var node = await JsonNode.ParseAsync(req.Body, cancellationToken: ct);
            return node as JsonObject ?? throw new ApiException(StatusCodes.Status400BadRequest, "body ต้องเป็น JSON object");
        }
        catch (JsonException)
        {
            throw new ApiException(StatusCodes.Status400BadRequest, "body ไม่ใช่ JSON ที่ถูกต้อง");
        }
    }

    private static async Task<IResult> SendAsync(HttpContext ctx, Db db, IConfiguration config, string eventType,
        JsonObject payload, CancellationToken ct)
    {
        var idempotencyKey = ctx.Request.Headers["Idempotency-Key"].FirstOrDefault();
        var json = await db.ScalarAsync(
            "select onboarding.receive_manpower_event(@event, @key, @payload::jsonb, @encKey)", ct,
            ("event", eventType), ("key", idempotencyKey), ("payload", payload.ToJsonString()),
            ("encKey", config["Onboarding:EncryptionKey"]));

        using var doc = JsonDocument.Parse(json!);
        var root = doc.RootElement;
        var status = root.GetProperty("status").GetString();
        var duplicate = root.GetProperty("duplicate").GetBoolean();
        var code = status switch
        {
            "failed" => ApiErrors.StatusFor(root.TryGetProperty("sqlstate", out var s) ? s.GetString() : null) switch
            {
                StatusCodes.Status500InternalServerError => StatusCodes.Status422UnprocessableEntity,
                var c => c,
            },
            _ when duplicate => StatusCodes.Status200OK,
            "processed" when root.TryGetProperty("result", out var r) && r.GetString() == "created"
                => StatusCodes.Status201Created,
            _ => StatusCodes.Status200OK,
        };
        return Results.Content(json, "application/json; charset=utf-8", statusCode: code);
    }
}
