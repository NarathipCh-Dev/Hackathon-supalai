using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

/// <summary>
/// พอร์ทัลพนักงานใหม่ (มือถือ)
/// ตอนนี้: Auth:Mode = Demo ใช้ header X-Demo-NewHire: &lt;employeeId&gt;
/// แผน: ก่อนเริ่มงาน login ด้วย OTP ทางอีเมลส่วนตัว (ตาราง portal_accounts / otp_codes) และย้ายไป SSO เมื่อ IT สร้างบัญชีแล้ว
/// </summary>
public static class PortalEndpoints
{
    public sealed record PulseBody(string? CheckpointCode, short MoodScore, string? Comment);
    public sealed record ParkingBody(string? Plate);

    public static void MapPortalEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/portal/home", async (HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            var hireId = await RequireNewHireAsync(ctx, db, config, ct);
            return await db.JsonResultAsync("select onboarding.api_portal_home(@id)", ct, ("id", hireId));
        });

        // ขอที่จอดรถ (ไม่บังคับ): แจ้งทะเบียนรถก่อน แล้วส่งสำเนาทะเบียนรถที่ /portal/documents/PARKING/file
        api.MapPost("/portal/parking", async (ParkingBody body, HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            var hireId = await RequireNewHireAsync(ctx, db, config, ct);
            return await db.JsonResultAsync("select onboarding.request_parking(@id, @plate)", ct,
                ("id", hireId), ("plate", body.Plate));
        });

        // Pulse Check ความรู้สึกน้องใหม่ (1 กังวล / 2 เฉยๆ / 3 สบายดี)
        api.MapPost("/portal/pulse", async (PulseBody body, HttpContext ctx, Db db, IConfiguration config, CancellationToken ct) =>
        {
            var hireId = await RequireNewHireAsync(ctx, db, config, ct);
            return await db.JsonResultAsync(
                "select onboarding.submit_pulse_check(@id, @cp, @mood, @comment)", ct,
                ("id", hireId), ("cp", body.CheckpointCode), ("mood", body.MoodScore), ("comment", body.Comment));
        });
    }

    internal static async Task<Guid> RequireNewHireAsync(HttpContext ctx, Db db, IConfiguration config, CancellationToken ct)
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
