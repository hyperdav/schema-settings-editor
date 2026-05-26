using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SchemaSettingsEditor.AspNetCore;
using SchemaSettingsEditor.EntityFrameworkCore.Document;
using SettingsEditor.Demo.Api;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(o =>
    {
        o.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        o.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
    });

builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
    p.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader()));

var dbPath = Path.Combine(builder.Environment.ContentRootPath, "demo-settings.db");
builder.Services.AddDbContext<SettingsDocumentDbContext>(o =>
    o.UseSqlite($"Data Source={dbPath}"));

builder.Services.AddScoped<SchemaSettingsEditor.Core.Storage.ISettingsDocumentStore>(sp =>
    new DocumentSettingsStore(sp.GetRequiredService<SettingsDocumentDbContext>(), "demo"));
builder.Services.AddSingleton<SchemaSettingsEditor.Core.Storage.ISettingsEditorSchemaProvider, DemoSchemaProvider>();

var app = builder.Build();

var schemaKeys = string.Join(", ", new DemoSchemaProvider().GetEditorSchema().Keys.OrderBy(k => k));
Console.WriteLine($"Demo editor schema keys: {schemaKeys}");

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<SettingsDocumentDbContext>();
    await db.Database.EnsureCreatedAsync();

    var store = scope.ServiceProvider.GetRequiredService<SchemaSettingsEditor.Core.Storage.ISettingsDocumentStore>();
    var existing = await store.GetSettingsAsync();

    var consignorsSeed = ConsignorSeedData.ToJsonElement();

    static bool ConsignorsNeedFeeTiersMigration(JsonElement consignors)
    {
        if (consignors.ValueKind != JsonValueKind.Array) return true;
        foreach (var row in consignors.EnumerateArray())
        {
            if (row.ValueKind != JsonValueKind.Object) continue;
            if (!row.TryGetProperty("feeTiers", out var tiers) || tiers.ValueKind != JsonValueKind.Array)
                return true;
            foreach (var tier in tiers.EnumerateArray())
            {
                if (tier.ValueKind != JsonValueKind.Object) return true;
                if (!tier.TryGetProperty("label", out var label) ||
                    label.ValueKind != JsonValueKind.String ||
                    string.IsNullOrWhiteSpace(label.GetString()))
                    return true;
            }
        }
        return false;
    }

    if (existing.Count == 0)
    {
        var defaults = new Dictionary<string, JsonElement>(StringComparer.Ordinal)
        {
            ["tags"] = JsonSerializer.SerializeToElement(new[] { "demo", "sample" }),
            ["shippingBoxSizes"] = JsonSerializer.SerializeToElement(new[] { "Small", "Medium", "Large" }),
            ["sourceFilters"] = JsonSerializer.SerializeToElement(new[]
            {
                new { filter = "default", active = true },
            }),
            ["qualityOptions"] = JsonSerializer.SerializeToElement(new[]
            {
                new { name = "Like New", percentOff = 10, sortOrder = 0 },
                new { name = "Good", percentOff = 25, sortOrder = 1 },
            }),
            ["consignors"] = consignorsSeed,
            ["madeInUsaOverrides"] = JsonSerializer.SerializeToElement(Array.Empty<object>()),
            ["platformPercent"] = JsonSerializer.SerializeToElement(new
            {
                retail = 100,
                wholesale = 80,
            }),
            ["platformBaselinesPercent"] = JsonSerializer.SerializeToElement(new
            {
                Ebay = 100,
                Wholesale = 80,
                Bulk = 70,
            }),
            ["itemTypes"] = JsonSerializer.SerializeToElement(new[]
            {
                new { name = "Furniture", sortOrder = 0 },
                new { name = "Clothing", sortOrder = 1 },
                new { name = "Misc", sortOrder = 2 },
            }),
            ["uiSettings"] = JsonSerializer.SerializeToElement(new
            {
                hideNavStepsCombined = false,
            }),
            ["scheduleSlots"] = JsonSerializer.SerializeToElement(new[]
            {
                new
                {
                    title = "Morning intake",
                    eventDate = "2026-06-01",
                    startTime = "09:00:00",
                    startsAt = "2026-06-01T09:00",
                    sortOrder = 0,
                },
                new
                {
                    title = "Afternoon pickup",
                    eventDate = "2026-06-02",
                    startTime = "14:30:00",
                    startsAt = "2026-06-02T14:30",
                    sortOrder = 1,
                },
            }),
            ["locations"] = JsonSerializer.SerializeToElement(new[]
            {
                new { key = "WarehouseA", value = "Warehouse A", binRacks = new[] { "A1", "A2" } },
            }),
        };
        await store.SaveSettingsAsync(defaults);
    }
    else
    {
        var changed = false;
        if (!existing.ContainsKey("consignors"))
        {
            existing["consignors"] = consignorsSeed;
            changed = true;
        }
        else if (ConsignorsNeedFeeTiersMigration(existing["consignors"]))
        {
            existing["consignors"] = consignorsSeed;
            changed = true;
        }
        if (!existing.ContainsKey("shippingBoxSizes"))
        {
            existing["shippingBoxSizes"] = JsonSerializer.SerializeToElement(new[] { "Small", "Medium", "Large" });
            changed = true;
        }
        if (!existing.ContainsKey("qualityOptions"))
        {
            existing["qualityOptions"] = JsonSerializer.SerializeToElement(new[]
            {
                new { name = "Like New", percentOff = 10, sortOrder = 0 },
                new { name = "Good", percentOff = 25, sortOrder = 1 },
            });
            changed = true;
        }
        if (!existing.ContainsKey("madeInUsaOverrides"))
        {
            existing["madeInUsaOverrides"] = JsonSerializer.SerializeToElement(Array.Empty<object>());
            changed = true;
        }
        if (!existing.ContainsKey("uiSettings"))
        {
            existing["uiSettings"] = JsonSerializer.SerializeToElement(new { hideNavStepsCombined = false });
            changed = true;
        }
        if (!existing.ContainsKey("platformBaselinesPercent"))
        {
            existing["platformBaselinesPercent"] = JsonSerializer.SerializeToElement(new
            {
                Ebay = 100,
                Wholesale = 80,
                Bulk = 70,
            });
            changed = true;
        }
        if (!existing.ContainsKey("itemTypes"))
        {
            existing["itemTypes"] = JsonSerializer.SerializeToElement(new[]
            {
                new { name = "Furniture", sortOrder = 0 },
                new { name = "Clothing", sortOrder = 1 },
            });
            changed = true;
        }
        if (!existing.ContainsKey("scheduleSlots"))
        {
            existing["scheduleSlots"] = JsonSerializer.SerializeToElement(new[]
            {
                new
                {
                    title = "Morning intake",
                    eventDate = "2026-06-01",
                    startTime = "09:00:00",
                    startsAt = "2026-06-01T09:00",
                    sortOrder = 0,
                },
            });
            changed = true;
        }
        if (changed)
            await store.SaveSettingsAsync(existing);
    }
}

app.UseCors();
app.MapControllers();
app.Run();
