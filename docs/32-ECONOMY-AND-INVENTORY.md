# 32 — Economy and Inventory

## Economy (`src/economy/`)

- **Currency:** Integer Bangladeshi Taka (`৳`, starting balance `৳500` in `GAMEPLAY_CONFIG`).
- **`EconomyManager.js`:** Enforces integer rounding, rejects non-positive/NaN amounts, blocks purchases when `balance < cost` (preventing negative balances), logs immutable `Transaction` records (`JOB_REWARD`, `SHOP_PURCHASE`, `SERVICE_FEE`, `ADJUSTMENT`), and tracks rewarded job IDs in a `Set` so duplicate job rewards are impossible.
- **`GameState.js` & `GameplayEvents.js`:** Decoupled serializable state (`toJSON()`) and pub/sub event bus (`MONEY_CHANGED`, `ITEM_ADDED`, `ITEM_REMOVED`, `SHOP_PURCHASED`).

## Inventory (`src/inventory/`)

- **`ItemRegistry.js`:** Defines stackable items across `drinks` (`water`, `tea`), `food` (`bread`, `rice_meal`), `medical` (`first_aid_kit`), `delivery` (`delivery_package`), and `documents` (`document_envelope`).
- **`InventoryManager.js`:** Supports `addItem`, `removeItem`, `useItem` (usable consumables only; job packages cannot be consumed), `hasItem`, `getQuantity`, and `getAllItems`.
- **`InventoryPanel.js` (`I` key):** Displays owned items, quantities, `Use` buttons, and player profile metrics.
