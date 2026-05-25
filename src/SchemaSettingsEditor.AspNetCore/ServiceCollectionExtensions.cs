using Microsoft.Extensions.DependencyInjection;
using SchemaSettingsEditor.Core.Storage;

namespace SchemaSettingsEditor.AspNetCore;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddSchemaSettingsEditor<TStore, TSchemaProvider>(this IServiceCollection services)
        where TStore : class, ISettingsDocumentStore
        where TSchemaProvider : class, ISettingsEditorSchemaProvider
    {
        services.AddScoped<ISettingsDocumentStore, TStore>();
        services.AddSingleton<ISettingsEditorSchemaProvider, TSchemaProvider>();
        return services;
    }
}
