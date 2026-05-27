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
| `@hyperdav/schema-settings-editor-vue` | Vue 3 UI: `SettingsEditor`, `SettingsNav`, `SettingsPage` (compose), `useSettingsDocument`, editors, CSS |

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
| **`settings-editor.layout.css`** | Structure: nav grid, editor header toolbar (title left / hide inactive right), scroll body, pinned footer, table/color cell flex — loaded by `SettingsPage` / `SettingsEditor` |
| **`settings-editor.theme.css`** | Colors, borders, shadows — skipped when `use-default-theme={false}` (`.sse--no-theme`) |
| **`settings-editor.css`** | `@import` of both (convenience bundle) |

Hooks are `sse-*` classes (e.g. `.sse-editor-header-top`, `.sse-editor-header-actions`, `.sse-editor-header-checkbox-slot`).

| Configure | How |
|-----------|-----|
| Layout size | `--sse-panel-width`, `--sse-nav-width`; optional `--sse-editor-height` + `--sse-layout-height` with `.sse-editor--fixed` |
| Props | `panel-width`, `editor-height`, `layout-height`, `fixed-panel`, `use-default-theme`, `show-banners` (default on; emits `message` for custom UI) |
| Components | **`SettingsEditor`** — one setting key, per-tab Save + `dirty-change`; **`SettingsNav`** — optional demo nav; **`SettingsPage`** — nav + editor; **`useSettingsDocument`** — shared load/save/dirty state |
| Per-tab save | `saveSetting(key)` serializes one key, merges into full document, PUT (same HTTP contract); `isDirty(key)` for host nav guards; `discardSetting(key)` re-hydrates from last saved `rawSettings` when the user leaves without saving |
| Panel modes | **Flow** (default): omit `editor-height` / `fixed-panel` — panel grows with content, footer after body, host may scroll. **Fixed**: set `fixed-panel` + `layout-height` + `editor-height` (often `100%` inside a flex host) — `.sse-editor-body` scrolls, footer pinned |
| Theme only | Override `--sse-color-*` or replace theme with host CSS on `sse-*` classes |
| Demo shell | External styles in `demo/SettingsEditor.Demo.Web/src/App.vue` — see **Viewport fill** below |

Inventory can use layout-only + Material styles on the same class names.

### Viewport fill (fixed panel) — do not break

This regressed several times in the demo. Keep this checklist before changing layout CSS or `App.vue` shell styles.

**Intended behavior**

| Mode | Props | Host shell | Editor |
|------|--------|------------|--------|
| Flow | No `editor-height`, `fixed-panel` false/omitted | Container height = content | Footer follows table; page/host scrolls |
| Fill viewport | `fixed-panel` + `layout-height` + `editor-height` (e.g. `100%`) | Flex child with `flex: 1 1 0`, `min-height: 0`, definite height (e.g. `100dvh` chain) | `.sse-settings-page--fixed` + `.sse-editor--fixed`; body scrolls inside panel |

**What works (current approach)**

1. **Package** (`settings-editor.layout.css`): `.sse-settings-page--fixed` uses **flex row** (not grid) for the shell, sets `height: var(--sse-layout-height)`, and stretches `.sse-editor--fixed` with `flex: 1 1 0` + `min-height: 0`.
2. **SettingsPage**: `fixed-panel` prop (or `editor-height`) toggles fixed mode; `pageStyle` sets inline `height` when `layoutHeight` is passed (not only the CSS variable).
3. **Demo** (`App.vue`): **Fill viewport height** checkbox binds directly to `fixed-panel` + `100%` heights — no `ResizeObserver`, no pixel measurement.
4. **Demo host CSS**: `.demo-editor-host--fill` grows in `.demo-app--panel-fill` (`overflow: hidden`). Host-only full-height rules for layout-only mode: `.demo-editor-host--fill > .sse-settings-page.sse--no-theme`.
5. **Footer alignment**: right-aligned JSON + Save is **theme only** (`.sse-settings-page:not(.sse--no-theme) .sse-actions-end`). Do not add `margin-left: auto` on `.sse-actions-end` for both theme states in the demo.

**What broke us (avoid)**

- **ResizeObserver + `clientHeight > 0` before setting heights** — deadlock: host stays content-sized until `SettingsPage` is fixed, but fixed mode never enables without a height. Checkbox appeared to do nothing.
- **Grid + `height: 100%` without `grid-template-rows: minmax(0, 1fr)`** — implicit `auto` rows stay content-sized; footer moves with the table.
- **Only setting `--sse-layout-height` via CSS var** — `height: var(--sse-layout-height)` can still compute to `auto` if the percentage has no definite containing block.
- **Forcing `margin-left: auto` on `.sse-actions-end` in demo host CSS for both theme and no-theme** — toggle for default styles looked ineffective.

**Demo reference** — `demo/SettingsEditor.Demo.Web/src/App.vue` (search `demo-editor-host--fill`, `demo-app--panel-fill`).

### JSON editor parity vs inventory (client settings only)

Reference: inventory [`settings.md`](https://github.com/hyperdav/inventory-app/blob/main/SHSInventory.Api/ClientApp/docs/settings.md) (do not edit inventory from this repo).

| Feature | Status in this repo |
|---------|---------------------|
| `stringList`, `table` collection/properties | Done |
| `softDelete`, hide inactive, hard delete | Done |
| `optionalListKeys` / `minListCount` | Done |
| JSON fallback + JSON view toggle | Done |
| `sortable` + drag reorder + `rewriteSortOrder` | Done ([vuedraggable](https://github.com/SortableJS/Vue.Draggable) handle on tbody rows) |
| Nested sub-dialog (`nestedProperty` + `nestedEditor`, or `nestedStringListProperty`) | Done (`NestedEditorDialog` + `FieldEditorBody`; one level; reuses string list / table editors) |
| `hideKeyColumn` + `slugFromValue` | Done (engine + `rowKeyStrategies` on `SettingsPage`) |
| Nav `note` / `columnHeaders` | Done (`notes`, `columnHeaders` props → `buildFieldDefs`) |
| All inventory JSON keys in one demo | Partial — demo adds `platformBaselinesPercent`, `itemTypes`; fixtures cover more shapes |
| Demo `columnHeaders` / `notes` | Done (`App.vue` → `SettingsPage`; consignors overrides) |
| Entity panels (consignors/vendors tables) | Later — separate API, not JSON document |
| Integrations / personal settings tabs | Later — host-only |
| Inventory ngVue3 wire-up | Phase 5 |

## Rules

- Do **not** edit `inventory-app` from this repo.
- HTTP contract matches inventory: `settings` + `editorSchema` + `constraints`.
- Vue UI is **`.vue` SFCs**; shared styles in `settings-editor.css`.
