# 34 — Shops and Vehicle Services

## Shop Catalog (`src/shops/ShopRegistry.js`)

All shops use fictional names and are placed onto valid nearest `PedestrianGraph` or `RoadGraph` nodes on each map (`Shaheb Bazar` and `Padma Para`):

| Shop ID | Name (Fictional) | Category | Offerings |
|---|---|---|---|
| `shop_padma_grocery` | Padma Corner Grocery | `grocery` | Water (`৳20`), Bread (`৳35`), Cha (`৳15`) |
| `shop_barendra_restaurant` | Barendra Tea & Biryani House | `restaurant` | Cha (`৳15`), Bread (`৳35`), Rice Meal (`৳120`), Water (`৳20`) |
| `shop_shaheb_pharmacy` | Shaheb Medical Pharmacy | `pharmacy` | First-Aid Kit (`৳180`), Water (`৳20`) |
| `shop_general_mart` | Rajshahi General Mart | `general` | Water, Cha, Bread, First-Aid Kit |
| `service_zero_point` | Zero Point Vehicle Service | `service` | Active vehicle recovery & servicing (`৳50`), Water (`৳20`) |

## Workflow (`src/shops/ShopManager.js` & `src/ui/ShopPanel.js`)

- Approaching a shop marker displays `Press E • Shop at <Name>`.
- `ShopManager.purchaseItem()` validates funds via `EconomyManager.spendMoney()` before adding items to `InventoryManager`.
- `ShopManager.serviceVehicle()` logs a `SERVICE_FEE` transaction (`৳50`) and repositions the active vehicle onto the nearest clear road segment via `VehicleManager.recoverVehicle()`.
