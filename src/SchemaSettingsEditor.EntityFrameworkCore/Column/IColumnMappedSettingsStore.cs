using System.Text.Json;

namespace SchemaSettingsEditor.EntityFrameworkCore.Column;

/// <summary>
/// Host implements mapping between a strongly-typed settings DTO / EF entity and the JSON document contract.
/// Inventory uses this pattern with per-column JSON text fields.
/// </summary>
public interface IColumnMappedSettingsStore
{
    Task<Dictionary<string, JsonElement>> LoadAsync(CancellationToken ct = default);
    Task SaveAsync(Dictionary<string, JsonElement> settings, CancellationToken ct = default);
}
