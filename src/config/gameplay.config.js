/**
 * Central gameplay, economy, inventory, shop, and job configuration for Project Padma V0.8.
 * All currency values are integer Bangladeshi Taka (BDT, ৳).
 */
export const GAMEPLAY_CONFIG = {
  currencySymbol: '৳',
  startingBalance: 500,

  progression: {
    xpPerLevel: 100,
    maxLevel: 50,
  },

  interaction: {
    defaultRadius: 3.2,
    promptKey: 'KeyE',
  },

  jobs: {
    maxAvailableJobs: 6,
    pickupRadius: 6.5,
    deliveryRadius: 5.5,
    onFootInteractRadius: 3.5,
    vehicleStopSpeedMs: 1.6, // <= ~5.8 km/h counts as stopped
    minRouteDistanceM: 45,
    maxRouteDistanceM: 320,
    types: {
      'auto-rickshaw-transport': {
        id: 'auto-rickshaw-transport',
        category: 'transport',
        title: 'EasyBike Passenger Trip',
        requiredVehicleType: 'auto-rickshaw',
        baseFare: 40,
        farePer100m: 18,
        xpReward: 35,
        minLevel: 1,
        timeLimitSec: null,
      },
      'taxi-transport': {
        id: 'taxi-transport',
        category: 'transport',
        title: 'Sedan Taxi Fare',
        requiredVehicleType: 'sedan',
        baseFare: 80,
        farePer100m: 30,
        xpReward: 50,
        minLevel: 1,
        timeLimitSec: null,
      },
      'food-delivery': {
        id: 'food-delivery',
        category: 'delivery',
        title: 'Hot Meal Delivery',
        requiredVehicleType: null, // Motorcycle recommended, any vehicle or on foot works
        itemId: 'delivery_package',
        baseReward: 65,
        rewardPer100m: 22,
        xpReward: 40,
        minLevel: 1,
        timeLimitSec: 180,
      },
      'parcel-delivery': {
        id: 'parcel-delivery',
        category: 'delivery',
        title: 'Bazar Parcel Dispatch',
        requiredVehicleType: null,
        itemId: 'delivery_package',
        baseReward: 75,
        rewardPer100m: 24,
        xpReward: 45,
        minLevel: 1,
        timeLimitSec: 210,
      },
      'courier-walk': {
        id: 'courier-walk',
        category: 'courier',
        title: 'On-Foot Document Courier',
        requiredVehicleType: null,
        itemId: 'document_envelope',
        baseReward: 55,
        rewardPer100m: 25,
        xpReward: 30,
        minLevel: 1,
        timeLimitSec: null,
      },
    },
  },

  shops: {
    serviceFee: 50,
  },
};
