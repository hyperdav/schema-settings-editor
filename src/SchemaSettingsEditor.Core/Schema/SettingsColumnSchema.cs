namespace SchemaSettingsEditor.Core.Schema;

public sealed class SettingsColumnSchema
{
    public string Property { get; set; } = "";
    public string Header { get; set; } = "";
    /// <summary>text | number | boolean | color | date | time | datetime</summary>
    public string Input { get; set; } = "text";
}
