# Source code map

Where everything lives at the repo root. **Library source is split across two folders** — not only `packages/`.

## Short answer: is source in `packages/`?

| Folder | Contains library source? | Stack |
|--------|--------------------------|--------|
| **`packages/`** | **Yes** — npm libraries (TypeScript + Vue) | Frontend |
| **`src/`** | **Yes** — NuGet libraries (C#) | Backend |
| **`demo/`** | No — sample app that *uses* the libraries | Both |
| **`fixtures/`**, **`tests/`**, **`scripts/`** | No — data, tests, tooling | — |

`packages/` is a common monorepo name for **npm** packages. .NET source lives in **`src/`** (typical for C# repos). Both are “the product”; neither is the demo.

Build output (not source): `packages/*/dist/`, `*/bin/`, `*/obj/`, `node_modules/` — gitignored.

---

## Root folder map

```
schema-settings-editor/
├── src/                    ← NuGet library SOURCE (.NET)
├── packages/               ← npm library SOURCE (TS + Vue)
├── demo/                   ← runnable sample (not published)
├── fixtures/               ← golden JSON (reference data)
├── tests/                  ← .NET unit tests
├── scripts/                ← run-demo.sh, etc.
├── SchemaSettingsEditor.sln
├── README.md
├── STRUCTURE.md            ← this file
└── LICENSE
```

---

## Backend map (`src/` + demo API)

All C# **library** source is under **`src/`**. The runnable API sample is **`demo/SettingsEditor.Demo.Api/`** (not published).

Published NuGet: `SchemaSettingsEditor.Core`, `.AspNetCore`, `.EntityFrameworkCore`  
Solution: `SchemaSettingsEditor.sln`

### Backend tree (libraries)

```
src/
├── SchemaSettingsEditor.Core/              # contract + validate + sanitize (no ASP.NET)
│   ├── Schema/
│   │   ├── SettingsGetResponse.cs        # GET body: settings + editorSchema + constraints
│   │   ├── SettingsEditorSchema.cs       # Dictionary<string, SettingsKeyEditorSchema>
│   │   ├── SettingsKeyEditorSchema.cs    # per-key: editor, tableLayout, columns, softDelete, …
│   │   ├── SettingsColumnSchema.cs       # table column: property, header, input
│   │   ├── SettingsPropertySchema.cs     # properties-table row defs
│   │   ├── SettingsConstraints.cs        # runtime constraints model
│   │   └── SettingsConstraintsDto.cs     # optionalListKeys, etc.
│   ├── Storage/
│   │   └── ISettingsDocumentStore.cs     # Get/Save settings JSON document
│   │       ISettingsEditorSchemaProvider # host supplies schema + constraints (same file)
│   ├── Validation/
│   │   └── SettingsSchemaValidator.cs    # PUT validation against schema/constraints
│   └── Sanitization/
│       └── SettingsDocumentSanitizer.cs  # strip unknown keys, normalize shapes
│
├── SchemaSettingsEditor.AspNetCore/        # HTTP surface (depends on Core)
│   ├── SettingsControllerBase.cs         # GET + PUT /api/v1/settings
│   └── ServiceCollectionExtensions.cs    # AddSchemaSettingsEditor<TStore,TSchemaProvider>()
│
└── SchemaSettingsEditor.EntityFrameworkCore/   # optional storage (depends on Core)
    ├── Document/                           # one JSON blob per tenant (demo uses this)
    │   ├── SettingsDocumentEntity.cs     # EF row: TenantId, SettingsJson, UpdatedUtc
    │   ├── SettingsDocumentDbContext.cs  # EF DbContext
    │   └── DocumentSettingsStore.cs      # ISettingsDocumentStore → SQLite
    └── Column/
        └── IColumnMappedSettingsStore.cs # seam only — inventory maps columns ↔ JSON
```

### Demo API tree (host wiring, not NuGet)

```
demo/SettingsEditor.Demo.Api/
├── Program.cs                            # SQLite demo-settings.db, DI, seed data, CORS
├── DemoSchemaProvider.cs                 # ISettingsEditorSchemaProvider — demo keys/schema
└── Controllers/
    └── SettingsController.cs             # [Route("api/v1/settings")] → SettingsControllerBase
```

### Request flow (GET / PUT)

```mermaid
sequenceDiagram
  participant Web as Demo.Web
  participant Ctrl as SettingsController
  participant Base as SettingsControllerBase
  participant Schema as DemoSchemaProvider
  participant Store as DocumentSettingsStore
  participant Val as Core Validator/Sanitizer

  Web->>Ctrl: GET /api/v1/settings
  Ctrl->>Base: Get()
  Base->>Store: GetSettingsAsync()
  Base->>Schema: GetEditorSchema(), GetConstraints()
  Base-->>Web: SettingsGetResponse

  Web->>Ctrl: PUT body (settings keys)
  Ctrl->>Base: Put(body)
  Base->>Val: Sanitize + TryValidate
  Base->>Store: SaveSettingsAsync()
  Base-->>Web: sanitized JSON
```

| Step | Type | Responsibility |
|------|------|----------------|
| **SettingsController** | Demo | Thin subclass; route `api/v1/settings` |
| **SettingsControllerBase** | Library | Orchestrates store + schema + validate on PUT |
| **ISettingsEditorSchemaProvider** | Host impl | `DemoSchemaProvider` — which keys exist, column defs |
| **ISettingsDocumentStore** | Library impl | `DocumentSettingsStore` — persist `Dictionary<string, JsonElement>` |
| **SettingsDocumentSanitizer** | Core | Remove keys not in schema before validate |
| **SettingsSchemaValidator** | Core | Enforce editor shapes, min counts, optional lists |

### HTTP contract (matches frontend `types.ts`)

| Method | Path | Response / body |
|--------|------|-----------------|
| `GET` | `/api/v1/settings` | `{ settings, editorSchema, constraints }` |
| `PUT` | `/api/v1/settings` | Body: `{ [key]: JsonValue, … }` — full settings document |

### Project references (who depends on whom)

```
SchemaSettingsEditor.Core                    (no upstream package projects)
    ↑
    ├── SchemaSettingsEditor.AspNetCore
    └── SchemaSettingsEditor.EntityFrameworkCore

SettingsEditor.Demo.Api
    → references Core, AspNetCore, EntityFrameworkCore
```

### Backend “where do I edit X?”

| Task | Path |
|------|------|
| Add a settings key / column schema | Host: `DemoSchemaProvider.cs` (inventory: own provider) |
| Change GET/PUT behavior | `src/SchemaSettingsEditor.AspNetCore/SettingsControllerBase.cs` |
| Validation rules | `src/SchemaSettingsEditor.Core/Validation/SettingsSchemaValidator.cs` |
| What keys are allowed on PUT | `src/SchemaSettingsEditor.Core/Sanitization/SettingsDocumentSanitizer.cs` |
| Response / schema DTO shapes | `src/SchemaSettingsEditor.Core/Schema/*.cs` |
| SQLite document persistence | `src/SchemaSettingsEditor.EntityFrameworkCore/Document/*.cs` |
| Inventory column-store seam | `src/SchemaSettingsEditor.EntityFrameworkCore/Column/IColumnMappedSettingsStore.cs` |
| Demo DB path, seed data, CORS | `demo/SettingsEditor.Demo.Api/Program.cs` |

### Backend tests

```
tests/SchemaSettingsEditor.Core.Tests/
└── SettingsSchemaValidatorTests.cs
```

Run: `dotnet test` from repo root.

**JSON parity checklist** (client settings document only): see [`packages/README.md`](packages/README.md) § *JSON editor parity vs inventory*.

---

## `packages/` — npm packages (frontend source)

Published as: `@hyperdav/schema-settings-editor`, `@hyperdav/schema-settings-editor-vue`

See also [`packages/README.md`](packages/README.md) (seam map, styling, viewport-fill notes).

```
packages/
├── README.md
├── schema-settings-editor/              # engine (framework-agnostic)
│   └── src/
│       ├── index.ts                     # public exports
│       ├── types.ts                     # API/types
│       ├── field-def.ts                 # FieldDef model
│       ├── editor-data.ts               # hydrate / serialize (largest file)
│       ├── format.ts
│       └── editor-data.test.ts          # Vitest
└── schema-settings-editor-vue/          # Vue 3 UI
    └── src/
        ├── index.ts                     # exports SettingsEditor, SettingsNav, SettingsPage, useSettingsDocument
        ├── useSettingsDocument.ts       # load/save/dirty (full-doc PUT, per-key save)
        ├── components/
        │   ├── SettingsPage/
        │   │   └── SettingsPage.vue       # compose: SettingsNav + SettingsEditor
        │   ├── SettingsEditor/
        │   │   └── SettingsEditor.vue     # single-key panel (host integration surface)
        │   ├── SettingsNav/
        │   │   └── SettingsNav.vue        # optional demo nav
        │   ├── TableEditor/
        │   │   └── TableEditor.vue        # collection / properties tables
        │   └── StringListEditor/
        │       └── StringListEditor.vue
        └── styles/
            ├── settings-editor.layout.css # structure (always on)
            ├── settings-editor.theme.css  # colors (optional)
            └── settings-editor.css        # @import both
```

---

## `demo/` — sample application (not published)

Wires libraries together for local try-out. Replace this in a real host (e.g. inventory).

```
demo/
├── SettingsEditor.Demo.Api/             # ASP.NET Core API :5273
│   ├── Program.cs                       # DI, SQLite, schema provider
│   ├── DemoSchemaProvider.cs            # tags, consignors, platformBaselinesPercent, …
│   └── Controllers/
│       └── SettingsController.cs        # extends SettingsControllerBase
└── SettingsEditor.Demo.Web/             # Vite + Vue :5173
    ├── vite.config.ts                   # aliases → packages/…/src
    └── src/
        ├── main.ts
        └── App.vue                      # demo chrome, toggles, host CSS
```

---

## `fixtures/` — reference JSON

Copied from inventory shapes; not loaded at runtime by default.

| File | Kind |
|------|------|
| `stringList-tags.json` | optional string list |
| `stringList-shippingBoxSizes.json` | string list |
| `collection-sourceFilters.json` | soft-delete collection |
| `collection-qualityOptions.json` | collection table |
| `collection-consignors.json` | color + number columns |
| `properties-platformBaselinesPercent.json` | properties object |
| `collection-locations.json` | collection + nested data |
| `properties-uiSettings.json` | boolean properties |

---

## `tests/` — .NET tests

```
tests/
└── SchemaSettingsEditor.Core.Tests/
    └── SettingsSchemaValidatorTests.cs
```

npm tests: `packages/schema-settings-editor` → `npm test` (Vitest).

---

## `scripts/` — dev commands

| Script | Role |
|--------|------|
| `run-demo.sh` | API + web, port checks |
| `run-demo-api.sh` | API only |
| `run-demo-web.sh` | Vite only |
| `wait-for-demo-api.sh` | health wait |

---

## How pieces connect

```mermaid
flowchart TB
  subgraph libs [Published library source]
    SRC[src/ NuGet]
    ENG[packages/schema-settings-editor]
    VUE[packages/schema-settings-editor-vue]
  end
  subgraph sample [demo/ — not published]
    API[Demo.Api]
    WEB[Demo.Web]
  end
  VUE --> ENG
  WEB --> VUE
  WEB --> ENG
  API --> SRC
  WEB -->|HTTP| API
```

---

## “Where do I edit X?”

| Task | Path |
|------|------|
| Table/string-list/JSON logic | `packages/schema-settings-editor/src/editor-data.ts` |
| UI layout / pinned footer | `packages/schema-settings-editor-vue/src/styles/settings-editor.layout.css` |
| Colors / card chrome | `packages/schema-settings-editor-vue/src/styles/settings-editor.theme.css` |
| Page component | `packages/schema-settings-editor-vue/src/components/SettingsPage/SettingsPage.vue` |
| HTTP contract / validation | `src/SchemaSettingsEditor.Core/` |
| Controller base | `src/SchemaSettingsEditor.AspNetCore/SettingsControllerBase.cs` |
| Demo schema keys | `demo/SettingsEditor.Demo.Api/DemoSchemaProvider.cs` |
| Demo shell / fill viewport toggle | `demo/SettingsEditor.Demo.Web/src/App.vue` |

---

## Rough size (~lines of hand-written source)

| Area | Lines |
|------|------:|
| `src/` (all .cs) | ~400 |
| `packages/schema-settings-editor/src` | ~630 (+ ~175 tests) |
| `packages/schema-settings-editor-vue/src` | ~1,160 |
| `demo/` | ~580 |
| `tests/` (.NET) | ~45 |

**Total product source** ≈ 2,400 lines excluding config, lockfiles, and generated folders.
