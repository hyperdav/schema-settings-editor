namespace SchemaSettingsEditor.Core.Schema;

/// <summary>Per-key UI schema (camelCase keys).</summary>
public sealed class SettingsEditorSchema : Dictionary<string, SettingsKeyEditorSchema>
{
    public SettingsEditorSchema() : base(StringComparer.Ordinal) { }
}
