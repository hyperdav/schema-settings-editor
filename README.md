# schema-settings-editor

Personal open-source **schema-driven settings editor**: NuGet backend packages, TypeScript engine, Vue 3 UI, and a demo app.

Extracted from patterns in [inventory-app](https://github.com/hyperdav/inventory-app) (reference only — that repo stays untouched in v1).

## Repository layout

**Library source is in two places:** `src/` (C# / NuGet) and `packages/` (TypeScript + Vue / npm). `demo/` only consumes those libraries.

Full map (file-level detail): **[STRUCTURE.md](STRUCTURE.md)**

```
schema-settings-editor/
├── src/              ← C# library SOURCE (NuGet) — backend map below
├── packages/         ← TS + Vue library SOURCE (npm)
│   ├── schema-settings-editor/src/       editor-data.ts, types, …
│   └── schema-settings-editor-vue/src/   SettingsPage, TableEditor, CSS
├── demo/             ← sample app (uses both libraries)
│   ├── SettingsEditor.Demo.Api/          Program, DemoSchemaProvider, SettingsController
│   └── SettingsEditor.Demo.Web/          App.vue, Vite
├── fixtures/
├── tests/
└── scripts/
```

**Backend (`src/` + demo API)** — full map in [STRUCTURE.md § Backend](STRUCTURE.md#backend-map-src--demo-api):

```
src/
├── SchemaSettingsEditor.Core/            # schema DTOs, validate, sanitize, store interfaces
│   ├── Schema/                           # SettingsGetResponse, SettingsKeyEditorSchema, …
│   ├── Storage/                          # ISettingsDocumentStore, ISettingsEditorSchemaProvider
│   ├── Validation/                       # SettingsSchemaValidator
│   └── Sanitization/                     # SettingsDocumentSanitizer
├── SchemaSettingsEditor.AspNetCore/      # SettingsControllerBase (GET/PUT)
└── SchemaSettingsEditor.EntityFrameworkCore/
    ├── Document/                         # DocumentSettingsStore + SQLite (demo)
    └── Column/                           # IColumnMappedSettingsStore (inventory seam)

demo/SettingsEditor.Demo.Api/
├── Program.cs                            # DI, demo-settings.db, seed, CORS
├── DemoSchemaProvider.cs                 # editor schema for demo keys
└── Controllers/SettingsController.cs     # route api/v1/settings
```

## Quick start (demo)

From repo root (Node 20: `nvm use` reads `.nvmrc`):

```bash
bash scripts/run-demo.sh
```

Open **http://localhost:5173/** — left nav + editor. API listens on **5273**.

Demo toggles: **Fill viewport height** / **Default package styles** — how they interact with layout is documented in [`packages/README.md`](packages/README.md) (section **Viewport fill — do not break**).

If **Consignors** shows raw JSON with “No editor schema”, an old API is still bound to port **5273**. Stop it and restart (`bash scripts/run-demo.sh`). On startup the API logs `Demo editor schema keys: …` — that list must include `consignors`.

**Two terminals** instead: `dotnet run --project demo/SettingsEditor.Demo.Api`, then `cd demo/SettingsEditor.Demo.Web && npm install && npm run dev`.

### Run from Cursor / VS Code

1. Open the **Run and Debug** panel (sidebar play icon).
2. Choose **▶ Demo: API + Web** from the dropdown.
3. Press **F5** (or the green play button).

That runs **one terminal**: API in the background, then Vite on **5173** (no race, no extra task terminals). Ctrl+C stops both.

Or from a shell: `bash scripts/run-demo.sh`

Individual configs **Demo API** and **Demo Web** are for running only one side. **Terminal → Run Task → ▶ Demo: API + Web** is the same stack without the JS debugger attached to npm.

Requires the [C# Dev Kit](https://marketplace.visualstudio.com/items?itemName=ms-dotnettools.csdevkit) (or C# extension) for the API launch.

### Tests

```bash
dotnet test
cd packages/schema-settings-editor && npm test
```

## Packages

| Feed | IDs |
|------|-----|
| NuGet | `SchemaSettingsEditor.Core`, `.AspNetCore`, `.EntityFrameworkCore` |
| npm | `@hyperdav/schema-settings-editor`, `@hyperdav/schema-settings-editor-vue` |

## License

MIT — see [LICENSE](LICENSE).
