export const PLAYER_STATES = Object.freeze({
  ON_FOOT: 'ON_FOOT',
  ENTERING_VEHICLE: 'ENTERING_VEHICLE',
  DRIVING: 'DRIVING',
  EXITING_VEHICLE: 'EXITING_VEHICLE',
});

/**
 * Coordinates transitions between on-foot exploration and vehicle driving states.
 * Guarantees mutually exclusive control ownership so on-foot and driving logic never double-trigger.
 */
export class PlayerStateManager {
  constructor() {
    /** @type {'ON_FOOT' | 'ENTERING_VEHICLE' | 'DRIVING' | 'EXITING_VEHICLE'} */
    this.state = PLAYER_STATES.ON_FOOT;
    /** @type {import('../vehicles/Vehicle.js').Vehicle | null} */
    this.currentVehicle = null;

    this._transitionTimer = 0;
    this._transitionDuration = 0;
    this._startPos = { x: 0, y: 0, z: 0 };
    this._targetPos = { x: 0, y: 0, z: 0 };
    this._pendingExitPose = null;
  }

  get isOnFoot() {
    return this.state === PLAYER_STATES.ON_FOOT;
  }

  get isDriving() {
    return this.state === PLAYER_STATES.DRIVING;
  }

  get isTransitioning() {
    return (
      this.state === PLAYER_STATES.ENTERING_VEHICLE ||
      this.state === PLAYER_STATES.EXITING_VEHICLE
    );
  }

  /**
   * Transition player into a target vehicle seat.
   * @param {import('../vehicles/Vehicle.js').Vehicle} vehicle
   * @param {import('./Player.js').Player} player
   * @param {number} [duration=0.14]
   */
  beginEnter(vehicle, player, duration = 0.14) {
    if (!vehicle || !this.isOnFoot) return false;
    this.currentVehicle = vehicle;
    vehicle.driver = player;
    player.velocity.set(0, 0, 0);
    player.isRunning = false;
    player.grounded = true;

    if (duration <= 0) {
      this.state = PLAYER_STATES.DRIVING;
      this._transitionTimer = 0;
      this._transitionDuration = 0;
      return true;
    }

    this.state = PLAYER_STATES.ENTERING_VEHICLE;
    this._transitionTimer = 0;
    this._transitionDuration = duration;
    this._startPos.x = player.position.x;
    this._startPos.y = player.position.y;
    this._startPos.z = player.position.z;
    return true;
  }

  /**
   * Transition player safely out of the active vehicle to a validated exit pose.
   * @param {{ x: number, y: number, z: number, yaw: number }} exitPose
   * @param {import('./Player.js').Player} player
   * @param {number} [duration=0.12]
   */
  beginExit(exitPose, player, duration = 0.12) {
    if (!this.currentVehicle || !this.isDriving) return false;
    this._pendingExitPose = { ...exitPose };
    this._startPos.x = player.position.x;
    this._startPos.y = player.position.y;
    this._startPos.z = player.position.z;
    this._targetPos.x = exitPose.x;
    this._targetPos.y = exitPose.y;
    this._targetPos.z = exitPose.z;

    if (duration <= 0) {
      this._finishExit(player);
      return true;
    }

    this.state = PLAYER_STATES.EXITING_VEHICLE;
    this._transitionTimer = 0;
    this._transitionDuration = duration;
    return true;
  }

  /**
   * Step enter/exit interpolation and attach player transform cleanly while driving.
   * @param {number} dt
   * @param {import('./Player.js').Player} player
   * @param {import('three').Vector3} seatScratch
   */
  update(dt, player, seatScratch) {
    if (this.state === PLAYER_STATES.ENTERING_VEHICLE && this.currentVehicle) {
      this._transitionTimer += dt;
      const t =
        this._transitionDuration > 0
          ? Math.min(1, this._transitionTimer / this._transitionDuration)
          : 1;
      const smooth = t * t * (3 - 2 * t);
      this.currentVehicle.getWorldSeatPosition(seatScratch);
      player.position.set(
        this._startPos.x + (seatScratch.x - this._startPos.x) * smooth,
        this._startPos.y + (seatScratch.y - this._startPos.y) * smooth,
        this._startPos.z + (seatScratch.z - this._startPos.z) * smooth
      );
      player.yaw = this.currentVehicle.yaw;
      player.syncTransform();
      if (t >= 1) {
        this.state = PLAYER_STATES.DRIVING;
      }
      return;
    }

    if (this.state === PLAYER_STATES.DRIVING && this.currentVehicle) {
      this.currentVehicle.getWorldSeatPosition(seatScratch);
      player.position.copy(seatScratch);
      player.yaw = this.currentVehicle.yaw;
      player.velocity.copy(this.currentVehicle.velocity);
      player.syncTransform();
      return;
    }

    if (this.state === PLAYER_STATES.EXITING_VEHICLE) {
      this._transitionTimer += dt;
      const t =
        this._transitionDuration > 0
          ? Math.min(1, this._transitionTimer / this._transitionDuration)
          : 1;
      const smooth = t * t * (3 - 2 * t);
      player.position.set(
        this._startPos.x + (this._targetPos.x - this._startPos.x) * smooth,
        this._startPos.y + (this._targetPos.y - this._startPos.y) * smooth,
        this._startPos.z + (this._targetPos.z - this._startPos.z) * smooth
      );
      if (this._pendingExitPose) {
        player.yaw = this._pendingExitPose.yaw;
      }
      player.syncTransform();
      if (t >= 1) {
        this._finishExit(player);
      }
    }
  }

  _finishExit(player) {
    const vehicle = this.currentVehicle;
    if (vehicle) {
      vehicle.driver = null;
      vehicle.throttleInput = 0;
      vehicle.isBraking = false;
      vehicle.isHandbraking = false;
    }
    if (this._pendingExitPose) {
      player.position.set(
        this._pendingExitPose.x,
        this._pendingExitPose.y,
        this._pendingExitPose.z
      );
      player.yaw = this._pendingExitPose.yaw;
    }
    player.velocity.set(0, 0, 0);
    player.grounded = true;
    player.syncTransform();
    this.currentVehicle = null;
    this._pendingExitPose = null;
    this.state = PLAYER_STATES.ON_FOOT;
  }

  /** Force reset back to ON_FOOT (used on world reset or map switch). */
  reset(player = null) {
    if (this.currentVehicle) {
      this.currentVehicle.driver = null;
    }
    this.currentVehicle = null;
    this._pendingExitPose = null;
    this._transitionTimer = 0;
    this._transitionDuration = 0;
    this.state = PLAYER_STATES.ON_FOOT;
    if (player) {
      player.velocity.set(0, 0, 0);
    }
  }
}
