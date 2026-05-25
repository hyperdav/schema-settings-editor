using Microsoft.EntityFrameworkCore;

namespace SchemaSettingsEditor.EntityFrameworkCore.Document;

public sealed class SettingsDocumentDbContext : DbContext
{
    public SettingsDocumentDbContext(DbContextOptions<SettingsDocumentDbContext> options)
        : base(options) { }

    public DbSet<SettingsDocumentEntity> SettingsDocuments => Set<SettingsDocumentEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<SettingsDocumentEntity>(e =>
        {
            e.HasKey(x => x.TenantId);
            e.Property(x => x.SettingsJson).IsRequired();
        });
    }
}
