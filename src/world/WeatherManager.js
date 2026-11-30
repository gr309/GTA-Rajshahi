import * as THREE from 'three';
import { GAMEPLAY_EVENTS } from '../gameplay/GameplayEvents.js';

export const WEATHER_TYPES = {
  CLEAR: {
    id: 'CLEAR',
    label: 'Clear',
    rainIntensity: 0,
    fogScale: 1.0,
    roadGripScale: 1.0,
    pedestrianScale: 1.0,
    lightScale: 1.0,
  },
  OVERCAST: {
    id: 'OVERCAST',
    label: 'Overcast',
    rainIntensity: 0,
    fogScale: 0.85,
    roadGripScale: 0.96,
    pedestrianScale: 0.9,
    lightScale: 0.82,
  },
  LIGHT_RAIN: {
    id: 'LIGHT_RAIN',
    label: 'Light Rain',
    rainIntensity: 0.5,
    fogScale: 0.72,
    roadGripScale: 0.86,
    pedestrianScale: 0.7,
    lightScale: 0.72,
  },
  MONSOON_RAIN: {
    id: 'MONSOON_RAIN',
    label: 'Monsoon Rain',
    rainIntensity: 1.0,
    fogScale: 0.58,
    roadGripScale: 0.76,
    pedestrianScale: 0.55,
    lightScale: 0.62,
  },
  FOG: {
    id: 'FOG',
    label: 'Morning Fog',
    rainIntensity: 0,
    fogScale: 0.45,
    roadGripScale: 0.92,
    pedestrianScale: 0.8,
    lightScale: 0.85,
  },
};

const WEATHER_ORDER = ['CLEAR', 'OVERCAST', 'LIGHT_RAIN', 'MONSOON_RAIN', 'CLEAR', 'FOG'];

/**
 * Pause-aware dynamic weather controller with lightweight recycled rain particles
 * and gameplay traction/visibility/population modifiers.
 */
export class WeatherManager {
  /**
   * @param {import('../gameplay/GameState.js').GameState} gameState
   * @param {import('../gameplay/GameplayEvents.js').GameplayEvents | null} [events=null]
   * @param {THREE.Scene | null} [scene=null]
   */
  constructor(gameState, events = null, scene = null) {
    this.state = gameState;
    this.events = events;
    this.scene = scene;

    this._cycleIndex = 0;
    this._timer = 0;
    this.cycleIntervalSeconds = 180;

    /** @type {THREE.Points | null} */
    this._rainPoints = null;
    this._rainPositions = null;
    this._rainCount = 320;
    if (this.scene) {
      this._initRainParticles();
    }
  }

  get currentWeatherId() {
    return this.state.worldState?.weatherId ?? 'CLEAR';
  }

  get currentWeather() {
    return WEATHER_TYPES[this.currentWeatherId] ?? WEATHER_TYPES.CLEAR;
  }

  setWeather(weatherId) {
    if (!WEATHER_TYPES[weatherId]) return false;
    if (!this.state.worldState) this.state.worldState = { timeMinutes: 510, dayCount: 1, weatherId: 'CLEAR' };
    const prev = this.state.worldState.weatherId;
    this.state.worldState.weatherId = weatherId;
    if (this._rainPoints) {
      this._rainPoints.visible = WEATHER_TYPES[weatherId].rainIntensity > 0;
    }
    if (prev !== weatherId) {
      this.events?.emit(GAMEPLAY_EVENTS.WEATHER_CHANGED, { weather: this.currentWeather, prevWeatherId: prev });
    }
    return true;
  }

  update(dt, focusPos = { x: 0, z: 0 }) {
    this._timer += dt;
    if (this._timer >= this.cycleIntervalSeconds) {
      this._timer = 0;
      this._cycleIndex = (this._cycleIndex + 1) % WEATHER_ORDER.length;
      this.setWeather(WEATHER_ORDER[this._cycleIndex]);
    }

    const w = this.currentWeather;
    if (this._rainPoints) {
      this._rainPoints.visible = w.rainIntensity > 0;
      if (this._rainPoints.visible && this._rainPositions) {
        const speed = 22 + w.rainIntensity * 10;
        const activeDrops = Math.floor(this._rainCount * w.rainIntensity);
        for (let i = 0; i < this._rainCount; i++) {
          const idx = i * 3;
          if (i >= activeDrops) {
            this._rainPositions[idx + 1] = -50;
            continue;
          }
          this._rainPositions[idx + 1] -= speed * dt;
          if (this._rainPositions[idx + 1] < 0) {
            this._rainPositions[idx] = focusPos.x + (Math.random() - 0.5) * 34;
            this._rainPositions[idx + 1] = 14 + Math.random() * 8;
            this._rainPositions[idx + 2] = focusPos.z + (Math.random() - 0.5) * 34;
          }
        }
        this._rainPoints.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  _initRainParticles() {
    const positions = new Float32Array(this._rainCount * 3);
    for (let i = 0; i < this._rainCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = Math.random() * 18;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.14,
      transparent: true,
      opacity: 0.55,
    });
    const pts = new THREE.Points(geo, mat);
    pts.name = 'WeatherRainParticles';
    pts.visible = false;
    pts.frustumCulled = false;
    this.scene.add(pts);
    this._rainPoints = pts;
    this._rainPositions = positions;
  }

  dispose() {
    if (this._rainPoints) {
      this.scene?.remove(this._rainPoints);
      this._rainPoints.geometry?.dispose();
      this._rainPoints.material?.dispose();
      this._rainPoints = null;
      this._rainPositions = null;
    }
  }
}
