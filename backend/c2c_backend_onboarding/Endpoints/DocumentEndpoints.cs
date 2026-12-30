using System.Security.Cryptography;
using System.Text.Json;
using C2C.Onboarding.Infrastructure;

namespace C2C.Onboarding.Endpoints;

/// <summary>
/// เอกสารของพนักงานใหม่: น้องใหม่ส่งไฟล์จากพอร์ทัล -> HR เปิดดู -> ผ่าน / ให้ส่งใหม่
/// ไฟล์อยู่บนดิสก์ (Documents:Root) ชื่อไฟล์สุ่ม ฐานข้อมูลเก็บแค่ข้อมูลไฟล์ เปิดดูได้เฉพาะ HR และบันทึก audit ทุกครั้ง
/// </summary>
public static class DocumentEndpoints
{
    private const int MaxBytes = 10 * 1024 * 1024;

    public sealed record ReviewBody(bool Approve, string? Reason);
    public sealed record WaiveBody(bool Waive, string? Reason);
    private sealed record StoredFile(string StorageKey, string OriginalName, string MimeType);

    public static void MapDocumentEndpoints(this RouteGroupBuilder api)
    {
        // body = ไฟล์ดิบ, header X-File-Name = ชื่อไฟล์แบบ URL-encoded
        api.MapPost("/portal/documents/{code}/file", async (string code, HttpContext ctx, Db db, IConfiguration config,
            CancellationToken ct) =>
        {
            var hireId = await PortalEndpoints.RequireNewHireAsync(ctx, db, config, ct);
            var bytes = await ReadLimitedAsync(ctx.Request.Body, ct);
            var mime = DetectMime(bytes)
                ?? throw new ApiException(StatusCodes.Status400BadRequest, "รองรับเฉพาะไฟล์ JPG, PNG และ PDF");

            var name = Path.GetFileName(Uri.UnescapeDataString(ctx.Request.Headers["X-File-Name"].FirstOrDefault() ?? ""));
            if (string.IsNullOrWhiteSpace(name)) name = "document";
            if (name.Length > 200) name = name[..200];

            var key = Guid.NewGuid().ToString("N");
            var root = Root(config);
            Directory.CreateDirectory(root);
            var path = Path.Combine(root, key);
            await File.WriteAllBytesAsync(path, bytes, ct);
            try
            {
                return await db.JsonResultAsync(
                    "select onboarding.submit_document(@hire, @code, @key, @name, @mime, @size, @sha)", ct,
                    ("hire", hireId), ("code", code), ("key", key), ("name", name), ("mime", mime),
                    ("size", (long)bytes.Length), ("sha", Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant()));
            }
            catch
            {
                File.Delete(path); // บันทึกไม่สำเร็จ ไม่เหลือไฟล์ค้าง
                throw;
            }
        });

        api.MapGet("/new-hires/{id:guid}/documents/{code}/file", async (Guid id, string code, HttpContext ctx,
            CurrentUser me, Db db, IConfiguration config, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            var json = await db.ScalarAsync("select onboarding.open_document_file(@id, @code, @by, @ip)", ct,
                ("id", id), ("code", code), ("by", user.Id), ("ip", ctx.Connection.RemoteIpAddress?.ToString() ?? ""));
            var file = JsonSerializer.Deserialize<StoredFile>(json ?? "null", JsonSerializerOptions.Web);
            var path = file is null ? null : Path.Combine(Root(config), file.StorageKey);
            if (path is null || !File.Exists(path))
                throw new ApiException(StatusCodes.Status404NotFound, "ไม่พบไฟล์เอกสาร");
            ctx.Response.Headers.XContentTypeOptions = "nosniff";
            ctx.Response.Headers.CacheControl = "no-store";
            return Results.File(path, file!.MimeType);
        });

        api.MapPost("/new-hires/{id:guid}/documents/{code}/review", async (Guid id, string code, ReviewBody body,
            HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.review_document(@id, @code, @by, @ok, @reason)", ct,
                ("id", id), ("code", code), ("by", user.Id), ("ok", body.Approve), ("reason", body.Reason ?? ""));
        });

        // เอกสารที่น้องคนนี้ไม่มี HR ยกเว้นให้ (หรือเลิกยกเว้น)
        api.MapPost("/new-hires/{id:guid}/documents/{code}/waive", async (Guid id, string code, WaiveBody body,
            HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.waive_document(@id, @code, @by, @waive, @reason)", ct,
                ("id", id), ("code", code), ("by", user.Id), ("waive", body.Waive), ("reason", body.Reason ?? ""));
        });

        // HR ได้รับเอกสารตัวจริง (หรือน้องเซ็นสัญญาตัวจริงแล้ว)
        api.MapPost("/new-hires/{id:guid}/documents/{code}/original", async (Guid id, string code,
            HttpContext ctx, CurrentUser me, Db db, CancellationToken ct) =>
        {
            var user = await me.RequireAsync(ctx, ct, "HR");
            return await db.JsonResultAsync("select onboarding.receive_original(@id, @code, @by)", ct,
                ("id", id), ("code", code), ("by", user.Id));
        });
    }

    private static string Root(IConfiguration config) =>
        config["Documents:Root"] is { Length: > 0 } root ? root : Path.Combine(AppContext.BaseDirectory, "documents");

    private static async Task<byte[]> ReadLimitedAsync(Stream body, CancellationToken ct)
    {
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int n;
        while ((n = await body.ReadAsync(chunk, ct)) > 0)
        {
            if (buffer.Length + n > MaxBytes)
                throw new ApiException(StatusCodes.Status413PayloadTooLarge, "ไฟล์ใหญ่เกิน 10 MB");
            buffer.Write(chunk, 0, n);
        }
        return buffer.ToArray();
    }

    /// <summary>ดูชนิดจากเนื้อไฟล์จริง ไม่เชื่อนามสกุลหรือ header</summary>
    private static string? DetectMime(ReadOnlySpan<byte> b) =>
        b.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]) ? "image/jpeg"
        : b.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) ? "image/png"
        : b.StartsWith("%PDF-"u8) ? "application/pdf"
        : null;
}
