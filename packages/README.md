# Packages

## Seam map

```mermaid
flowchart TB
  subgraph host [Host shell - not in this repo v1]
    Nav[nav config]
    Page[page controller + layout]
    Cache[settings HTTP cache]
  end
  subgraph engine [Editor engine - npm]
    FieldDef[field-def]
    Hydrate[editor-data hydrate/serialize]
    VueUI[schema-settings-editor-vue]
  end
  subgraph contract [HTTP contract - NuGet + TS types]
    GetResp["GET: settings + editorSchema + constraints"]
    Put["PUT: settings document"]
  end
  subgraph registry [Host registry - demo or inventory]
    SchemaProvider[ISettingsEditorSchemaProvider]
    Store[document or column store]
  end
  Page --> FieldDef --> Hydrate --> VueUI
  Page --> Cache --> GetResp
  GetResp --> SchemaProvider
  Put --> Store
```

## npm packages

| Package | Role |
|---------|------|
| `@hyperdav/schema-settings-editor` | Framework-agnostic TS: field defs, hydrate, serialize |
| `@hyperdav/schema-settings-editor-vue` | Vue 3 UI: `SettingsPage`, editors, base `settings-editor.css` |

## NuGet packages (`src/`)

| Package | Role |
|---------|------|
| `SchemaSettingsEditor.Core` | Schema DTOs, validation, sanitization |
| `SchemaSettingsEditor.AspNetCore` | `SettingsControllerBase`, DI helpers |
| `SchemaSettingsEditor.EntityFrameworkCore` | Document store + `IColumnMappedSettingsStore` seam |

## Fixtures

Golden JSON under [`../fixtures/`](../fixtures/) — copied from inventory keys, not live-linked.

## Styling

Styles are split into **layout** (always on) and **theme** (optional):

| File | Responsibility |
|--------|----------------|
| **`settings-editor.layout.css`** | Structure: nav grid, editor header toolbar (title left / hide inactive right), scroll body, pinned footer, table/color cell flex — loaded by `SettingsPage` |
| **`settings-editor.theme.css`** | Colors, borders, shadows — skipped when `use-default-theme={false}` (`.sse--no-theme`) |
| **`settings-editor.css`** | `@import` of both (convenience bundle) |

Hooks are `sse-*` classes (e.g. `.sse-editor-header-top`, `.sse-editor-header-actions`, `.sse-editor-header-checkbox-slot`).

| Configure | How |
|-----------|-----|
| Layout size | `--sse-panel-width`, `--sse-nav-width`; optional `--sse-editor-height` + `--sse-layout-height` with `.sse-editor--fixed` |
| Props | `panel-width`, `editor-height`, `layout-height`, `fixed-panel`, `use-default-theme` |
| Panel modes | **Flow** (default): no `editor-height` — content grows, footer at bottom of panel. **Fixed**: `editor-height` (demo: `100%` in a tall host) — body scrolls, footer pinned |
| Theme only | Override `--sse-color-*` or replace theme with host CSS on `sse-*` classes |
| Demo shell | External styles in `App.vue` |

Inventory can use layout-only + Material styles on the same class names.

Optional later: theme preset package, or document ngVue3 wrapper class (`.settings-vue-host`) for inventory.

## Rules

- Do **not** edit `inventory-app` from this repo.
- HTTP contract matches inventory: `settings` + `editorSchema` + `constraints`.
- Vue UI is **`.vue` SFCs**; shared styles in `settings-editor.css`.
