using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using SchemaSettingsEditor.Core.Sanitization;
using SchemaSettingsEditor.Core.Schema;
using SchemaSettingsEditor.Core.Storage;
using SchemaSettingsEditor.Core.Validation;

namespace SchemaSettingsEditor.AspNetCore;

public abstract class SettingsControllerBase : ControllerBase
{
    private readonly ISettingsDocumentStore _store;
    private readonly ISettingsEditorSchemaProvider _schemaProvider;

    protected SettingsControllerBase(
        ISettingsDocumentStore store,
        ISettingsEditorSchemaProvider schemaProvider)
    {
        _store = store;
        _schemaProvider = schemaProvider;
    }

    [HttpGet]
    public async Task<ActionResult<SettingsGetResponse>> Get(CancellationToken ct = default)
    {
        return Ok(new SettingsGetResponse
        {
            Settings = await _store.GetSettingsAsync(ct),
            EditorSchema = _schemaProvider.GetEditorSchema(),
            Constraints = _schemaProvider.GetConstraints(),
        });
    }

    [HttpPut]
    public async Task<ActionResult<Dictionary<string, JsonElement>>> Put(
        [FromBody] Dictionary<string, JsonElement>? body,
        CancellationToken ct = default)
    {
        if (body == null)
            return BadRequest("Body required.");

        var schema = _schemaProvider.GetEditorSchema();
        var constraints = _schemaProvider.GetConstraints();
        var sanitized = SettingsDocumentSanitizer.Sanitize(body, schema);

        if (!SettingsSchemaValidator.TryValidate(sanitized, schema, constraints, out var error))
            return BadRequest(error);

        await _store.SaveSettingsAsync(sanitized, ct);
        return Ok(sanitized);
    }
}
