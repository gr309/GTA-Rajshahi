/**
 * Audio asset & procedural synthesis manifest for Project Padma V0.12.
 * All sounds are synthesized procedurally via Web Audio API (no external copyrighted audio).
 */
export const AUDIO_MANIFEST = {
  license: 'Original procedural Web Audio synthesis for Project Padma',
  categories: ['music', 'sfx', 'ambient', 'vehicle', 'ui'],
  sfx: {
    ui_click: { freq: 520, type: 'sine', duration: 0.05, gain: 0.14, bus: 'ui', cooldownMs: 40 },
    job_accepted: { freq: 440, freq2: 587, type: 'triangle', duration: 0.16, gain: 0.2, bus: 'sfx', cooldownMs: 120 },
    job_completed: { freq: 523, freq2: 784, type: 'triangle', duration: 0.28, gain: 0.24, bus: 'sfx', cooldownMs: 250 },
    mission_accepted: { freq: 392, freq2: 523, type: 'triangle', duration: 0.22, gain: 0.22, bus: 'sfx', cooldownMs: 180 },
    mission_completed: { freq: 523, freq2: 1046, type: 'triangle', duration: 0.36, gain: 0.26, bus: 'sfx', cooldownMs: 300 },
    mission_failed: { freq: 240, freq2: 140, type: 'sawtooth', duration: 0.34, gain: 0.2, bus: 'sfx', cooldownMs: 300 },
    money_received: { freq: 880, freq2: 1175, type: 'sine', duration: 0.14, gain: 0.18, bus: 'sfx', cooldownMs: 100 },
    shop_purchased: { freq: 659, freq2: 880, type: 'sine', duration: 0.15, gain: 0.18, bus: 'sfx', cooldownMs: 100 },
    item_used: { freq: 493, freq2: 659, type: 'sine', duration: 0.14, gain: 0.16, bus: 'sfx', cooldownMs: 120 },
    damage_taken: { freq: 150, freq2: 85, type: 'sawtooth', duration: 0.16, gain: 0.22, bus: 'sfx', cooldownMs: 160 },
    healed: { freq: 523, freq2: 698, type: 'sine', duration: 0.2, gain: 0.18, bus: 'sfx', cooldownMs: 180 },
    equipment_changed: { freq: 360, type: 'triangle', duration: 0.07, gain: 0.14, bus: 'sfx', cooldownMs: 60 },
    attack: { freq: 260, freq2: 140, type: 'triangle', duration: 0.11, gain: 0.18, bus: 'sfx', cooldownMs: 90 },
    wanted_up: { freq: 620, freq2: 840, type: 'square', duration: 0.22, gain: 0.16, bus: 'sfx', cooldownMs: 350 },
    arrest: { freq: 220, freq2: 110, type: 'sawtooth', duration: 0.35, gain: 0.22, bus: 'sfx', cooldownMs: 400 },
    defeat: { freq: 196, freq2: 98, type: 'sawtooth', duration: 0.45, gain: 0.24, bus: 'sfx', cooldownMs: 500 },
    respawn: { freq: 392, freq2: 587, type: 'sine', duration: 0.3, gain: 0.2, bus: 'sfx', cooldownMs: 400 },
    vehicle_enter: { freq: 220, freq2: 330, type: 'triangle', duration: 0.1, gain: 0.16, bus: 'vehicle', cooldownMs: 120 },
    vehicle_exit: { freq: 300, freq2: 200, type: 'triangle', duration: 0.1, gain: 0.16, bus: 'vehicle', cooldownMs: 120 },
    vehicle_collision: { freq: 110, freq2: 55, type: 'sawtooth', duration: 0.2, gain: 0.25, bus: 'vehicle', cooldownMs: 180 },
    vehicle_repair: { freq: 440, freq2: 660, type: 'triangle', duration: 0.22, gain: 0.2, bus: 'vehicle', cooldownMs: 250 },
    landmark_discovered: { freq: 587, freq2: 880, type: 'sine', duration: 0.28, gain: 0.2, bus: 'sfx', cooldownMs: 300 },
    achievement_unlocked: { freq: 523, freq2: 1046, type: 'triangle', duration: 0.38, gain: 0.24, bus: 'sfx', cooldownMs: 350 },
    vehicle_purchased: { freq: 440, freq2: 659, type: 'triangle', duration: 0.26, gain: 0.22, bus: 'sfx', cooldownMs: 250 },
    vehicle_refueled: { freq: 392, freq2: 587, type: 'sine', duration: 0.2, gain: 0.18, bus: 'vehicle', cooldownMs: 250 },
  },
};
