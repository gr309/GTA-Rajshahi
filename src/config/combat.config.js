/**
 * Centralized fictional combat, health, stamina, vehicle condition, and medical config for V0.11.
 */
export const COMBAT_CONFIG = {
  health: {
    playerMax: 100,
    npcMax: 100,
    hostileMax: 100,
    policeMax: 100,
    respawnInvulnSec: 3.0,
  },

  stamina: {
    max: 100,
    sprintDrainPerSec: 18,
    jumpCost: 12,
    meleeCost: 14,
    regenPerSec: 15,
    exhaustedRecoverThreshold: 15,
  },

  damage: {
    fallSafeSpeedMs: 11.5,
    fallDamagePerMs: 8.5,
    vehicleImpactMinSpeedMs: 7.5,
    vehicleImpactScale: 2.2,
    collisionCooldownSec: 0.8,
    allowConsumablesInCombat: true,
  },

  vehicleCondition: {
    max: 100,
    damagedThreshold: 60,
    criticalThreshold: 25,
    repairCostPerPoint: 1.5,
    minRepairFee: 25,
  },

  medical: {
    respawnFee: 100,
    healServiceFee: 60,
    consumableEffects: {
      water: { health: 0, stamina: 35 },
      tea: { health: 5, stamina: 20 },
      bread: { health: 20, stamina: 10 },
      rice_meal: { health: 45, stamina: 35 },
      first_aid_kit: { health: 65, stamina: 0 },
    },
    clinics: {
      'shaheb-bazar': {
        id: 'clinic_shaheb_bazar',
        name: 'Shaheb Bazar Fictional Medical Clinic',
        anchor: { x: -24, z: 22 },
      },
      'padma-para': {
        id: 'clinic_padma_para',
        name: 'Padma Para Fictional Clinic',
        anchor: { x: 24, z: 24 },
      },
    },
  },

  equipment: {
    unarmed: {
      id: 'unarmed',
      name: 'Unarmed',
      category: 'unarmed',
      damage: 18,
      range: 2.2,
      cooldownSec: 0.45,
      staminaCost: 10,
      maxAmmo: 0,
      requiresAmmo: false,
      defaultOwned: true,
    },
    bamboo_staff: {
      id: 'bamboo_staff',
      name: 'Bamboo Practice Staff (Fictional)',
      category: 'melee',
      damage: 32,
      range: 2.8,
      cooldownSec: 0.55,
      staminaCost: 14,
      maxAmmo: 0,
      requiresAmmo: false,
      defaultOwned: true,
    },
    paint_blaster: {
      id: 'paint_blaster',
      name: 'Arcade Marker Blaster (Fictional)',
      category: 'ranged',
      damage: 28,
      range: 28,
      cooldownSec: 0.35,
      staminaCost: 0,
      maxAmmo: 12,
      reloadSec: 1.2,
      requiresAmmo: true,
      defaultOwned: true,
    },
  },

  hostiles: {
    maxActive: 4,
    detectRange: 20,
    attackRange: 2.2,
    attackDamage: 12,
    attackCooldownSec: 1.4,
  },
};
