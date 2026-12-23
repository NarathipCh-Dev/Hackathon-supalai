using Npgsql;

namespace C2C.Onboarding.Infrastructure;

public sealed class ApiException(int statusCode, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}

/// <summary>
/// แปลงข้อผิดพลาดจากฐานข้อมูลเป็น HTTP status
/// OB400/OB403/OB404/OB409/OB422 มาจาก RAISE ในฟังก์ชัน (ข้อความภาษาไทยแสดงผู้ใช้ได้)
/// </summary>
public static class ApiErrors
{
    public static int StatusFor(string? sqlState) => sqlState switch
    {
        "OB400" or "22P02" or "22007" or "22008" or "22023" => StatusCodes.Status400BadRequest,
        "OB403" => StatusCodes.Status403Forbidden,
        "OB404" or "P0002" => StatusCodes.Status404NotFound,
        "OB409" or "23505" => StatusCodes.Status409Conflict,
        "OB422" or "23514" or "23502" or "23503" => StatusCodes.Status422UnprocessableEntity,
        _ => StatusCodes.Status500InternalServerError,
    };

    public static void UseApiErrors(this WebApplication app)
    {
        app.Use(async (ctx, next) =>
        {
            try
            {
                await next(ctx);
            }
            catch (ApiException ex)
            {
                await Write(ctx, ex.StatusCode, ex.Message, null);
            }
            catch (PostgresException ex)
            {
                var status = StatusFor(ex.SqlState);
                if (status == StatusCodes.Status500InternalServerError)
                {
                    app.Logger.LogError(ex, "Database error {SqlState}", ex.SqlState);
                    await Write(ctx, status, "เกิดข้อผิดพลาดในระบบ", ex.SqlState);
                }
                else
                {
                    await Write(ctx, status, ex.MessageText, ex.SqlState);
                }
            }
            catch (BadHttpRequestException ex)
            {
                await Write(ctx, StatusCodes.Status400BadRequest, ex.Message, null);
            }
        });
    }

    private static Task Write(HttpContext ctx, int status, string message, string? code)
    {
        if (ctx.Response.HasStarted) return Task.CompletedTask;
        ctx.Response.Clear();
        ctx.Response.StatusCode = status;
        return ctx.Response.WriteAsJsonAsync(new { error = message, code });
    }
}
