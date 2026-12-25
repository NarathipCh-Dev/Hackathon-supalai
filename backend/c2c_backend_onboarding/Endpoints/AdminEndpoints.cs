using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

public static class AdminEndpoints
{
    public sealed record AdvanceClockBody(int? Days, DateOnly? Date, bool? Reset);

    public static void MapAdminEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/notifications", async (int? limit, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.api_notifications(@limit)", ct,
                ("limit", Math.Clamp(limit ?? 50, 1, 500)));
        });

        // Virtual Clock สำหรับ demo ข้ามวัน (อ่านได้ทุกคนเพื่อให้ Dashboard, Tasks และ Portal แสดงวันเดียวกัน 100%)
        api.MapGet("/admin/clock", (Db db, CancellationToken ct) =>
            db.JsonResultAsync("select onboarding.clock_info()", ct));

        api.MapPost("/admin/clock/advance", async (AdvanceClockBody body, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR_ADMIN");
            return await db.JsonResultAsync(
                "select onboarding.advance_demo_clock(@days::int, @date::date, coalesce(@reset, false))", ct,
                ("days", body.Days), ("date", body.Date), ("reset", body.Reset ?? false));
        });

        // ใช้ตอน demo: จำลองว่าวันนี้เป็นวันที่ date (เช่น ข้ามไปวันเริ่มงานเพื่อดูการแจ้งเตือน/ยกระดับ)
        api.MapPost("/admin/jobs/daily", async (DateOnly? date, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR_ADMIN");
            return await db.JsonResultAsync("select onboarding.run_daily_jobs(coalesce(@date::date, onboarding.today()))", ct,
                ("date", date));
        });
    }
}
