import { GAMEPLAY_CONFIG } from '../config/gameplay.config.js';

/**
 * Fictional Rajshahi shop & service point catalog.
 * Anchor coordinates are resolved onto nearest valid pedestrian/roadside nodes per map
 * so shops never sit inside building colliders.
 */
const SHOP_DEFINITIONS = [
  {
    id: 'shop_padma_grocery',
    name: 'Padma Corner Grocery (Fictional)',
    category: 'grocery',
    openHour: 6,
    closeHour: 22,
    anchor: { x: -16, z: -14 },
    products: [
      { itemId: 'water', price: 20 },
      { itemId: 'bread', price: 35 },
      { itemId: 'tea', price: 15 },
    ],
  },
  {
    id: 'shop_barendra_restaurant',
    name: 'Barendra Tea & Biryani House (Fictional)',
    category: 'restaurant',
    openHour: 7,
    closeHour: 23,
    anchor: { x: 22, z: -12 },
    products: [
      { itemId: 'tea', price: 15 },
      { itemId: 'bread', price: 35 },
      { itemId: 'rice_meal', price: 120 },
      { itemId: 'water', price: 20 },
    ],
  },
  {
    id: 'shop_shaheb_pharmacy',
    name: 'Shaheb Medical Pharmacy (Fictional)',
    category: 'pharmacy',
    openHour: 0,
    closeHour: 24,
    anchor: { x: -24, z: 22 },
    products: [
      { itemId: 'first_aid_kit', price: 180 },
      { itemId: 'water', price: 20 },
    ],
  },
  {
    id: 'shop_general_mart',
    name: 'Rajshahi General Mart (Fictional)',
    category: 'general',
    openHour: 8,
    closeHour: 22,
    anchor: { x: 28, z: 26 },
    products: [
      { itemId: 'water', price: 20 },
      { itemId: 'tea', price: 15 },
      { itemId: 'bread', price: 35 },
      { itemId: 'first_aid_kit', price: 180 },
    ],
  },
  {
    id: 'service_zero_point',
    name: 'Zero Point Vehicle Service (Fictional)',
    category: 'service',
    openHour: 0,
    closeHour: 24,
    anchor: { x: -12, z: 18 },
    serviceFee: GAMEPLAY_CONFIG.shops.serviceFee,
    products: [
      { itemId: 'water', price: 20 },
    ],
  },
];

export class ShopRegistry {
  static list() {
    return SHOP_DEFINITIONS.map((s) => ({
      ...s,
      anchor: { ...s.anchor },
      products: s.products.map((p) => ({ ...p })),
    }));
  }

  static get(shopId) {
    return SHOP_DEFINITIONS.find((s) => s.id === shopId) ?? null;
  }

  static isOpenAtHour(shop, hour = 12) {
    const open = shop?.openHour ?? 0;
    const close = shop?.closeHour ?? 24;
    if (open === 0 && close === 24) return true;
    return hour >= open && hour < close;
  }
}
