using System.Text.Json;
using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

/// <summary>งานของฝ่ายต่างๆ (IT, GA, Payroll, ฝึกอบรม, จป., HR), หัวหน้า และ Buddy</summary>
public static class TaskEndpoints
{
    public sealed record CompleteBody(JsonElement? Evidence);
    public sealed record ReasonBody(string? Reason);
    public sealed record IssueBody(string? Body);
    public sealed record LinkBody(string? Action, Guid? UserId);

    public static void MapTaskEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/me", async (HttpContext ctx, CurrentUser me, CancellationToken ct) =>
            Results.Ok(await me.RequireAsync(ctx, ct)));

        api.MapGet("/me/tasks", async (HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct);
            return await db.JsonResultAsync("select onboarding.api_my_tasks(@id)", ct, ("id", user.Id));
        });

        // งานทั้งหมดในระบบสำหรับ HR (รวม team + manager + buddy + new_hire + hr)
        api.MapGet("/tasks", async (bool? includeDone, HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.api_all_tasks(@done)", ct,
                ("done", includeDone ?? false));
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
            await EnsureTaskPermissionAsync(db, user, id, ct);
            return await db.JsonResultAsync("select onboarding.complete_task(@id, @by, 'web', @evidence::jsonb)", ct,
                ("id", id), ("by", user.Id), ("evidence", EvidenceJson(body.Evidence)));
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

        // สร้างลิงก์ "กดทำเสร็จ" ไว้แนบอีเมล/Google Chat (ผู้รับไม่ต้อง login)
        api.MapPost("/tasks/{id:guid}/action-links", async (Guid id, LinkBody body, HttpContext ctx, CurrentUser me,
            Db db, IConfiguration config, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR", "SUPPORT");
            await EnsureActionLinkPermissionAsync(db, user, id, ct);
            var token = await db.ScalarAsync("select onboarding.create_action_link(@id, @user, @action)", ct,
                ("id", id), ("user", body.UserId ?? user.Id), ("action", body.Action ?? "complete"));
            var baseUrl = config["Onboarding:PublicBaseUrl"]?.TrimEnd('/') ?? $"{ctx.Request.Scheme}://{ctx.Request.Host}";
            return Results.Ok(new { token, url = $"{baseUrl}/api/v1/action-links/{token}" });
        });

        // ---- ลิงก์จากอีเมล (ไม่ต้อง login: token สุ่ม ใช้ได้ครั้งเดียว หมดอายุตาม action_link_ttl_hours) ----
        api.MapGet("/action-links/{token}", (string token, Db db, CancellationToken ct) =>
            db.JsonResultAsync("select onboarding.use_action_link(@token, 'view', null, null)", ct, ("token", token)));

        api.MapPost("/action-links/{token}/complete", (string token, CompleteBody body, Db db, CancellationToken ct) =>
            db.JsonResultAsync("select onboarding.use_action_link(@token, 'complete', @evidence::jsonb, null)", ct,
                ("token", token), ("evidence", EvidenceJson(body.Evidence))));

        api.MapPost("/action-links/{token}/issue", (string token, IssueBody body, Db db, CancellationToken ct) =>
            db.JsonResultAsync("select onboarding.use_action_link(@token, 'report_issue', null, @body)", ct,
                ("token", token), ("body", body.Body)));
    }

    private static async Task EnsureTaskPermissionAsync(Db db, StaffUser user, Guid taskId, CancellationToken ct)
    {
        if (user.IsHr) return;
        var json = await db.ScalarAsync(
            """
            select jsonb_build_object(
                'team', (select code from onboarding.support_teams where id = t.owner_team_id),
                'assigneeId', t.assignee_user_id
            )
            from onboarding.tasks t
            where t.id = @id
            """, ct, ("id", taskId));
        if (json is null)
            throw new ApiException(StatusCodes.Status404NotFound, "ไม่พบงาน");

        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        var team = root.TryGetProperty("team", out var tProp) && tProp.ValueKind == JsonValueKind.String
            ? tProp.GetString()
            : null;
        Guid? assigneeId = root.TryGetProperty("assigneeId", out var aProp) && aProp.ValueKind == JsonValueKind.String
            && Guid.TryParse(aProp.GetString(), out var parsed)
            ? parsed
            : null;

        var isAssignee = assigneeId == user.Id;
        var isTeamMember = team is not null && user.Teams.Contains(team);
        if (!isAssignee && !isTeamMember)
            throw new ApiException(StatusCodes.Status403Forbidden, "คุณไม่มีสิทธิ์ปิดงานนี้ (ทำได้เฉพาะ HR, ทีมเจ้าของงาน หรือผู้รับผิดชอบ)");
    }

    private static async Task EnsureActionLinkPermissionAsync(Db db, StaffUser user, Guid taskId, CancellationToken ct)
    {
        if (user.IsHr) return;
        var team = await db.ScalarAsync(
            """
            select st.code from onboarding.tasks t
            left join onboarding.support_teams st on st.id = t.owner_team_id
            where t.id = @id
            """, ct, ("id", taskId));
        if (team is null || !user.Teams.Contains(team))
            throw new ApiException(StatusCodes.Status403Forbidden, "สร้างลิงก์ได้เฉพาะ HR หรือสมาชิกทีมเจ้าของงาน");
    }

    private static string? EvidenceJson(JsonElement? evidence) =>
        evidence is { ValueKind: JsonValueKind.Object } e ? e.GetRawText() : null;
}
