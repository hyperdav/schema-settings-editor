using System.Text.Json;
using SchemaSettingsEditor.Core.Schema;

namespace SchemaSettingsEditor.Core.Validation;

public static class SettingsSchemaValidator
{
    public static bool TryValidate(
        Dictionary<string, JsonElement> settings,
        SettingsEditorSchema editorSchema,
        SettingsConstraintsDto constraints,
        out string? errorMessage)
    {
        errorMessage = null;

        foreach (var (key, schemaEntry) in editorSchema)
        {
            if (!settings.TryGetValue(key, out var value))
                continue;

            var minCount = SettingsConstraints.GetMinListCount(key, schemaEntry, constraints);
            if (minCount <= 0)
                continue;

            if (!MeetsMinListCount(value, schemaEntry, minCount))
            {
                errorMessage = $"\"{key}\" must have at least {minCount} entr{(minCount == 1 ? "y" : "ies")}.";
                return false;
            }
        }

        return true;
    }

    private static bool MeetsMinListCount(JsonElement value, SettingsKeyEditorSchema schema, int minCount)
    {
        if (schema.Editor == "stringList")
            return value.ValueKind == JsonValueKind.Array && value.GetArrayLength() >= minCount;

        if (schema.Editor == "table" && schema.TableLayout == "collection")
            return value.ValueKind == JsonValueKind.Array && value.GetArrayLength() >= minCount;

        return true;
    }
}
