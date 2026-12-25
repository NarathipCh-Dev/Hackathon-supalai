using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/notifications", async (int? limit, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct); // HR เห็นทุกฝ่าย คนอื่นเห็นเฉพาะของตัวเอง
            return await db.JsonResultAsync("select onboarding.api_notifications(@limit, @user)", ct,
                ("limit", Math.Clamp(limit ?? 50, 1, 500)), ("user", user.Id));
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
