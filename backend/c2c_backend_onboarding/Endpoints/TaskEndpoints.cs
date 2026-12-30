using System.Text.Json;
using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

/// <summary>งานของฝ่ายต่างๆ (IT, GA, Payroll, ฝึกอบรม, จป., HR), หัวหน้า และ Buddy</summary>
public static class TaskEndpoints
{
    public sealed record CompleteBody(JsonElement? Evidence);
    public sealed record LinkCompleteBody(JsonElement? Evidence, Guid? ActorId);
    public sealed record LinkIssueBody(string? Body, Guid? ActorId);
    public sealed record ReasonBody(string? Reason);
    public sealed record IssueBody(string? Body);
    public sealed record LinkBody(string? Action);
    public sealed record LinkAckBody(Guid? ActorId);
    public sealed record EditTaskBody(string? Title, DateOnly? DueDate);
    public sealed record AddTaskBody(string? Title, string? Owner, DateOnly? DueDate, bool? BlocksDay1);

    public static void MapTaskEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/me", async (HttpContext ctx, CurrentUser me, CancellationToken ct) =>
            Results.Ok(await me.RequireAsync(ctx, ct)));

        api.MapGet("/me/tasks", async (HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct);
            return await db.JsonResultAsync("select onboarding.api_my_tasks(@id)", ct, ("id", user.Id));
        });

        api.MapGet("/teams/{code}/tasks", async (string code, bool? includeDone, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct);
            code = code.ToUpperInvariant();
            if (!user.IsHr && !user.Teams.Contains(code))
                throw new ApiException(StatusCodes.Status403Forbidden, "ดูได้เฉพาะงานของทีมตัวเอง");
            return await db.JsonResultAsync("select onboarding.api_team_tasks(@code, @done)", ct,
                ("code", code), ("done", includeDone ?? false));
        });

        // evidence เช่น {"serial":"PF3X..."} / {"companyEmail":"..."} / {"score":85}
        api.MapPost("/tasks/{id:guid}/complete", async (Guid id, CompleteBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct);
            return await db.JsonResultAsync("select onboarding.complete_task(@id, @by, 'web', @evidence::jsonb)", ct,
                ("id", id), ("by", user.Id), ("evidence", EvidenceJson(body.Evidence)));
        });

        // ฝ่ายที่ได้รับงานกดรับทราบก่อน จึงจะปิดงานได้
        api.MapPost("/tasks/{id:guid}/acknowledge", async (Guid id, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct);
            return await db.JsonResultAsync("select onboarding.acknowledge_task(@id, @by)", ct, ("id", id), ("by", user.Id));
        });

        // HR แก้แผนรายคน: แก้งาน / เพิ่มงาน (เอาออกใช้ /skip)
        api.MapPost("/tasks/{id:guid}/edit", async (Guid id, EditTaskBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.edit_task(@id, @by, @title, @due::date)", ct,
                ("id", id), ("by", user.Id), ("title", body.Title), ("due", body.DueDate));
        });

        api.MapPost("/new-hires/{id:guid}/tasks", async (Guid id, AddTaskBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync(
                "select onboarding.add_plan_task(@id, @by, null, @title, @owner, @due::date, @day1, null)", ct,
                ("id", id), ("by", user.Id), ("title", body.Title), ("owner", body.Owner), ("due", body.DueDate),
                ("day1", body.BlocksDay1 ?? false));
        });

        api.MapPost("/tasks/{id:guid}/skip", async (Guid id, ReasonBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            await db.ExecAsync("select onboarding.skip_task(@id, @by, @reason)", ct,
                ("id", id), ("by", user.Id), ("reason", body.Reason));
            return Results.NoContent();
        });

        api.MapPost("/tasks/{id:guid}/issues", async (Guid id, IssueBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct);
            await db.ExecAsync("select onboarding.report_task_issue(@id, @by, @body)", ct,
                ("id", id), ("by", user.Id), ("body", body.Body));
            return Results.NoContent();
        });

        // เจ้าของงานรับเรื่อง / บันทึกว่าแก้ปัญหาแล้ว
        api.MapPost("/tasks/{id:guid}/issues/receive", async (Guid id, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct);
            return await db.JsonResultAsync("select onboarding.receive_task_issue(@id, @by)", ct, ("id", id), ("by", user.Id));
        });

        api.MapPost("/tasks/{id:guid}/issues/resolve", async (Guid id, IssueBody body, HttpContext ctx, CurrentUser me,
            Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct);
            return await db.JsonResultAsync("select onboarding.resolve_task_issue(@id, @by, @body)", ct,
                ("id", id), ("by", user.Id), ("body", body.Body));
        });

        // สร้างลิงก์ "กดทำเสร็จ" ไว้แนบอีเมล/Google Chat (ผู้รับไม่ต้อง login)
        api.MapPost("/tasks/{id:guid}/action-links", async (Guid id, LinkBody body, HttpContext ctx, CurrentUser me,
            Db db, IConfiguration config, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR", "SUPPORT");
            var token = await db.ScalarAsync("select onboarding.create_action_link(@id, @user, @action)", ct,
                ("id", id), ("user", user.Id), ("action", body.Action ?? "complete"));
            var baseUrl = config["Onboarding:PublicBaseUrl"]?.TrimEnd('/') ?? $"{ctx.Request.Scheme}://{ctx.Request.Host}";
            return Results.Ok(new { token, url = $"{baseUrl}/api/v1/action-links/{token}" });
        });

        // ---- ลิงก์จากอีเมล (ไม่ต้อง login: token สุ่ม ใช้ได้ครั้งเดียว หมดอายุตาม action_link_ttl_hours) ----
        api.MapGet("/action-links/{token}", (string token, Db db, CancellationToken ct) =>
            db.JsonResultAsync("select onboarding.use_action_link(@token, 'view', null, null)", ct, ("token", token)));

        api.MapPost("/action-links/{token}/complete", (string token, LinkCompleteBody body, Db db, CancellationToken ct) =>
            db.JsonResultAsync("select onboarding.use_action_link(@token, 'complete', @evidence::jsonb, null, @actor::uuid)", ct,
                ("token", token), ("evidence", EvidenceJson(body.Evidence)), ("actor", body.ActorId)));

        api.MapPost("/action-links/{token}/acknowledge", (string token, LinkAckBody body, Db db, CancellationToken ct) =>
            db.JsonResultAsync("select onboarding.use_action_link(@token, 'acknowledge', null, null, @actor::uuid)", ct,
                ("token", token), ("actor", body.ActorId)));

        api.MapPost("/action-links/{token}/issue", (string token, LinkIssueBody body, Db db, CancellationToken ct) =>
            db.JsonResultAsync("select onboarding.use_action_link(@token, 'report_issue', null, @body, @actor::uuid)", ct,
                ("token", token), ("body", body.Body), ("actor", body.ActorId)));
    }

    private static string? EvidenceJson(JsonElement? evidence) =>
        evidence is { ValueKind: JsonValueKind.Object } e ? e.GetRawText() : null;
}
