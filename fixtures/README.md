# Golden fixtures

Reference snapshots copied from **inventory-app** behavior (read-only). Used by Vitest in `@hyperdav/schema-settings-editor` to prove hydrate/serialize parity.

| File | Inventory key | Editor type |
|------|---------------|-------------|
| `stringList-tags.json` | `tags` | `stringList` + `optionalListKeys` |
| `stringList-shippingBoxSizes.json` | `shippingBoxSizes` | `stringList` |
| `collection-sourceFilters.json` | `sourceFilters` | `table` / `collection` + soft delete |
| `collection-qualityOptions.json` | `qualityOptions` | `table` / `collection` + sortable |
| `collection-consignors.json` | `consignors` | `table` / `collection` + color + soft delete |
| `nested-collection-feeTiers.json` | `consignors.feeTiers` | nested `table` / `collection` in sub-dialog |
| `collection-scheduleSlots.json` | `scheduleSlots` | `date` / `time` / `datetime` columns |
| `properties-platformBaselinesPercent.json` | `platformBaselinesPercent` | `table` / `properties` |
| `collection-locations.json` | `locations` | `table` / `collection` + `hideKeyColumn` + nested list |
| `properties-uiSettings.json` | `uiSettings` | `table` / `properties` + boolean |

Each file has `raw`, `editorSchema`, `constraints`, and expected `serialized` (or `hydrated` steps) where applicable.
