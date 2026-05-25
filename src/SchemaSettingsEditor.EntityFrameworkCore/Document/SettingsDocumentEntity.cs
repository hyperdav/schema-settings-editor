namespace SchemaSettingsEditor.EntityFrameworkCore.Document;

public sealed class SettingsDocumentEntity
{
    public string TenantId { get; set; } = "default";
    public string SettingsJson { get; set; } = "{}";
    public DateTime UpdatedUtc { get; set; }
}
