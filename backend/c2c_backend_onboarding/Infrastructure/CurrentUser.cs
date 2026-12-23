using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace C2C.Onboarding.Infrastructure;

public sealed record StaffUser(Guid Id, string Email, string Name, string[] Roles, string[] Teams)
{
    public bool IsHr => Roles.Contains("HR") || Roles.Contains("HR_ADMIN");
    public bool Has(params string[] roles) => roles.Length == 0 || roles.Any(Roles.Contains) || Roles.Contains("HR_ADMIN");
}

/// <summary>
/// ระบุตัวผู้ใช้หลังบ้าน
/// - Auth:Mode = Demo : ใช้ header X-Demo-User: &lt;email&gt; (ปุ่มสลับ role ตอน demo ให้กรรมการ)
/// - Auth:Mode = Sso  : ใช้ SSO Authentik เหมือนระบบ C2C เดิม (ต่อ OIDC ในขั้นถัดไป ดู README)
/// </summary>
public sealed class CurrentUser(Db db, IConfiguration config)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<StaffUser> RequireAsync(HttpContext ctx, CancellationToken ct, params string[] roles)
    {
        var mode = config["Auth:Mode"] ?? "Demo";
        string? email;
        if (mode.Equals("Demo", StringComparison.OrdinalIgnoreCase))
        {
            email = ctx.Request.Headers["X-Demo-User"].FirstOrDefault();
        }
        else
        {
            // TODO(SSO): เมื่อเปิด OIDC ของ Authentik แล้ว ใช้อีเมลจาก claim ของผู้ใช้ที่ login
            email = ctx.User.FindFirst("email")?.Value;
        }

        if (string.IsNullOrWhiteSpace(email))
            throw new ApiException(StatusCodes.Status401Unauthorized, "กรุณาเข้าสู่ระบบ");

        var json = await db.ScalarAsync("select onboarding.staff_by_email(@email)", ct, ("email", email));
        var user = json is null ? null : JsonSerializer.Deserialize<StaffUser>(json, Json);
        if (user is null)
            throw new ApiException(StatusCodes.Status401Unauthorized, "ไม่พบบัญชีพนักงานที่ผูกกับอีเมลนี้");
        if (!user.Has(roles))
            throw new ApiException(StatusCodes.Status403Forbidden, "ไม่มีสิทธิ์ทำรายการนี้");
        return user;
    }

    public static string Sha256Hex(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
}
