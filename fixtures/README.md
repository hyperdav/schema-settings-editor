# Golden fixtures

Reference snapshots copied from **inventory-app** behavior (read-only). Used by Vitest in `@hyperdav/schema-settings-editor` to prove hydrate/serialize parity.

| File | Inventory key | Editor type |
|------|---------------|-------------|
| `stringList-shippingBoxSizes.json` | `shippingBoxSizes` | `stringList` |
| `collection-qualityOptions.json` | `qualityOptions` | `table` / `collection` |
| `properties-platformBaselinesPercent.json` | `platformBaselinesPercent` | `table` / `properties` |
| `collection-locations.json` | `locations` | `table` / `collection` + `hideKeyColumn` + nested list |

Each file has `raw`, `editorSchema`, `constraints`, and expected `serialized` (or `hydrated` steps) where applicable.
