using System.Text.Json;
using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

/// <summary>หน้าจอ HR: รายชื่อ, รายละเอียด, ยืนยัน, เลื่อนวัน, ถอนตัว, ประเมินทดลองงาน</summary>
public static class NewHireEndpoints
{
    public sealed record ConfirmBody(DateOnly? StartDate, Guid? ManagerId, Guid? BuddyId);
    public sealed record ReasonBody(string? Reason);
    public sealed record StartDateBody(DateOnly StartDate, string? Reason);
    public sealed record ProbationBody(string Outcome, JsonElement Scores, string? Comment,
        DateOnly? ExtendUntil, string? ExtensionGoals, string? FailReason);
    public sealed record NoteBody(string? Note);
    public sealed record PulseFollowUpBody(string? Status, string? Note);

    public static void MapNewHireEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/new-hires", async (string? status, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.api_new_hires(@status)", ct, ("status", status));
        });

        api.MapGet("/new-hires/{id:guid}", async (Guid id, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR", "MANAGER", "SUPPORT", "BUDDY");
            return await db.JsonResultAsync("select onboarding.api_new_hire_detail(@id)", ct, ("id", id));
        });

        api.MapPost("/new-hires/{id:guid}/confirm", async (Guid id, ConfirmBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync(
                "select onboarding.confirm_new_hire(@id, @by, @start::date, @manager::uuid, @buddy::uuid)", ct,
                ("id", id), ("by", user.Id), ("start", body.StartDate), ("manager", body.ManagerId), ("buddy", body.BuddyId));
        });

        api.MapPost("/new-hires/{id:guid}/reject", async (Guid id, ReasonBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            await db.ExecAsync("select onboarding.reject_new_hire(@id, @by, @reason)", ct,
                ("id", id), ("by", user.Id), ("reason", body.Reason));
            return Results.NoContent();
        });

        api.MapPost("/new-hires/{id:guid}/withdraw", async (Guid id, ReasonBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            await db.ExecAsync("select onboarding.withdraw_new_hire(@id, 'manual', @by, @reason)", ct,
                ("id", id), ("by", user.Id), ("reason", body.Reason ?? "ถอนตัว"));
            return Results.NoContent();
        });

        api.MapPost("/new-hires/{id:guid}/start-date", async (Guid id, StartDateBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            var shifted = await db.ScalarAsync("select onboarding.change_start_date(@id, @date, 'manual', @by, @reason)", ct,
                ("id", id), ("date", body.StartDate), ("by", user.Id), ("reason", body.Reason));
            return Results.Ok(new { tasksShifted = int.Parse(shifted ?? "0") });
        });

        // PDPA: ดูเลขบัตรเต็มได้เฉพาะ HR และบันทึก audit ทุกครั้ง
        api.MapPost("/new-hires/{id:guid}/national-id/reveal", async (Guid id, HttpContext ctx, CurrentUser me,
            Db db, IConfiguration config, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            var value = await db.ScalarAsync("select onboarding.reveal_national_id(@id, @by, @key, @ip)", ct,
                ("id", id), ("by", user.Id), ("key", config["Onboarding:EncryptionKey"]),
                ("ip", ctx.Connection.RemoteIpAddress?.ToString() ?? ""));
            return value is null
                ? Results.NotFound(new { error = "ไม่มีเลขบัตรประชาชนในระบบ" })
                : Results.Ok(new { nationalId = value });
        });

        // หัวหน้าส่งผลประเมิน (outcome: pass / extend / fail; scores: {"GOALS":4,...} คะแนน 1-5)
        api.MapPost("/new-hires/{id:guid}/probation-reviews", async (Guid id, ProbationBody body, HttpContext ctx,
            CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "MANAGER", "HR");
            var reviewId = await db.ScalarAsync(
                "select onboarding.submit_probation_review(@id, @by, @outcome, @scores::jsonb, @comment, @until::date, @goals, @fail)", ct,
                ("id", id), ("by", user.Id), ("outcome", body.Outcome), ("scores", body.Scores.GetRawText()),
                ("comment", body.Comment), ("until", body.ExtendUntil), ("goals", body.ExtensionGoals), ("fail", body.FailReason));
            return Results.Ok(new { reviewId });
        });

        // HR ยืนยันผลประเมิน -> เปลี่ยนสถานะ + ส่งผลกลับ Manpower ผ่าน outbox
        api.MapPost("/probation-reviews/{id:guid}/confirm", async (Guid id, NoteBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.hr_confirm_probation(@id, @by, @note)", ct,
                ("id", id), ("by", user.Id), ("note", body.Note));
        });

        // HR หรือหัวหน้าบันทึกว่าติดต่อดูแลน้องจาก Pulse Alert แล้ว
        api.MapPost("/pulse-responses/{id:guid}/follow-up", async (Guid id, PulseFollowUpBody body, HttpContext ctx,
            CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR", "MANAGER");
            return await db.JsonResultAsync(
                "select onboarding.resolve_pulse_followup(@id, @by, @status, @note)", ct,
                ("id", id), ("by", user.Id), ("status", body.Status ?? "resolved"), ("note", body.Note));
        });

        api.MapGet("/dashboard", async (HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.api_dashboard()", ct);
        });
    }
}
