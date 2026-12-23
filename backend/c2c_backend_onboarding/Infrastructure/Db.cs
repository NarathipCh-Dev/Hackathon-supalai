using Npgsql;

namespace C2C.Onboarding.Infrastructure;

/// <summary>
/// เรียกฟังก์ชันใน schema onboarding แล้วรับผลเป็น JSON (business logic อยู่ใน db/03_functions.sql)
/// ทุกค่าส่งเป็น parameter เสมอ ไม่ต่อ string SQL เอง
/// </summary>
public sealed class Db(NpgsqlDataSource dataSource)
{
    public async Task<string?> ScalarAsync(string sql, CancellationToken ct, params (string Name, object? Value)[] args)
    {
        await using var cmd = dataSource.CreateCommand(sql);
        foreach (var (name, value) in args)
            cmd.Parameters.AddWithValue(name, value ?? DBNull.Value);
        var result = await cmd.ExecuteScalarAsync(ct);
        return result is null or DBNull ? null : result.ToString();
    }

    public async Task ExecAsync(string sql, CancellationToken ct, params (string Name, object? Value)[] args)
    {
        await using var cmd = dataSource.CreateCommand(sql);
        foreach (var (name, value) in args)
            cmd.Parameters.AddWithValue(name, value ?? DBNull.Value);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    /// <summary>ผลเป็น JSON จาก DB ส่งต่อให้ client ตรงๆ (null = ไม่พบ)</summary>
    public async Task<IResult> JsonResultAsync(string sql, CancellationToken ct, params (string Name, object? Value)[] args)
    {
        var json = await ScalarAsync(sql, ct, args);
        return json is null
            ? Results.Json(new { error = "ไม่พบข้อมูล" }, statusCode: StatusCodes.Status404NotFound)
            : Results.Content(json, "application/json; charset=utf-8");
    }
}
