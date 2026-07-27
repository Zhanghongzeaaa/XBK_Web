import type { GameMap, MapTile, GhostConfig, TowerConfig, Character, GameItem, WaveConfig, GhostTypeId, TowerTypeId, CharacterId, ItemId } from './types';

// ============================================================
// Map Helper
// ============================================================
const T: Record<string, MapTile> = {
  W: { type: 'wall' },
  F: { type: 'floor' },
  D: { type: 'door' },
  B: { type: 'bed' },
  X: { type: 'floor', buildable: true },
  O: { type: 'outside' },
};

function parseMap(rows: string[]): { grid: MapTile[][]; doorPos: { x: number; y: number }; bedPos: { x: number; y: number }; width: number; height: number } {
  const height = rows.length;
  const width = rows[0].length;
  const grid: MapTile[][] = [];
  let doorPos = { x: 0, y: 0 };
  let bedPos = { x: 0, y: 0 };
  for (let y = 0; y < height; y++) {
    const row: MapTile[] = [];
    for (let x = 0; x < width; x++) {
      const ch = rows[y][x] || 'F';
      const tile = T[ch] ? { ...T[ch] } : { type: 'floor' as const };
      if (ch === 'D') doorPos = { x, y };
      if (ch === 'B') bedPos = { x, y };
      row.push(tile);
    }
    grid.push(row);
  }
  return { grid, doorPos, bedPos, width, height };
}

function getSpawnPoints(width: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = [];
  for (let x = 1; x < width - 1; x += 2) {
    points.push({ x, y: 0 });
  }
  return points;
}

// ============================================================
// Maps
// ============================================================
export const MAPS: GameMap[] = [
  {
    id: 'school',
    name: '\u5b66\u6821\u5bbf\u820d',
    description: '\u6807\u51c6\u5bbf\u820d\u5e03\u5c40\uff0c\u95e8\u5728\u5de6\u4fa7',
    ...parseMap([
      'OOOOOOOOOOOOOOOO',
      'DWWWWWWWWWWWWWWW',
      'WFFFFFFFFFFFXFFW',
      'WFFFFFFFFFFFFFFW',
      'WFFXFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFW',
      'WFFFFFFFFFXFFFFW',
      'WFFFFFFFFFFFFFFW',
      'WFFFFFFFXFFFFFBW',
      'WWWWWWWWWWWWWWWW',
    ]),
    spawnPoints: [],
  },
  {
    id: 'hospital',
    name: '\u533b\u9662\u75c5\u623f',
    description: '\u5bbd\u655e\u75c5\u623f\uff0c\u591a\u5efa\u9020\u70b9',
    ...parseMap([
      'OOOOOOOOOOOOOOOOOOOO',
      'DWWWWWWWWWWWWWWWWWWW',
      'WFFXFFFFFFFFFFFXFFFW',
      'WFFFFFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFFFFFW',
      'WFFXFFFFFFFFFFFFXFFW',
      'WFFFFFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFFFFFW',
      'WFFXFFFFFFFFFFFFXFFW',
      'WFFFFFFFFFFFFFFBFFFW',
      'WWWWWWWWWWWWWWWWWWWW',
    ]),
    spawnPoints: [],
  },
  {
    id: 'office',
    name: '\u5e9f\u5f03\u529e\u516c\u697c',
    description: 'T\u5f62\u5e03\u5c40\uff0c\u72ed\u957f\u8d70\u5eca',
    ...parseMap([
      'OOOOOOOOOOOOOOOOOO',
      'WWWWWWDWWWWWWWWWWW',
      'WFFXFFFFFFFFFXFFFW',
      'WFFFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFFFW',
      'WFFXFFFFFFFFFFXFFW',
      'WFFFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFFFW',
      'WFFXFFFFFFFFFXFFFW',
      'WFFFFFFFFFFBFFFFFW',
      'WWWWWWWWWWWWWWWWWW',
    ]),
    spawnPoints: [],
  },
  {
    id: 'apartment',
    name: '\u8001\u65e7\u516c\u5bd3',
    description: '\u7d27\u51d1\u5e03\u5c40\uff0c\u7a7a\u95f4\u6709\u9650',
    ...parseMap([
      'OOOOOOOOOOOOOOOO',
      'DWWWWWWWWWWWWWWW',
      'WFFXFFFFFFFFXFFW',
      'WFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFW',
      'WFFFFFFFFFXFFFFW',
      'WFFFFFFBFFFFFFFW',
      'WWWWWWWWWWWWWWWW',
    ]),
    spawnPoints: [],
  },
  {
    id: 'subway',
    name: '\u5730\u94c1\u7ad9',
    description: '\u957f\u6761\u7ad9\u53f0\uff0c\u591a\u4e2a\u51fa\u5165\u53e3',
    ...parseMap([
      'OOOOOOOOOOOOOOOOOOOOOO',
      'DWWWWWWWWWWWWWWWWWWWWW',
      'WFFXFFFFFFFFFFFFXFFFFW',
      'WFFFFFFFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFFFFFFFW',
      'WFFFFFFFFFFFFFFFFFFFFW',
      'WFFXFFFFFFFFFFFXFFFFFW',
      'WFFFFFFFFFFFFBFFFFFFFW',
      'WWWWWWWWWWWWWWWWWWWWWW',
    ]),
    spawnPoints: [],
  },
];

// Fix spawn points for each map
MAPS.forEach(m => { m.spawnPoints = getSpawnPoints(m.width); });

// ============================================================
// Characters
// ============================================================
export const CHARACTERS: Record<CharacterId, Character> = {
  student: {
    id: 'student',
    name: '\u5b66\u751f',
    description: '\u666e\u901a\u5b66\u751f\uff0c\u5c5e\u6027\u5747\u8861',
    initialGold: 100,
    goldMultiplier: 1.0,
    towerDamageBonus: 0,
    doorBonusHp: 0,
    repairSpeed: 1.0,
    color: '#4488ff',
  },
  doctor: {
    id: 'doctor',
    name: '\u533b\u751f',
    description: '\u64c5\u957f\u7ef4\u4fee\uff0c\u95e8\u66f4\u8010\u780e',
    initialGold: 80,
    goldMultiplier: 0.9,
    towerDamageBonus: 0,
    doorBonusHp: 100,
    repairSpeed: 1.5,
    color: '#44ff88',
  },
  worker: {
    id: 'worker',
    name: '\u5de5\u4eba',
    description: '\u5efa\u9020\u8d39\u7528\u4f4e\u5ec9',
    initialGold: 120,
    goldMultiplier: 1.0,
    towerDamageBonus: 0,
    doorBonusHp: 50,
    repairSpeed: 1.2,
    color: '#ff8844',
  },
  athlete: {
    id: 'athlete',
    name: '\u8fd0\u52a8\u5458',
    description: '\u70ae\u5854\u4f24\u5bb3\u52a0\u6210\u9ad8',
    initialGold: 80,
    goldMultiplier: 0.8,
    towerDamageBonus: 0.3,
    doorBonusHp: 0,
    repairSpeed: 1.0,
    color: '#ff4488',
  },
  engineer: {
    id: 'engineer',
    name: '\u5de5\u7a0b\u5e08',
    description: '\u91d1\u5e01\u4ea7\u51fa\u901f\u5ea6\u5feb',
    initialGold: 60,
    goldMultiplier: 1.5,
    towerDamageBonus: 0.1,
    doorBonusHp: 30,
    repairSpeed: 1.0,
    color: '#aa44ff',
  },
};

// ============================================================
// Ghost Configs
// ============================================================
export const GHOST_CONFIGS: Record<GhostTypeId, GhostConfig> = {
  normal: {
    id: 'normal',
    name: '\u666e\u901a\u9b3c',
    hp: 50,
    damage: 5,
    speed: 30,
    reward: 10,
    color: '#00ff88',
    size: 14,
  },
  fast: {
    id: 'fast',
    name: '\u75be\u901f\u9b3c',
    hp: 30,
    damage: 3,
    speed: 70,
    reward: 15,
    color: '#ff00ff',
    size: 11,
  },
  strong: {
    id: 'strong',
    name: '\u5de8\u529b\u9b3c',
    hp: 200,
    damage: 15,
    speed: 18,
    reward: 30,
    color: '#cc0000',
    size: 20,
  },
  invisible: {
    id: 'invisible',
    name: '\u9690\u8eab\u9b3c',
    hp: 40,
    damage: 8,
    speed: 35,
    reward: 20,
    color: '#88ccff',
    size: 13,
    ability: 'invisible',
    invisibleInterval: 3,
  },
  split: {
    id: 'split',
    name: '\u5206\u88c2\u9b3c',
    hp: 80,
    damage: 5,
    speed: 25,
    reward: 15,
    color: '#ffaa00',
    size: 16,
    ability: 'split',
    splitCount: 3,
  },
  summoner: {
    id: 'summoner',
    name: '\u53ec\u5524\u9b3c',
    hp: 120,
    damage: 5,
    speed: 20,
    reward: 25,
    color: '#8800ff',
    size: 18,
    ability: 'summon',
    summonCount: 2,
  },
  boss: {
    id: 'boss',
    name: 'Boss',
    hp: 800,
    damage: 25,
    speed: 15,
    reward: 200,
    color: '#ff0044',
    size: 30,
    isBoss: true,
  },
};

// ============================================================
// Tower Configs
// ============================================================
export const TOWER_CONFIGS: Record<TowerTypeId, TowerConfig> = {
  basic: {
    id: 'basic',
    name: '\u57fa\u7840\u70ae\u5854',
    description: '\u5747\u8861\u7684\u4f24\u5bb3\u548c\u5c04\u7a0b',
    cost: 50,
    damage: 10,
    range: 3,
    fireRate: 1,
    color: '#ff8800',
    upgradeCost: [40, 80, 150],
  },
  slow: {
    id: 'slow',
    name: '\u51cf\u901f\u5854',
    description: '\u51cf\u6162\u9644\u8fd1\u654c\u4eba\u79fb\u52a8\u901f\u5ea6',
    cost: 60,
    damage: 5,
    range: 2.5,
    fireRate: 0.8,
    color: '#00ccff',
    special: 'slow',
    upgradeCost: [50, 100, 180],
  },
  laser: {
    id: 'laser',
    name: '\u6fc0\u5149\u5854',
    description: '\u9ad8\u4f24\u5bb3\uff0c\u5feb\u901f\u653b\u51fb',
    cost: 100,
    damage: 20,
    range: 4,
    fireRate: 2,
    color: '#ff0044',
    upgradeCost: [80, 150, 250],
  },
  electric: {
    id: 'electric',
    name: '\u7535\u51fb\u5854',
    description: '\u653b\u51fb\u53ef\u4ee5\u94fe\u5f0f\u5f39\u8df3\u591a\u4e2a\u654c\u4eba',
    cost: 120,
    damage: 12,
    range: 3,
    fireRate: 0.7,
    color: '#aa00ff',
    special: 'chain',
    upgradeCost: [90, 160, 280],
  },
  splash: {
    id: 'splash',
    name: '\u6e85\u5c04\u5854',
    description: '\u5bf9\u4e00\u4e2a\u533a\u57df\u5185\u6240\u6709\u654c\u4eba\u9020\u6210\u4f24\u5bb3',
    cost: 90,
    damage: 8,
    range: 2.5,
    fireRate: 0.6,
    color: '#ffcc00',
    special: 'splash',
    upgradeCost: [70, 130, 220],
  },
};

// ============================================================
// Items
// ============================================================
export const ITEMS: Record<ItemId, GameItem> = {
  gold_pack: {
    id: 'gold_pack',
    name: '\u91d1\u5e01\u793c\u5305',
    description: '\u83b7\u5f97 100 \u91d1\u5e01',
    cost: 0,
    icon: '\ud83d\udcb0',
  },
  random_tower: {
    id: 'random_tower',
    name: '\u968f\u673a\u70ae\u5854',
    description: '\u514d\u8d39\u83b7\u5f97\u4e00\u4e2a\u968f\u673a\u70ae\u5854',
    cost: 0,
    icon: '\ud83c\udf32',
  },
  shield: {
    id: 'shield',
    name: '\u4e34\u65f6\u62a4\u76fe',
    description: '\u95e8\u5728 15 \u79d2\u5185\u514d\u75ab\u4f24\u5bb3',
    cost: 0,
    icon: '\ud83d\udee1\ufe0f',
  },
  repair: {
    id: 'repair',
    name: '\u7ef4\u4fee\u95e8',
    description: '\u7acb\u5373\u6062\u590d\u95e8 50% \u8010\u4e45',
    cost: 0,
    icon: '\ud83d\udd27',
  },
  speed_boost: {
    id: 'speed_boost',
    name: '\u52a0\u901f\u4ea7\u51fa',
    description: '\u91d1\u5e01\u4ea7\u51fa\u901f\u5ea6\u52a0\u500d 20 \u79d2',
    cost: 0,
    icon: '\u26a1',
  },
};

// ============================================================
// Wave Generation
// ============================================================
export function generateWave(waveNumber: number): WaveConfig {
  const isBossWave = waveNumber % 5 === 0;
  const difficulty = 1 + (waveNumber - 1) * 0.25;
  const ghosts: { typeId: GhostTypeId; count: number }[] = [];

  if (isBossWave) {
    ghosts.push({ typeId: 'boss', count: 1 });
    ghosts.push({ typeId: 'normal', count: Math.floor(2 + waveNumber * 0.5) });
  } else {
    // Normal waves - progressively introduce ghost types
    const baseCount = Math.floor(3 + waveNumber * 1.2);

    if (waveNumber <= 2) {
      ghosts.push({ typeId: 'normal', count: baseCount });
    } else if (waveNumber <= 4) {
      ghosts.push({ typeId: 'normal', count: Math.floor(baseCount * 0.7) });
      ghosts.push({ typeId: 'fast', count: Math.floor(baseCount * 0.3) });
    } else if (waveNumber <= 7) {
      ghosts.push({ typeId: 'normal', count: Math.floor(baseCount * 0.4) });
      ghosts.push({ typeId: 'fast', count: Math.floor(baseCount * 0.3) });
      ghosts.push({ typeId: 'strong', count: Math.floor(baseCount * 0.2) });
      ghosts.push({ typeId: 'invisible', count: Math.floor(baseCount * 0.1) });
    } else if (waveNumber <= 12) {
      ghosts.push({ typeId: 'normal', count: Math.floor(baseCount * 0.25) });
      ghosts.push({ typeId: 'fast', count: Math.floor(baseCount * 0.25) });
      ghosts.push({ typeId: 'strong', count: Math.floor(baseCount * 0.2) });
      ghosts.push({ typeId: 'invisible', count: Math.floor(baseCount * 0.15) });
      ghosts.push({ typeId: 'split', count: Math.floor(baseCount * 0.1) });
      ghosts.push({ typeId: 'summoner', count: Math.max(1, Math.floor(baseCount * 0.05)) });
    } else {
      ghosts.push({ typeId: 'normal', count: Math.floor(baseCount * 0.15) });
      ghosts.push({ typeId: 'fast', count: Math.floor(baseCount * 0.2) });
      ghosts.push({ typeId: 'strong', count: Math.floor(baseCount * 0.25) });
      ghosts.push({ typeId: 'invisible', count: Math.floor(baseCount * 0.15) });
      ghosts.push({ typeId: 'split', count: Math.floor(baseCount * 0.15) });
      ghosts.push({ typeId: 'summoner', count: Math.floor(baseCount * 0.1) });
    }
  }

  return {
    waveNumber,
    ghosts,
    spawnInterval: Math.max(0.5, 2 - waveNumber * 0.08),
    isBossWave,
  };
}

// ============================================================
// Game Constants
// ============================================================
export const TILE_SIZE = 48;
export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 624;
export const TOTAL_WAVES = 20;
export const INITIAL_DOOR_HP = 200;
export const INITIAL_BED_GOLD_RATE = 2; // gold per second
export const BETWEEN_WAVE_TIME = 10; // seconds between waves
export const DOOR_UPGRADE_COST = [60, 120, 200, 350];
export const DOOR_UPGRADE_HP = [100, 150, 200, 300];
export const BED_UPGRADE_COST = [80, 150, 250];
export const BED_UPGRADE_RATE = [1, 2, 3]; // additional gold per second per level
export const AD_REWARD_GOLD = 100;
