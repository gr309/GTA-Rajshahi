/**
 * Centralized Point-of-Interest registry distinguishing verified real-world OSM landmarks
 * from fictional gameplay service locations (shops, job kiosks, clinics, police posts).
 */
export class PointOfInterestRegistry {
  constructor() {
    /** @type {Array<any>} */
    this.verifiedLandmarks = [];
    /** @type {Array<any>} */
    this.fictionalServices = [];
  }

  setVerifiedLandmarks(landmarks = []) {
    this.verifiedLandmarks = landmarks.map((lm) => ({
      ...lm,
      verified: true,
      fictional: false,
    }));
  }

  setFictionalServices(services = []) {
    this.fictionalServices = services.map((s) => ({
      ...s,
      verified: false,
      fictional: true,
    }));
  }

  getAll() {
    return [...this.verifiedLandmarks, ...this.fictionalServices];
  }

  clear() {
    this.verifiedLandmarks = [];
    this.fictionalServices = [];
  }
}
