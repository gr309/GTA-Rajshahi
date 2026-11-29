import * as THREE from 'three';
import { GAME_CONFIG } from '../config/game.config.js';

/**
 * Skeletal and procedural character animation controller:
 * States: IDLE, WALK, RUN, JUMP, FALL, LAND, DRIVING.
 * Uses THREE.AnimationMixer with smooth crossfading, velocity-scaled
 * playback speeds to prevent foot sliding, and procedural fallback support.
 */
export class PlayerAnimation {
  /**
   * @param {import('./Player.js').Player} player
   */
  constructor(player) {
    this.player = player;

    this.state = 'IDLE';
    this.clipName = 'Procedural';
    this.isTransitioning = false;
    this.drivingMode = false;

    this._cycle = 0;
    this._prevGrounded = true;
    this._airborneTime = 0;
    this._jumpElapsed = 0;
    this._landElapsed = 0;
    this._transitionTimer = 0;

    /** @type {THREE.AnimationMixer | null} */
    this._mixer = null;
    /** @type {Map<string, { action: THREE.AnimationAction, clipName: string, baseSpeed: number, loop: boolean, referenceSpeed?: number }>} */
    this._actions = new Map();
    /** @type {THREE.AnimationAction | null} */
    this._activeAction = null;
  }

  /**
   * Initialize THREE.AnimationMixer and pre-bind all available clip actions
   * from `player.clipBindings` (or `player.clips`).
   */
  initMixerFromPlayer() {
    this.dispose();

    const bindings = this.player.clipBindings ?? {};
    const bindingKeys = Object.keys(bindings);

    if (bindingKeys.length === 0 && this.player.clips.length === 0) {
      this.clipName = 'Procedural';
      this.state = 'IDLE';
      return;
    }

    this._mixer = new THREE.AnimationMixer(this.player.modelRoot);

    for (const [stateName, entry] of Object.entries(bindings)) {
      if (!entry?.clip) continue;
      const action = this._mixer.clipAction(entry.clip);
      action.enabled = true;
      if (entry.loop) {
        action.setLoop(THREE.LoopRepeat, Infinity);
      } else {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      this._actions.set(stateName, {
        action,
        clipName: entry.clip.name,
        baseSpeed: entry.speed ?? 1.0,
        loop: Boolean(entry.loop),
        referenceSpeed: entry.referenceSpeed,
      });
    }

    // Fallback if clips exist without explicit bindings
    if (this._actions.size === 0 && this.player.clips.length > 0) {
      const first = this.player.clips[0];
      const action = this._mixer.clipAction(first);
      this._actions.set('IDLE', {
        action,
        clipName: first.name,
        baseSpeed: 1.0,
        loop: true,
      });
    }

    this.reset();
  }

  /** Reset state machine immediately back to IDLE. */
  reset() {
    this.state = 'IDLE';
    this.drivingMode = false;
    this._prevGrounded = true;
    this._airborneTime = 0;
    this._jumpElapsed = 0;
    this._landElapsed = 0;
    this._transitionTimer = 0;
    this.isTransitioning = false;

    if (this._mixer) {
      this._mixer.stopAllAction();
      const idleEntry = this._actions.get('IDLE');
      if (idleEntry) {
        idleEntry.action.reset();
        idleEntry.action.setEffectiveTimeScale(idleEntry.baseSpeed);
        idleEntry.action.setEffectiveWeight(1);
        idleEntry.action.play();
        this._activeAction = idleEntry.action;
        this.clipName = idleEntry.clipName;
      } else {
        this._activeAction = null;
        this.clipName = 'None';
      }
    } else {
      this.clipName = 'Procedural';
    }
  }

  /**
   * Toggle seated driving animation mode.
   * @param {boolean} enabled
   */
  setDrivingMode(enabled) {
    this.drivingMode = Boolean(enabled);
    if (this.drivingMode && this.state !== 'DRIVING') {
      this._transitionTo('DRIVING', 0.12);
    } else if (!this.drivingMode && this.state === 'DRIVING') {
      this._transitionTo('IDLE', 0.14);
    }
  }

  /**
   * Advance state machine and update active mixer or procedural rig.
   * @param {number} dt
   */
  update(dt) {
    const animCfg = GAME_CONFIG.animation;
    const grounded = this.drivingMode ? true : this.player.grounded;
    const speed = this.drivingMode ? 0 : this.player.horizontalSpeed;

    if (this._transitionTimer > 0) {
      this._transitionTimer = Math.max(0, this._transitionTimer - dt);
      this.isTransitioning = this._transitionTimer > 0;
    } else {
      this.isTransitioning = false;
    }

    if (!grounded) {
      this._airborneTime += dt;
    }

    const nextState = this._evaluateNextState(dt, grounded, speed, animCfg);
    if (nextState !== this.state) {
      const fade =
        nextState === 'LAND' ? animCfg.landFadeDuration : animCfg.fadeDuration;
      this._transitionTo(nextState, fade);
    }

    if (grounded) {
      this._airborneTime = 0;
    }
    this._prevGrounded = grounded;

    if (this._mixer) {
      this._syncLocomotionPlaybackSpeed(speed);
      this._mixer.update(dt);
    } else {
      this._updateProceduralRig(dt, speed);
    }
  }

  /**
   * Determine the desired animation state from physical velocity and ground state.
   */
  _evaluateNextState(dt, grounded, speed, animCfg) {
    if (this.drivingMode) {
      return 'DRIVING';
    }
    const justLeftGround = this._prevGrounded && !grounded;
    const justLanded = !this._prevGrounded && grounded;

    if (!grounded) {
      if (justLeftGround && this.player.velocity.y > 0.6) {
        this._jumpElapsed = 0;
        return 'JUMP';
      }
      if (this.state === 'JUMP') {
        this._jumpElapsed += dt;
        if (this.player.velocity.y < -0.6 || this._jumpElapsed > 0.42) {
          return 'FALL';
        }
        return 'JUMP';
      }
      if (this.player.velocity.y > 0.6) {
        return 'JUMP';
      }
      if (this._airborneTime > animCfg.airborneGraceSeconds) {
        return 'FALL';
      }
      // Within brief curb step-down grace: maintain current ground locomotion
      return this.state === 'RUN' || this.state === 'WALK' ? this.state : 'IDLE';
    }

    if (justLanded && this._airborneTime >= animCfg.landTriggerAirTime) {
      this._landElapsed = 0;
      return 'LAND';
    }

    if (this.state === 'LAND') {
      this._landElapsed += dt;
      // Blend smoothly out of landing once finished or when player sprints/walks
      if (this._landElapsed < animCfg.landDuration && speed < 0.6) {
        return 'LAND';
      }
    }

    if (speed > 3.2 || (this.player.isRunning && speed > 2.6)) {
      return 'RUN';
    }
    if (speed > 0.18) {
      return 'WALK';
    }
    return 'IDLE';
  }

  /**
   * Crossfade cleanly to a new animation state without restarting already-playing clips.
   * @param {string} nextState
   * @param {number} fadeDuration
   */
  _transitionTo(nextState, fadeDuration) {
    const prevState = this.state;
    this.state = nextState;

    if (!this._mixer) {
      this.clipName = 'Procedural';
      this._transitionTimer = fadeDuration;
      this.isTransitioning = true;
      return;
    }

    const entry = this._actions.get(nextState) ?? this._actions.get('IDLE');
    if (!entry) return;

    const nextAction = entry.action;
    this.clipName = entry.clipName;

    if (nextAction === this._activeAction) {
      return;
    }

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveTimeScale(entry.baseSpeed);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (this._activeAction && prevState !== nextState) {
      this._activeAction.crossFadeTo(nextAction, fadeDuration, false);
      this._transitionTimer = fadeDuration;
      this.isTransitioning = true;
    } else {
      this._transitionTimer = 0;
      this.isTransitioning = false;
    }

    this._activeAction = nextAction;
  }

  /**
   * Scale WALK and RUN clip playback speed proportionally to horizontal ground speed
   * to minimize visible foot sliding during acceleration and deceleration.
   * @param {number} speed
   */
  _syncLocomotionPlaybackSpeed(speed) {
    const entry = this._actions.get(this.state);
    if (!entry || !entry.referenceSpeed || entry.referenceSpeed <= 0) return;
    const ratio = THREE.MathUtils.clamp(speed / entry.referenceSpeed, 0.65, 1.35);
    entry.action.setEffectiveTimeScale(entry.baseSpeed * ratio);
  }

  /**
   * Fallback procedural animation driver across all 6 states.
   * @param {number} dt
   * @param {number} speed
   */
  _updateProceduralRig(dt, speed) {
    const rig = this.player.rig;
    if (!rig) return;

    const blend = Math.min(1, dt * 12);

    if (this.state === 'DRIVING') {
      rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.56, blend);
      rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.08, blend);
      rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, 0, blend);
      rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, -1.25, blend);
      rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -1.25, blend);
      rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 1.35, blend);
      rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 1.35, blend);
      rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, -0.82, blend);
      rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -0.82, blend);
      rig.leftForearm.rotation.x = THREE.MathUtils.lerp(rig.leftForearm.rotation.x, -0.45, blend);
      rig.rightForearm.rotation.x = THREE.MathUtils.lerp(rig.rightForearm.rotation.x, -0.45, blend);
      return;
    }

    if (this.state === 'JUMP' || this.state === 'FALL') {
      const isRising = this.state === 'JUMP';
      rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.90, blend);
      rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, isRising ? -0.52 : -0.25, blend);
      rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, isRising ? 0.72 : 0.45, blend);
      rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, isRising ? 0.35 : 0.15, blend);
      rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.25, blend);
      rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, isRising ? -0.7 : -0.95, blend);
      rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, isRising ? 0.45 : -0.85, blend);
      rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.08, blend);
      return;
    }

    if (this.state === 'LAND') {
      rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.80, blend);
      rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, -0.35, blend);
      rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, -0.35, blend);
      rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.65, blend);
      rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.65, blend);
      rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0.16, blend);
      return;
    }

    if (this.state === 'WALK' || this.state === 'RUN') {
      const isRunning = this.state === 'RUN';
      const freq = isRunning ? 11.5 : 7.5;
      const amp = isRunning ? 0.85 : 0.52;
      const speedFactor = THREE.MathUtils.clamp(
        speed / (isRunning ? GAME_CONFIG.player.runSpeed : GAME_CONFIG.player.walkSpeed),
        0.65,
        1.25
      );
      this._cycle += dt * freq * speedFactor;

      const s = Math.sin(this._cycle);
      const c = Math.cos(this._cycle);

      rig.leftHip.rotation.x = s * amp;
      rig.rightHip.rotation.x = -s * amp;
      rig.leftKnee.rotation.x = Math.max(0, -c) * (isRunning ? 0.95 : 0.55);
      rig.rightKnee.rotation.x = Math.max(0, c) * (isRunning ? 0.95 : 0.55);
      rig.leftShoulder.rotation.x = -s * amp * 0.85;
      rig.rightShoulder.rotation.x = s * amp * 0.85;
      rig.leftForearm.rotation.x = isRunning ? -0.95 : -0.35;
      rig.rightForearm.rotation.x = isRunning ? -0.95 : -0.35;
      rig.hips.position.y = 0.90 + Math.abs(c) * (isRunning ? 0.065 : 0.032);
      rig.torso.rotation.x = THREE.MathUtils.lerp(
        rig.torso.rotation.x,
        isRunning ? 0.16 : 0.05,
        dt * 10
      );
      rig.torso.rotation.y = s * 0.08;
      return;
    }

    // IDLE breathing
    this._cycle += dt * 2.1;
    const breath = Math.sin(this._cycle);
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, 0.90 + breath * 0.01, blend);
    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, 0, blend);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, 0, blend);
    rig.leftHip.rotation.x = THREE.MathUtils.lerp(rig.leftHip.rotation.x, 0, blend);
    rig.rightHip.rotation.x = THREE.MathUtils.lerp(rig.rightHip.rotation.x, 0, blend);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0, blend);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0, blend);
    rig.leftShoulder.rotation.x = THREE.MathUtils.lerp(rig.leftShoulder.rotation.x, breath * 0.03, blend);
    rig.rightShoulder.rotation.x = THREE.MathUtils.lerp(rig.rightShoulder.rotation.x, -breath * 0.03, blend);
    rig.leftForearm.rotation.x = THREE.MathUtils.lerp(rig.leftForearm.rotation.x, -0.1, blend);
    rig.rightForearm.rotation.x = THREE.MathUtils.lerp(rig.rightForearm.rotation.x, -0.1, blend);
  }

  dispose() {
    if (this._mixer) {
      this._mixer.stopAllAction();
      this._mixer.uncacheRoot(this.player.modelRoot);
      this._mixer = null;
    }
    this._actions.clear();
    this._activeAction = null;
  }
}
