namespace SchemaSettingsEditor.Core.Schema;

public sealed class SettingsPropertySchema
{
    public string Key { get; set; } = "";
    public string Header { get; set; } = "";
    /// <summary>text | number | boolean | color</summary>
    public string Input { get; set; } = "text";
}
