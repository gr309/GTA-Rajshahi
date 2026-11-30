/**
 * Central catalog of items available in Project Padma V0.8.
 */
const ITEM_DEFINITIONS = {
  water: {
    id: 'water',
    name: 'Bottled Water',
    category: 'drinks',
    description: 'Clean drinking water (500 ml).',
    stackable: true,
    usable: true,
    defaultPrice: 20,
  },
  tea: {
    id: 'tea',
    name: 'Cha (Milk Tea)',
    category: 'drinks',
    description: 'Hot Bangladeshi milk tea from a roadside stall.',
    stackable: true,
    usable: true,
    defaultPrice: 15,
  },
  bread: {
    id: 'bread',
    name: 'Paratha & Bread',
    category: 'food',
    description: 'Freshly baked flatbread.',
    stackable: true,
    usable: true,
    defaultPrice: 35,
  },
  rice_meal: {
    id: 'rice_meal',
    name: 'Rice & Curry Meal',
    category: 'food',
    description: 'Hearty Bangladeshi rice meal box.',
    stackable: true,
    usable: true,
    defaultPrice: 120,
  },
  first_aid_kit: {
    id: 'first_aid_kit',
    name: 'First-Aid Kit',
    category: 'medical',
    description: 'Basic bandages and antiseptic supplies.',
    stackable: true,
    usable: true,
    defaultPrice: 180,
  },
  delivery_package: {
    id: 'delivery_package',
    name: 'Delivery Package',
    category: 'delivery',
    description: 'Sealed order awaiting recipient delivery.',
    stackable: true,
    usable: false,
    defaultPrice: 0,
  },
  document_envelope: {
    id: 'document_envelope',
    name: 'Document Envelope',
    category: 'documents',
    description: 'Official courier envelope.',
    stackable: true,
    usable: false,
    defaultPrice: 0,
  },
};

export class ItemRegistry {
  static get(itemId) {
    return ITEM_DEFINITIONS[itemId] ?? null;
  }

  static list() {
    return Object.values(ITEM_DEFINITIONS);
  }
}
