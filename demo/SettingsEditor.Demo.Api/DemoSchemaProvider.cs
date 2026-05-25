using SchemaSettingsEditor.Core.Schema;
using SchemaSettingsEditor.Core.Storage;

namespace SettingsEditor.Demo.Api;

public sealed class DemoSchemaProvider : ISettingsEditorSchemaProvider
{
    public SettingsEditorSchema GetEditorSchema()
    {
        var schema = new SettingsEditorSchema();

        schema["tags"] = new SettingsKeyEditorSchema
        {
            Editor = "stringList",
        };

        schema["sourceFilters"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "collection",
            SoftDelete = true,
            MinListCount = 1,
            Columns =
            [
                new SettingsColumnSchema { Property = "filter", Header = "Filter", Input = "text" },
                new SettingsColumnSchema { Property = "active", Header = "Active", Input = "boolean" },
            ],
        };

        // Like inventory consignors: many column types on one collection table.
        schema["consignors"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "collection",
            SoftDelete = true,
            Sortable = true,
            MinListCount = 1,
            Columns =
            [
                new SettingsColumnSchema { Property = "name", Header = "Name", Input = "text" },
                new SettingsColumnSchema { Property = "color", Header = "Color", Input = "color" },
                new SettingsColumnSchema { Property = "salesPercent", Header = "Consignor %", Input = "number" },
                new SettingsColumnSchema { Property = "active", Header = "Active", Input = "boolean" },
            ],
        };

        schema["platformPercent"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "properties",
            AllowAddRow = false,
            MinListCount = 1,
            Properties =
            [
                new SettingsPropertySchema { Key = "retail", Header = "Retail", Input = "number" },
                new SettingsPropertySchema { Key = "wholesale", Header = "Wholesale", Input = "number" },
            ],
        };

        schema["locations"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "collection",
            HideKeyColumn = true,
            NestedStringListProperty = "binRacks",
            MinListCount = 1,
            Columns =
            [
                new SettingsColumnSchema { Property = "value", Header = "Location", Input = "text" },
            ],
        };

        return schema;
    }

    public SettingsConstraintsDto GetConstraints() => new()
    {
        OptionalListKeys = ["tags"],
    };
}
