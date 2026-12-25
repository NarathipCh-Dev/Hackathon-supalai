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
    public sealed record ReviewDocumentBody(string Decision, string? Reason);

    public static void MapNewHireEndpoints(this RouteGroupBuilder api)
    {
        // รายชื่อพนักงานภายใน (ใช้เลือกหัวหน้างาน/Buddy ใน Modal ยืนยันแผน)
        api.MapGet("/staff", async (HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct);
            return await db.JsonResultAsync("select onboarding.api_staff_users()", ct);
        });

        // HR เห็นทั้งหมด; MANAGER/BUDDY เห็นเฉพาะพนักงานใหม่ที่ตัวเองดูแล
        api.MapGet("/new-hires", async (string? status, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR", "MANAGER", "BUDDY");
            return await db.JsonResultAsync("select onboarding.api_new_hires(@status, @viewer::uuid)", ct,
                ("status", status), ("viewer", user.Id));
        });

        api.MapGet("/new-hires/{id:guid}", async (Guid id, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR", "MANAGER", "SUPPORT", "BUDDY");
            return await db.JsonResultAsync("select onboarding.api_new_hire_detail(@id)", ct, ("id", id));
        });

        // HR ตรวจเอกสาร: อนุมัติ (approved) / ตีกลับ (rejected) / ยกเว้น (waived)
        api.MapPost("/new-hires/{id:guid}/documents/{code}/review", async (Guid id, string code,
            ReviewDocumentBody body, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync(
                "select onboarding.hr_review_document(@id, @code, @by, @decision, @reason)", ct,
                ("id", id), ("code", code), ("by", user.Id), ("decision", body.Decision), ("reason", body.Reason));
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

        api.MapGet("/dashboard", async (HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.api_dashboard()", ct);
        });
    }
}
