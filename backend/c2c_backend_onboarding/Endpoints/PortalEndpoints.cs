using System.Text.Json;
using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

/// <summary>
/// พอร์ทัลพนักงานใหม่ (มือถือ)
/// ตอนนี้: Auth:Mode = Demo ใช้ header X-Demo-NewHire: &lt;employeeId&gt;
/// แผน: ก่อนเริ่มงาน login ด้วย OTP ทางอีเมลส่วนตัว (ตาราง portal_accounts / otp_codes) และย้ายไป SSO เมื่อ IT สร้างบัญชีแล้ว
/// </summary>
public static class PortalEndpoints
{
    public sealed record SubmitDocumentBody(string FileName, string? MimeType, long? SizeBytes, JsonElement? OcrResult);

    public static void MapPortalEndpoints(this RouteGroupBuilder api)
    {
        // รายชื่อพนักงานที่เปิดบัญชีพอร์ทัลแล้วจริงใน DB (ใช้สลับบัญชีในโหมด Demo แทนการ hardcode 3 คน)
        api.MapGet("/portal/hires", (Db db, IConfiguration config, CancellationToken ct) =>
        {
            if (!(config["Auth:Mode"] ?? "Demo").Equals("Demo", StringComparison.OrdinalIgnoreCase))
                throw new ApiException(StatusCodes.Status403Forbidden, "ใช้ได้เฉพาะโหมด Demo");
            return db.JsonResultAsync("select onboarding.api_portal_hires()", ct);
        });

        api.MapGet("/portal/home", async (HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            var hireId = await RequireNewHireAsync(ctx, db, config, ct);
            return await db.JsonResultAsync("select onboarding.api_portal_home(@id)", ct, ("id", hireId));
        });

        api.MapPost("/portal/documents/{code}/submit", async (string code, SubmitDocumentBody body,
            HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            var hireId = await RequireNewHireAsync(ctx, db, config, ct);
            var ocrJson = body.OcrResult is { ValueKind: not JsonValueKind.Undefined and not JsonValueKind.Null } o
                ? o.GetRawText()
                : null;
            return await db.JsonResultAsync(
                "select onboarding.portal_submit_document(@hire, @code, @file, @mime, @size, @ocr::jsonb)", ct,
                ("hire", hireId), ("code", code), ("file", body.FileName),
                ("mime", body.MimeType), ("size", body.SizeBytes), ("ocr", ocrJson));
        });

        api.MapPost("/portal/tasks/{taskId:guid}/complete", async (Guid taskId,
            HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            var hireId = await RequireNewHireAsync(ctx, db, config, ct);
            return await db.JsonResultAsync("select onboarding.portal_complete_task(@hire, @task)", ct,
                ("hire", hireId), ("task", taskId));
        });
    }

    private static async Task<Guid> RequireNewHireAsync(HttpContext ctx, Db db, IConfiguration config, CancellationToken ct)
    {
        if (!(config["Auth:Mode"] ?? "Demo").Equals("Demo", StringComparison.OrdinalIgnoreCase))
            throw new ApiException(StatusCodes.Status501NotImplemented, "ยังไม่ได้เปิดการเข้าสู่ระบบด้วย OTP");

        var employeeId = ctx.Request.Headers["X-Demo-NewHire"].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(employeeId))
            throw new ApiException(StatusCodes.Status401Unauthorized, "กรุณาเข้าสู่ระบบ");

        var id = await db.ScalarAsync(
            """
            select h.id from onboarding.new_hires h
            join onboarding.portal_accounts a on a.new_hire_id = h.id and a.disabled_at is null
            where h.manpower_employee_id = @emp and h.deleted_at is null
            """, ct, ("emp", employeeId));
        return id is null
            ? throw new ApiException(StatusCodes.Status401Unauthorized, "บัญชีนี้ยังไม่เปิดใช้งาน หรือถูกปิดแล้ว")
            : Guid.Parse(id);
    }
}
