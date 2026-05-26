using System.Text.Json;
using SchemaSettingsEditor.Core.Schema;

namespace SchemaSettingsEditor.Core.Sanitization;

/// <summary>Generic sanitization for JSON document settings (trim string lists, drop empty collection rows).</summary>
public static class SettingsDocumentSanitizer
{
    public static Dictionary<string, JsonElement> Sanitize(
        Dictionary<string, JsonElement> settings,
        SettingsEditorSchema editorSchema)
    {
        var result = new Dictionary<string, JsonElement>(settings, StringComparer.Ordinal);

        foreach (var (key, schema) in editorSchema)
        {
            if (!result.TryGetValue(key, out var value))
                continue;

            result[key] = SanitizeValue(value, schema);
        }

        return result;
    }

    private static JsonElement SanitizeValue(JsonElement value, SettingsKeyEditorSchema schema)
    {
        if (schema.Editor == "stringList" && value.ValueKind == JsonValueKind.Array)
            return SanitizeStringList(value);

        if (schema.Editor == "table" && schema.TableLayout == "collection" && value.ValueKind == JsonValueKind.Array)
            return SanitizeCollection(value, schema);

        return value;
    }

    private static JsonElement SanitizeStringList(JsonElement array)
    {
        var items = array.EnumerateArray()
            .Where(x => x.ValueKind == JsonValueKind.String)
            .Select(x => x.GetString()?.Trim() ?? "")
            .Where(s => s.Length > 0)
            .ToList();

        return JsonSerializer.SerializeToElement(items);
    }

    private static JsonElement SanitizeCollection(JsonElement array, SettingsKeyEditorSchema schema)
    {
        var rows = new List<JsonElement>();

        foreach (var row in array.EnumerateArray())
        {
            if (row.ValueKind != JsonValueKind.Object)
                continue;

            if (KeepsRow(row, schema))
                rows.Add(row);
        }

        if (schema.Sortable && schema.NestedStringListProperty == null && schema.NestedProperty == null)
            rows = rows.OrderBy(r => GetSortOrder(r)).ToList();

        return JsonSerializer.SerializeToElement(rows);
    }

    private static bool KeepsRow(JsonElement row, SettingsKeyEditorSchema schema)
    {
        if (schema.SoftDelete && row.TryGetProperty("active", out var active) && active.ValueKind == JsonValueKind.False)
            return true;

        if (schema.Columns != null)
        {
            foreach (var col in schema.Columns)
            {
                if (col.Input != "text")
                    continue;
                if (row.TryGetProperty(col.Property, out var cell) &&
                    cell.ValueKind == JsonValueKind.String &&
                    !string.IsNullOrWhiteSpace(cell.GetString()))
                    return true;
            }
        }

        var nestedProp = schema.NestedProperty ?? schema.NestedStringListProperty;
        if (nestedProp != null &&
            row.TryGetProperty(nestedProp, out var nested) &&
            nested.ValueKind == JsonValueKind.Array &&
            nested.GetArrayLength() > 0)
        {
            if (schema.NestedEditor?.Editor == "stringList" || schema.NestedStringListProperty != null)
            {
                if (nested.EnumerateArray().Any(x =>
                        x.ValueKind == JsonValueKind.String && !string.IsNullOrWhiteSpace(x.GetString())))
                    return true;
            }
            else
            {
                return true;
            }
        }

        return false;
    }

    private static int GetSortOrder(JsonElement row) =>
        row.TryGetProperty("sortOrder", out var so) && so.TryGetInt32(out var n) ? n : 0;
}
