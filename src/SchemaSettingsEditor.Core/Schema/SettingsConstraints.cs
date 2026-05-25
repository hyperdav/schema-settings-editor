namespace SchemaSettingsEditor.Core.Schema;

public static class SettingsConstraints
{
    public static int GetMinListCount(
        string key,
        SettingsKeyEditorSchema? schemaEntry,
        SettingsConstraintsDto constraints)
    {
        if (schemaEntry?.MinListCount != null)
            return schemaEntry.MinListCount.Value;

        if (constraints.OptionalListKeys.Contains(key, StringComparer.Ordinal))
            return 0;

        return 1;
    }
}
