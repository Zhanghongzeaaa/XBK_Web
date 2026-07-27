// ============================================================
// Game Types - 猛鬼塔防 类型定义
// ============================================================

export type TileType = 'floor' | 'wall' | 'door' | 'bed' | 'buildable' | 'outside';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'between_waves' | 'victory' | 'defeat';

export type GhostTypeId = 'normal' | 'fast' | 'strong' | 'invisible' | 'split' | 'summoner' | 'boss';
export type TowerTypeId = 'basic' | 'slow' | 'laser' | 'electric' | 'splash';
export type CharacterId = 'student' | 'doctor' | 'worker' | 'athlete' | 'engineer';
export type ItemId = 'gold_pack' | 'random_tower' | 'shield' | 'repair' | 'speed_boost';

export interface Position {
  x: number;
  y: number;
}

export interface MapTile {
  type: TileType;
  buildable?: boolean;
}

export interface GameMap {
  id: string;
  name: string;
  description: string;
  grid: MapTile[][];
  doorPos: Position;
  bedPos: Position;
  spawnPoints: Position[];
  width: number;
  height: number;
}

export interface Character {
  id: CharacterId;
  name: string;
  description: string;
  initialGold: number;
  goldMultiplier: number;
  towerDamageBonus: number;
  doorBonusHp: number;
  repairSpeed: number;
  color: string;
}

export interface GhostConfig {
  id: GhostTypeId;
  name: string;
  hp: number;
  damage: number;
  speed: number;
  reward: number;
  color: string;
  size: number;
  isBoss?: boolean;
  ability?: string;
  splitCount?: number;
  summonCount?: number;
  invisibleInterval?: number;
}

export interface Ghost {
  id: number;
  typeId: GhostTypeId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  reward: number;
  color: string;
  size: number;
  isAttackingDoor: boolean;
  attackCooldown: number;
  isAlive: boolean;
  slowTimer: number;
  slowFactor: number;
  invisible: boolean;
  invisibleTimer: number;
  isBoss: boolean;
  ability?: string;
  splitCount?: number;
  summonCount?: number;
  summonCooldown?: number;
  flashTimer: number;
  angle: number;
}

export interface TowerConfig {
  id: TowerTypeId;
  name: string;
  description: string;
  cost: number;
  damage: number;
  range: number;
  fireRate: number;
  color: string;
  special?: string;
  upgradeCost: number[];
}

export interface Tower {
  id: number;
  typeId: TowerTypeId;
  gridX: number;
  gridY: number;
  x: number;
  y: number;
  level: number;
  damage: number;
  range: number;
  fireRate: number;
  cooldown: number;
  color: string;
  targetId: number | null;
  angle: number;
  special?: string;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  targetId: number;
  damage: number;
  speed: number;
  color: string;
  type: TowerTypeId;
  alive: boolean;
  progress: number;
}

export interface Door {
  hp: number;
  maxHp: number;
  level: number;
  x: number;
  y: number;
}

export interface Bed {
  level: number;
  goldRate: number;
  x: number;
  y: number;
  goldTimer: number;
}

export interface GameItem {
  id: ItemId;
  name: string;
  description: string;
  cost: number;
  icon: string;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface WaveConfig {
  waveNumber: number;
  ghosts: { typeId: GhostTypeId; count: number }[];
  spawnInterval: number;
  isBossWave: boolean;
}

export interface GameState {
  phase: GamePhase;
  wave: number;
  gold: number;
  score: number;
  totalWaves: number;
  selectedMap: string;
  selectedCharacter: CharacterId;
  door: Door;
  bed: Bed;
  ghosts: Ghost[];
  towers: Tower[];
  projectiles: Projectile[];
  floatingTexts: FloatingText[];
  particles: Particle[];
  selectedTowerType: TowerTypeId | null;
  hoveredTile: Position | null;
  waveTimer: number;
  spawnTimer: number;
  spawnQueue: { typeId: GhostTypeId; delay: number }[];
  shieldActive: boolean;
  shieldTimer: number;
  speedBoostActive: boolean;
  speedBoostTimer: number;
  goldBoostActive: boolean;
  goldBoostTimer: number;
  nextEntityId: number;
}
