/**
 * Reads player driving inputs from InputManager and produces normalized vehicle
 * control signals (throttle, brake, steer, handbrake, horn, recovery).
 */
export class VehicleController {
  /**
   * @param {import('../input/InputManager.js').InputManager} input
   */
  constructor(input) {
    this.input = input;
    /** @type {(() => void) | null} */
    this.onRecoverRequested = null;
    /** @type {(() => void) | null} */
    this.onCameraCycleRequested = null;
    /** @type {(() => void) | null} */
    this.onHornTriggered = null;

    this._lastHornDown = false;
  }

  /**
   * Sample driving control inputs for the current frame.
   * Only call when the player is actively driving a vehicle.
   * @returns {{ throttle: number, brake: number, steer: number, handbrake: boolean, hornHeld: boolean }}
   */
  sampleInput() {
    if (this.input.consumeKeyPress('KeyR')) {
      this.onRecoverRequested?.();
    }
    if (this.input.consumeKeyPress('KeyC')) {
      this.onCameraCycleRequested?.();
    }

    const throttle =
      this.input.isKeyDown('KeyW') || this.input.isKeyDown('ArrowUp') ? 1 : 0;
    const brake =
      this.input.isKeyDown('KeyS') || this.input.isKeyDown('ArrowDown') ? 1 : 0;

    let steer = 0;
    if (this.input.isKeyDown('KeyA') || this.input.isKeyDown('ArrowLeft')) steer += 1;
    if (this.input.isKeyDown('KeyD') || this.input.isKeyDown('ArrowRight')) steer -= 1;

    const handbrake = this.input.isKeyDown('Space');
    const hornHeld = this.input.isKeyDown('KeyH');
    if (hornHeld && !this._lastHornDown) {
      this.onHornTriggered?.();
    }
    this._lastHornDown = hornHeld;

    return { throttle, brake, steer, handbrake, hornHeld };
  }
}
