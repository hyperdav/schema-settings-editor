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

        schema["shippingBoxSizes"] = new SettingsKeyEditorSchema
        {
            Editor = "stringList",
            MinListCount = 1,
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

        schema["qualityOptions"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "collection",
            Sortable = true,
            MinListCount = 1,
            Columns =
            [
                new SettingsColumnSchema { Property = "name", Header = "Name", Input = "text" },
                new SettingsColumnSchema { Property = "percentOff", Header = "% Off", Input = "number" },
            ],
        };

        // Rich collection (inventory consignors-style columns; stored in JSON for demo only).
        schema["consignors"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "collection",
            SoftDelete = true,
            Sortable = true,
            MinListCount = 1,
            NestedProperty = "feeTiers",
            NestedEditor = new SettingsKeyEditorSchema
            {
                Editor = "table",
                TableLayout = "collection",
                Sortable = true,
                MinListCount = 0,
                Columns =
                [
                    new SettingsColumnSchema { Property = "label", Header = "Tier", Input = "text" },
                    new SettingsColumnSchema { Property = "percent", Header = "%", Input = "number" },
                    new SettingsColumnSchema { Property = "active", Header = "Active", Input = "boolean" },
                ],
            },
            Columns =
            [
                new SettingsColumnSchema { Property = "name", Header = "Name", Input = "text" },
                new SettingsColumnSchema { Property = "color", Header = "Color", Input = "color" },
                new SettingsColumnSchema { Property = "salesPercent", Header = "Consignor %", Input = "number" },
                new SettingsColumnSchema { Property = "active", Header = "Active", Input = "boolean" },
            ],
        };

        schema["madeInUsaOverrides"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "collection",
            AllowAddRow = true,
            MinListCount = 0,
            Columns =
            [
                new SettingsColumnSchema { Property = "name", Header = "Name", Input = "text" },
                new SettingsColumnSchema { Property = "madeInUsa", Header = "Made In USA", Input = "boolean" },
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

        // Inventory-shaped properties object (see fixtures/properties-platformBaselinesPercent.json).
        schema["platformBaselinesPercent"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "properties",
            AllowAddRow = false,
            MinListCount = 1,
            Properties =
            [
                new SettingsPropertySchema { Key = "Ebay", Header = "Ebay", Input = "number" },
                new SettingsPropertySchema { Key = "Wholesale", Header = "Wholesale", Input = "number" },
                new SettingsPropertySchema { Key = "Bulk", Header = "Bulk", Input = "number" },
            ],
        };

        schema["itemTypes"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "collection",
            Sortable = true,
            MinListCount = 1,
            Columns =
            [
                new SettingsColumnSchema { Property = "name", Header = "Type", Input = "text" },
            ],
        };

        schema["uiSettings"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "properties",
            AllowAddRow = false,
            MinListCount = 1,
            Properties =
            [
                new SettingsPropertySchema
                {
                    Key = "hideNavStepsCombined",
                    Header = "Hide Nav Steps Combined",
                    Input = "boolean",
                },
            ],
        };

        schema["scheduleSlots"] = new SettingsKeyEditorSchema
        {
            Editor = "table",
            TableLayout = "collection",
            Sortable = true,
            MinListCount = 0,
            Columns =
            [
                new SettingsColumnSchema { Property = "title", Header = "Title", Input = "text" },
                new SettingsColumnSchema { Property = "eventDate", Header = "Date", Input = "date" },
                new SettingsColumnSchema { Property = "startTime", Header = "Start time", Input = "time" },
                new SettingsColumnSchema { Property = "startsAt", Header = "Starts at", Input = "datetime" },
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
        OptionalListKeys = ["tags", "madeInUsaOverrides"],
    };
}
