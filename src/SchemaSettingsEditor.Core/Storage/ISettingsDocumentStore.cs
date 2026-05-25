using System.Text.Json;
using SchemaSettingsEditor.Core.Schema;

namespace SchemaSettingsEditor.Core.Storage;

public interface ISettingsDocumentStore
{
    Task<Dictionary<string, JsonElement>> GetSettingsAsync(CancellationToken ct = default);
    Task SaveSettingsAsync(Dictionary<string, JsonElement> settings, CancellationToken ct = default);
}

public interface ISettingsEditorSchemaProvider
{
    SettingsEditorSchema GetEditorSchema();
    SettingsConstraintsDto GetConstraints();
}
