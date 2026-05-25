using System.Text.Json;
using SchemaSettingsEditor.Core.Schema;
using SchemaSettingsEditor.Core.Validation;

namespace SchemaSettingsEditor.Core.Tests;

public class SettingsSchemaValidatorTests
{
    [Fact]
    public void Rejects_empty_string_list_when_min_count_is_one()
    {
        var schema = new SettingsEditorSchema
        {
            ["tags"] = new SettingsKeyEditorSchema { Editor = "stringList", MinListCount = 1 },
        };
        var settings = new Dictionary<string, JsonElement>
        {
            ["tags"] = JsonSerializer.SerializeToElement(Array.Empty<string>()),
        };

        var ok = SettingsSchemaValidator.TryValidate(settings, schema, new SettingsConstraintsDto(), out var error);

        Assert.False(ok);
        Assert.Contains("tags", error);
    }

    [Fact]
    public void Allows_empty_when_key_is_optional()
    {
        var schema = new SettingsEditorSchema
        {
            ["tags"] = new SettingsKeyEditorSchema { Editor = "stringList" },
        };
        var constraints = new SettingsConstraintsDto { OptionalListKeys = ["tags"] };
        var settings = new Dictionary<string, JsonElement>
        {
            ["tags"] = JsonSerializer.SerializeToElement(Array.Empty<string>()),
        };

        var ok = SettingsSchemaValidator.TryValidate(settings, schema, constraints, out _);

        Assert.True(ok);
    }
}
