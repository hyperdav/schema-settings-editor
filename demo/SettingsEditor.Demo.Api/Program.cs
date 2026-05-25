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

    var consignorsSeed = JsonSerializer.SerializeToElement(new[]
    {
        new { name = "Acme Consignment", color = "#6290c5", salesPercent = 60, active = true, sortOrder = 0 },
        new { name = "Vintage Alley", color = "#6ea770", salesPercent = 55, active = true, sortOrder = 1 },
        new { name = "Former Partner", color = "#c15252", salesPercent = 50, active = false, sortOrder = 2 },
    });

    if (existing.Count == 0)
    {
        var defaults = new Dictionary<string, JsonElement>(StringComparer.Ordinal)
        {
            ["tags"] = JsonSerializer.SerializeToElement(new[] { "demo", "sample" }),
            ["sourceFilters"] = JsonSerializer.SerializeToElement(new[]
            {
                new { filter = "default", active = true },
            }),
            ["consignors"] = consignorsSeed,
            ["platformPercent"] = JsonSerializer.SerializeToElement(new
            {
                retail = 100,
                wholesale = 80,
            }),
            ["locations"] = JsonSerializer.SerializeToElement(new[]
            {
                new { key = "WarehouseA", value = "Warehouse A", binRacks = new[] { "A1", "A2" } },
            }),
        };
        await store.SaveSettingsAsync(defaults);
    }
    else if (!existing.ContainsKey("consignors"))
    {
        existing["consignors"] = consignorsSeed;
        await store.SaveSettingsAsync(existing);
    }
}

app.UseCors();
app.MapControllers();
app.Run();
