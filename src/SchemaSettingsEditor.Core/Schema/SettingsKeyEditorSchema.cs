namespace SchemaSettingsEditor.Core.Schema;

public sealed class SettingsKeyEditorSchema
{
    /// <summary>stringList | table | json</summary>
    public string Editor { get; set; } = "";
    /// <summary>collection | properties (when editor is table)</summary>
    public string? TableLayout { get; set; }
    public List<SettingsColumnSchema>? Columns { get; set; }
    public List<SettingsPropertySchema>? Properties { get; set; }
    public bool Sortable { get; set; }
    public bool SoftDelete { get; set; }
    public bool HideKeyColumn { get; set; }
    public string? NestedStringListProperty { get; set; }
    /// <summary>Row property edited in a sub-dialog (one level; no nested dialog inside).</summary>
    public string? NestedProperty { get; set; }
    public SettingsKeyEditorSchema? NestedEditor { get; set; }
    public bool AllowAddRow { get; set; } = true;
    public int? MinListCount { get; set; }
}
