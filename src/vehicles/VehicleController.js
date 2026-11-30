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
    const isDown = (action, code) =>
      typeof this.input.isActionDown === 'function' ? this.input.isActionDown(action) : this.input.isKeyDown(code);
    const consume = (action, code) =>
      typeof this.input.consumeActionPress === 'function' ? this.input.consumeActionPress(action) : this.input.consumeKeyPress(code);

    if (consume('reload', 'KeyR')) {
      this.onRecoverRequested?.();
    }
    if (consume('cameraCycle', 'KeyC')) {
      this.onCameraCycleRequested?.();
    }

    const throttle =
      isDown('accelerate', 'KeyW') || this.input.isKeyDown('ArrowUp') ? 1 : 0;
    const brake =
      isDown('brake', 'KeyS') || this.input.isKeyDown('ArrowDown') ? 1 : 0;

    let steer = 0;
    if (isDown('steerLeft', 'KeyA') || this.input.isKeyDown('ArrowLeft')) steer += 1;
    if (isDown('steerRight', 'KeyD') || this.input.isKeyDown('ArrowRight')) steer -= 1;

    const handbrake = isDown('handbrake', 'Space');
    const hornHeld = isDown('horn', 'KeyH');
    if (hornHeld && !this._lastHornDown) {
      this.onHornTriggered?.();
    }
    this._lastHornDown = hornHeld;

    return { throttle, brake, steer, handbrake, hornHeld };
  }
}
