using System.Text.Json;

namespace SchemaSettingsEditor.Core.Schema;

public sealed class SettingsGetResponse
{
    public Dictionary<string, JsonElement> Settings { get; set; } = new(StringComparer.Ordinal);
    public SettingsEditorSchema EditorSchema { get; set; } = new();
    public SettingsConstraintsDto Constraints { get; set; } = new();
}
