# schema-settings-editor

Personal open-source **schema-driven settings editor**: NuGet backend packages, TypeScript engine, Vue 3 UI, and a demo app.

Extracted from patterns in [inventory-app](https://github.com/hyperdav/inventory-app) (reference only — that repo stays untouched in v1).

## Repository layout

```
src/           SchemaSettingsEditor.* NuGet projects
packages/      @hyperdav/schema-settings-editor (+ vue)
demo/          SettingsEditor.Demo.Api + Demo.Web
fixtures/      Golden JSON from inventory keys
tests/         .NET unit tests
```

## Quick start (demo)

From repo root (Node 20: `nvm use` reads `.nvmrc`):

```bash
bash scripts/run-demo.sh
```

Open **http://localhost:5173/** — left nav + editor. API listens on **5273**.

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
