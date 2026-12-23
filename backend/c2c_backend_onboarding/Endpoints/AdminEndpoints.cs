using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/notifications", async (int? limit, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.api_notifications(@limit)", ct,
                ("limit", Math.Clamp(limit ?? 50, 1, 500)));
        });

        // ใช้ตอน demo: จำลองว่าวันนี้เป็นวันที่ date (เช่น ข้ามไปวันเริ่มงานเพื่อดูการแจ้งเตือน/ยกระดับ)
        api.MapPost("/admin/jobs/daily", async (DateOnly? date, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR_ADMIN");
            return await db.JsonResultAsync("select onboarding.run_daily_jobs(coalesce(@date::date, current_date))", ct,
                ("date", date));
        });
    }
}
