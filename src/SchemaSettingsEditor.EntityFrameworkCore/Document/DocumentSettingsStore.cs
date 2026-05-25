using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SchemaSettingsEditor.Core.Storage;

namespace SchemaSettingsEditor.EntityFrameworkCore.Document;

public sealed class DocumentSettingsStore : ISettingsDocumentStore
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = false,
    };

    private readonly SettingsDocumentDbContext _db;
    private readonly string _tenantId;

    public DocumentSettingsStore(SettingsDocumentDbContext db, string tenantId = "default")
    {
        _db = db;
        _tenantId = tenantId;
    }

    public async Task<Dictionary<string, JsonElement>> GetSettingsAsync(CancellationToken ct = default)
    {
        var row = await _db.SettingsDocuments.AsNoTracking()
            .FirstOrDefaultAsync(x => x.TenantId == _tenantId, ct);

        if (row == null)
            return new Dictionary<string, JsonElement>(StringComparer.Ordinal);

        var dict = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(row.SettingsJson, JsonOptions)
            ?? new Dictionary<string, JsonElement>(StringComparer.Ordinal);

        return new Dictionary<string, JsonElement>(dict, StringComparer.Ordinal);
    }

    public async Task SaveSettingsAsync(Dictionary<string, JsonElement> settings, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(settings, JsonOptions);
        var row = await _db.SettingsDocuments.FirstOrDefaultAsync(x => x.TenantId == _tenantId, ct);

        if (row == null)
        {
            row = new SettingsDocumentEntity { TenantId = _tenantId };
            _db.SettingsDocuments.Add(row);
        }

        row.SettingsJson = json;
        row.UpdatedUtc = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
    }
}
