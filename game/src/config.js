// Emberfall — tuning constants. One place for every number the game balances on.
export const TILE = 64;
export const WORLD_W = 2560;
export const WORLD_H = 1920;
export const VIEW_W = 1280;
export const VIEW_H = 800;

// A full day is 160 seconds: 60 day, 20 dusk, 50 night, 30 dawn.
export const DAY_LENGTH = 160;
export const DAY_END = 60;
export const DUSK_END = 80;
export const NIGHT_END = 130;

export const PLAYER_SPEED = 215;
export const PLAYER_RADIUS = 14;
export const REACH = 120; // how far a click can chop, gather or swing
export const SWING_ARC = 90; // axe range around the player for Space

export const COSTS = {
  campfire: { wood: 5, stone: 3 },
  wall: { wood: 4 },
  torch: { wood: 2, fibre: 1 },
};
export const CAMPFIRE_LIGHT = 230;
export const TORCH_LIGHT = 150;
export const LANTERN_LIGHT = 90;
export const WOLF_SAFE_RADIUS = 170; // wolves will not step inside a campfire's glow

export const WOLF_DAMAGE = 12;
export const WOLF_SPEED = 132;
export const WOLF_HP = 3; // axe swings to kill one
export const AXE_DAMAGE = 1;

export const HUNGER_DRAIN_PER_SEC = 0.45;
export const STARVE_DAMAGE_PER_SEC = 2;
export const CAMPFIRE_HEAL_PER_SEC = 1.2;

export const BERRY_HUNGER = 18;
export const BERRY_HEAL = 4;
export const COOKED_BERRY_HUNGER = 32;
export const COOKED_BERRY_HEAL = 10;

export const NIGHT_WOLF_COUNT = 4; // wolves that hunt each night
export const WOLF_SPAWN_INTERVAL = 14; // seconds between night spawns after the first
