using System.Text.Json;

namespace SettingsEditor.Demo.Api;

/// <summary>Demo consignors seed — anonymous types / value tuples serialize fee tiers as {} in System.Text.Json.</summary>
internal static class ConsignorSeedData
{
    internal sealed class FeeTier
    {
        public string label { get; set; } = "";
        public int percent { get; set; }
        public bool active { get; set; }
        public int sortOrder { get; set; }
    }

    internal sealed class Row
    {
        public string name { get; set; } = "";
        public string color { get; set; } = "";
        public int salesPercent { get; set; }
        public bool active { get; set; }
        public int sortOrder { get; set; }
        public FeeTier[] feeTiers { get; set; } = [];
    }

    internal static JsonElement ToJsonElement() =>
        JsonSerializer.SerializeToElement(new[]
        {
            new Row
            {
                name = "Acme Consignment",
                color = "#6290c5",
                salesPercent = 60,
                active = true,
                sortOrder = 0,
                feeTiers =
                [
                    new FeeTier { label = "Standard", percent = 60, active = true, sortOrder = 0 },
                    new FeeTier { label = "Premium", percent = 70, active = true, sortOrder = 1 },
                ],
            },
            new Row
            {
                name = "Vintage Alley",
                color = "#6ea770",
                salesPercent = 55,
                active = true,
                sortOrder = 1,
                feeTiers =
                [
                    new FeeTier { label = "Standard", percent = 55, active = true, sortOrder = 0 },
                ],
            },
            new Row
            {
                name = "Former Partner",
                color = "#c15252",
                salesPercent = 50,
                active = false,
                sortOrder = 2,
                feeTiers = [],
            },
        });
}
