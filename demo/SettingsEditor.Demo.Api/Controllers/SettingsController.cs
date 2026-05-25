using Microsoft.AspNetCore.Mvc;
using SchemaSettingsEditor.AspNetCore;

namespace SettingsEditor.Demo.Api.Controllers;

[ApiController]
[Route("api/v1/settings")]
public sealed class SettingsController : SettingsControllerBase
{
    public SettingsController(
        SchemaSettingsEditor.Core.Storage.ISettingsDocumentStore store,
        SchemaSettingsEditor.Core.Storage.ISettingsEditorSchemaProvider schemaProvider)
        : base(store, schemaProvider) { }
}
