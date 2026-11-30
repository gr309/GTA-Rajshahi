/**
 * Per-vehicle fuel or electric battery state (`battery` for auto-rickshaw, `fuel` for sedan/motorcycle).
 */
export class VehicleFuel {
  /** @param {any} vehicleConfig */
  constructor(vehicleConfig) {
    const id = vehicleConfig?.id ?? 'sedan';
    this.energyType = id === 'auto-rickshaw' ? 'battery' : 'fuel';
    this.label = this.energyType === 'battery' ? 'Battery' : 'Fuel';
    this.capacity = 100;
    this.current = 100;
    // Drain per meter driven (~1.8 km range per full tank/charge for observable gameplay)
    this.drainPerMeter = id === 'auto-rickshaw' ? 0.045 : id === 'motorcycle' ? 0.035 : 0.05;
  }

  get isEmpty() {
    return this.current <= 0.01;
  }

  getPercent() {
    return Math.max(0, Math.min(100, Math.round((this.current / this.capacity) * 100)));
  }

  consume(distanceMeters, throttle = 0) {
    if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return;
    const loadFactor = 0.4 + Math.max(0, throttle) * 0.85;
    this.current = Math.max(0, this.current - distanceMeters * this.drainPerMeter * loadFactor);
  }

  refill(amount = 100) {
    const prev = this.current;
    this.current = Math.min(this.capacity, Math.max(0, this.current + amount));
    return this.current - prev;
  }
}
