import type {
  GameState, GamePhase, Ghost, Tower, Projectile, FloatingText, Particle,
  Position, GhostTypeId, TowerTypeId, CharacterId, ItemId,
} from './types';
import {
  MAPS, CHARACTERS, GHOST_CONFIGS, TOWER_CONFIGS, ITEMS,
  TILE_SIZE, TOTAL_WAVES, INITIAL_DOOR_HP, INITIAL_BED_GOLD_RATE,
  BETWEEN_WAVE_TIME, DOOR_UPGRADE_COST, DOOR_UPGRADE_HP,
  BED_UPGRADE_COST, BED_UPGRADE_RATE, generateWave,
} from './gameData';

export type StateCallback = (state: GameState) => void;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private state: GameState;
  private animFrameId = 0;
  private lastTime = 0;
  private onStateChange: StateCallback;
  private waveAnnounceTimer = 0;
  private waveAnnounceText = '';
  private notifyThrottle = 0;

  constructor(canvas: HTMLCanvasElement, onStateChange: StateCallback) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onStateChange = onStateChange;
    this.state = this.createInitialState();
  }

  // ============================================================
  // State Management
  // ============================================================
  private createInitialState(): GameState {
    return {
      phase: 'menu',
      wave: 0,
      gold: 100,
      score: 0,
      totalWaves: TOTAL_WAVES,
      selectedMap: 'school',
      selectedCharacter: 'student',
      door: { hp: INITIAL_DOOR_HP, maxHp: INITIAL_DOOR_HP, level: 0, x: 0, y: 0 },
      bed: { level: 0, goldRate: INITIAL_BED_GOLD_RATE, x: 0, y: 0, goldTimer: 0 },
      ghosts: [],
      towers: [],
      projectiles: [],
      floatingTexts: [],
      particles: [],
      selectedTowerType: null,
      hoveredTile: null,
      waveTimer: 0,
      spawnTimer: 0,
      spawnQueue: [],
      shieldActive: false,
      shieldTimer: 0,
      speedBoostActive: false,
      speedBoostTimer: 0,
      goldBoostActive: false,
      goldBoostTimer: 0,
      nextEntityId: 1,
    };
  }

  getState(): GameState { return this.state; }

  private nextId(): number { return this.state.nextEntityId++; }

  private getMap() { return MAPS.find(m => m.id === this.state.selectedMap) || MAPS[0]; }
  private getChar() { return CHARACTERS[this.state.selectedCharacter]; }

  // ============================================================
  // Game Flow
  // ============================================================
  selectMap(mapId: string): void {
    this.state.selectedMap = mapId;
    this.notify();
  }

  selectCharacter(charId: CharacterId): void {
    this.state.selectedCharacter = charId;
    this.notify();
  }

  startGame(): void {
    const map = this.getMap();
    const char = this.getChar();
    this.state.phase = 'between_waves';
    this.state.wave = 0;
    this.state.gold = char.initialGold;
    this.state.score = 0;
    this.state.ghosts = [];
    this.state.towers = [];
    this.state.projectiles = [];
    this.state.floatingTexts = [];
    this.state.particles = [];
    this.state.spawnQueue = [];
    this.state.door = {
      hp: INITIAL_DOOR_HP + char.doorBonusHp,
      maxHp: INITIAL_DOOR_HP + char.doorBonusHp,
      level: 0,
      x: map.doorPos.x,
      y: map.doorPos.y,
    };
    this.state.bed = {
      level: 0,
      goldRate: INITIAL_BED_GOLD_RATE,
      x: map.bedPos.x,
      y: map.bedPos.y,
      goldTimer: 0,
    };
    this.state.waveTimer = BETWEEN_WAVE_TIME;
    this.state.shieldActive = false;
    this.state.shieldTimer = 0;
    this.state.speedBoostActive = false;
    this.state.speedBoostTimer = 0;
    this.state.goldBoostActive = false;
    this.state.goldBoostTimer = 0;
    this.waveAnnounceTimer = 0;
    this.notify();
  }

  startNextWave(): void {
    this.state.wave++;
    if (this.state.wave > this.state.totalWaves) {
      this.state.phase = 'victory';
      this.notify();
      return;
    }
    this.state.phase = 'playing';
    const waveConfig = generateWave(this.state.wave);
    const queue: { typeId: GhostTypeId; delay: number }[] = [];
    let delay = 0;
    for (const group of waveConfig.ghosts) {
      for (let i = 0; i < group.count; i++) {
        queue.push({ typeId: group.typeId, delay });
        delay += waveConfig.spawnInterval;
      }
    }
    this.state.spawnQueue = queue;
    this.state.spawnTimer = 0;
    this.waveAnnounceText = waveConfig.isBossWave
      ? `BOSS! \u7B2C ${this.state.wave} \u6CE2`
      : `\u7B2C ${this.state.wave} \u6CE2`;
    this.waveAnnounceTimer = 2;
    this.notify();
  }

  togglePause(): void {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
    }
    this.notify();
  }

  returnToMenu(): void {
    this.state = this.createInitialState();
    this.notify();
  }

  // ============================================================
  // Tower & Building
  // ============================================================
  selectTowerType(typeId: TowerTypeId | null): void {
    this.state.selectedTowerType = typeId;
    this.notify();
  }

  setHoveredTile(pos: Position | null): void {
    this.state.hoveredTile = pos;
  }

  canBuildAt(gx: number, gy: number): boolean {
    const map = this.getMap();
    if (gx < 0 || gy < 0 || gx >= map.width || gy >= map.height) return false;
    const tile = map.grid[gy]?.[gx];
    if (!tile || !tile.buildable) return false;
    return !this.state.towers.some(t => t.gridX === gx && t.gridY === gy);
  }

  placeTower(gx: number, gy: number): boolean {
    const typeId = this.state.selectedTowerType;
    if (!typeId) return false;
    const config = TOWER_CONFIGS[typeId];
    if (this.state.gold < config.cost) return false;
    if (!this.canBuildAt(gx, gy)) return false;
    this.state.gold -= config.cost;
    const char = this.getChar();
    const tower: Tower = {
      id: this.nextId(),
      typeId,
      gridX: gx,
      gridY: gy,
      x: gx * TILE_SIZE + TILE_SIZE / 2,
      y: gy * TILE_SIZE + TILE_SIZE / 2,
      level: 1,
      damage: config.damage * (1 + char.towerDamageBonus),
      range: config.range * TILE_SIZE,
      fireRate: config.fireRate,
      cooldown: 0,
      color: config.color,
      targetId: null,
      angle: 0,
      special: config.special,
    };
    this.state.towers.push(tower);
    this.addFloatingText(tower.x, tower.y - 20, `-${config.cost}G`, '#ff4444');
    this.notify();
    return true;
  }

  upgradeTower(gx: number, gy: number): boolean {
    const tower = this.state.towers.find(t => t.gridX === gx && t.gridY === gy);
    if (!tower || tower.level >= 4) return false;
    const config = TOWER_CONFIGS[tower.typeId];
    const cost = config.upgradeCost[tower.level - 1];
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    tower.level++;
    tower.damage *= 1.4;
    tower.range *= 1.1;
    tower.fireRate *= 1.15;
    this.addFloatingText(tower.x, tower.y - 20, `Lv${tower.level}`, '#44ff44');
    this.notify();
    return true;
  }

  upgradeDoor(): boolean {
    const door = this.state.door;
    if (door.level >= DOOR_UPGRADE_COST.length) return false;
    const cost = DOOR_UPGRADE_COST[door.level];
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    const hpBonus = DOOR_UPGRADE_HP[door.level];
    door.level++;
    door.maxHp += hpBonus;
    door.hp += hpBonus;
    this.addFloatingText(door.x * TILE_SIZE + TILE_SIZE / 2, door.y * TILE_SIZE - 10, `Door Lv${door.level}`, '#44aaff');
    this.notify();
    return true;
  }

  upgradeBed(): boolean {
    const bed = this.state.bed;
    if (bed.level >= BED_UPGRADE_COST.length) return false;
    const cost = BED_UPGRADE_COST[bed.level];
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    bed.level++;
    bed.goldRate += BED_UPGRADE_RATE[bed.level - 1];
    this.addFloatingText(bed.x * TILE_SIZE + TILE_SIZE / 2, bed.y * TILE_SIZE - 10, `Bed Lv${bed.level}`, '#ffd700');
    this.notify();
    return true;
  }

  // ============================================================
  // Items (Ad Simulation)
  // ============================================================
  useItem(itemId: ItemId): void {
    const item = ITEMS[itemId];
    if (!item) return;
    switch (itemId) {
      case 'gold_pack':
        this.state.gold += 100;
        this.addFloatingText(this.canvas.width / 2, this.canvas.height / 2, '+100G', '#ffd700');
        break;
      case 'random_tower': {
        const types: TowerTypeId[] = ['basic', 'slow', 'laser', 'electric', 'splash'];
        const randType = types[Math.floor(Math.random() * types.length)];
        const map = this.getMap();
        const spots: Position[] = [];
        for (let y = 0; y < map.height; y++) {
          for (let x = 0; x < map.width; x++) {
            if (this.canBuildAt(x, y)) spots.push({ x, y });
          }
        }
        if (spots.length > 0) {
          const spot = spots[Math.floor(Math.random() * spots.length)];
          const config = TOWER_CONFIGS[randType];
          const char = this.getChar();
          const tower: Tower = {
            id: this.nextId(), typeId: randType,
            gridX: spot.x, gridY: spot.y,
            x: spot.x * TILE_SIZE + TILE_SIZE / 2,
            y: spot.y * TILE_SIZE + TILE_SIZE / 2,
            level: 1, damage: config.damage * (1 + char.towerDamageBonus),
            range: config.range * TILE_SIZE, fireRate: config.fireRate,
            cooldown: 0, color: config.color, targetId: null, angle: 0,
            special: config.special,
          };
          this.state.towers.push(tower);
          this.addFloatingText(tower.x, tower.y - 20, config.name, config.color);
        }
        break;
      }
      case 'shield':
        this.state.shieldActive = true;
        this.state.shieldTimer = 15;
        this.addFloatingText(this.state.door.x * TILE_SIZE + TILE_SIZE / 2, this.state.door.y * TILE_SIZE, 'Shield!', '#00ffff');
        break;
      case 'repair': {
        const d = this.state.door;
        const repairAmt = Math.floor(d.maxHp * 0.5 * this.getChar().repairSpeed);
        d.hp = Math.min(d.maxHp, d.hp + repairAmt);
        this.addFloatingText(d.x * TILE_SIZE + TILE_SIZE / 2, d.y * TILE_SIZE, `+${repairAmt}HP`, '#44ff44');
        break;
      }
      case 'speed_boost':
        this.state.goldBoostActive = true;
        this.state.goldBoostTimer = 20;
        this.addFloatingText(this.canvas.width / 2, this.canvas.height / 2, 'Gold x2!', '#ffd700');
        break;
    }
    this.notify();
  }

  // ============================================================
  // Game Loop
  // ============================================================
  start(): void {
    this.lastTime = performance.now();
    const loop = (time: number) => {
      const dt = Math.min((time - this.lastTime) / 1000, 0.05);
      this.lastTime = time;
      this.update(dt);
      this.render();
      this.animFrameId = requestAnimationFrame(loop);
    };
    this.animFrameId = requestAnimationFrame(loop);
  }

  stop(): void {
    cancelAnimationFrame(this.animFrameId);
  }

  private notify(): void {
    this.onStateChange({ ...this.state });
  }

  private throttledNotify(dt: number): void {
    this.notifyThrottle -= dt;
    if (this.notifyThrottle <= 0) {
      this.notifyThrottle = 0.25; // Update React UI 4 times per second
      this.notify();
    }
  }

  // ============================================================
  // Update
  // ============================================================
  private update(dt: number): void {
    if (this.state.phase === 'menu' || this.state.phase === 'victory' || this.state.phase === 'defeat') return;
    if (this.state.phase === 'paused') return;

    if (this.state.phase === 'between_waves') {
      this.state.waveTimer -= dt;
      this.updateBed(dt);
      this.updateEffects(dt);
      if (this.state.waveTimer <= 0) {
        this.startNextWave();
      }
      this.throttledNotify(dt);
      return;
    }

    // Playing phase
    this.updateSpawning(dt);
    this.updateGhosts(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateBed(dt);
    this.updateEffects(dt);
    this.waveAnnounceTimer = Math.max(0, this.waveAnnounceTimer - dt);

    // Check wave complete
    if (this.state.spawnQueue.length === 0 && this.state.ghosts.filter(g => g.isAlive).length === 0) {
      if (this.state.wave >= this.state.totalWaves) {
        this.state.phase = 'victory';
      } else {
        this.state.phase = 'between_waves';
        this.state.waveTimer = BETWEEN_WAVE_TIME;
      }
      this.notify();
    }

    // Check defeat
    if (this.state.door.hp <= 0) {
      this.state.door.hp = 0;
      this.state.phase = 'defeat';
      this.notify();
    }

    // Throttled UI update for gold/HP display
    this.throttledNotify(dt);
  }

  private updateSpawning(dt: number): void {
    if (this.state.spawnQueue.length === 0) return;
    this.state.spawnTimer += dt;
    const toSpawn: GhostTypeId[] = [];
    const remaining: typeof this.state.spawnQueue = [];
    for (const item of this.state.spawnQueue) {
      if (this.state.spawnTimer >= item.delay) {
        toSpawn.push(item.typeId);
      } else {
        remaining.push(item);
      }
    }
    this.state.spawnQueue = remaining;
    for (const typeId of toSpawn) {
      this.spawnGhost(typeId);
    }
  }

  private spawnGhost(typeId: GhostTypeId, x?: number, y?: number): void {
    const config = GHOST_CONFIGS[typeId];
    const map = this.getMap();
    const waveScale = 1 + (this.state.wave - 1) * 0.15;
    const spawnX = x !== undefined ? x : (Math.random() * (map.width - 2) + 1) * TILE_SIZE;
    const spawnY = y !== undefined ? y : TILE_SIZE * 0.5;
    const ghost: Ghost = {
      id: this.nextId(),
      typeId,
      x: spawnX,
      y: spawnY,
      hp: config.hp * waveScale,
      maxHp: config.hp * waveScale,
      damage: config.damage * waveScale,
      speed: config.speed,
      reward: Math.floor(config.reward * waveScale),
      color: config.color,
      size: config.size,
      isAttackingDoor: false,
      attackCooldown: 0,
      isAlive: true,
      slowTimer: 0,
      slowFactor: 1,
      invisible: false,
      invisibleTimer: config.invisibleInterval || 0,
      isBoss: config.isBoss || false,
      ability: config.ability,
      splitCount: config.splitCount,
      summonCount: config.summonCount,
      summonCooldown: 5,
      flashTimer: 0,
      angle: Math.PI / 2,
    };
    this.state.ghosts.push(ghost);
  }

  private updateGhosts(dt: number): void {
    const door = this.state.door;
    const doorPx = door.x * TILE_SIZE + TILE_SIZE / 2;
    const doorPy = door.y * TILE_SIZE + TILE_SIZE / 2;

    for (const ghost of this.state.ghosts) {
      if (!ghost.isAlive) continue;

      // Invisibility toggle
      if (ghost.ability === 'invisible') {
        ghost.invisibleTimer -= dt;
        if (ghost.invisibleTimer <= 0) {
          ghost.invisible = !ghost.invisible;
          ghost.invisibleTimer = ghost.invisible ? 2 : 3;
        }
      }

      // Summon ability
      if (ghost.ability === 'summon' && ghost.summonCooldown !== undefined) {
        ghost.summonCooldown -= dt;
        if (ghost.summonCooldown <= 0) {
          ghost.summonCooldown = 8;
          const count = ghost.summonCount || 2;
          for (let i = 0; i < count; i++) {
            this.spawnGhost('normal', ghost.x + (Math.random() - 0.5) * 40, ghost.y + (Math.random() - 0.5) * 40);
          }
          this.addFloatingText(ghost.x, ghost.y - 20, 'Summon!', '#8800ff');
        }
      }

      // Slow effect decay
      if (ghost.slowTimer > 0) {
        ghost.slowTimer -= dt;
        if (ghost.slowTimer <= 0) ghost.slowFactor = 1;
      }

      // Flash decay
      if (ghost.flashTimer > 0) ghost.flashTimer -= dt;

      const distToDoor = Math.hypot(ghost.x - doorPx, ghost.y - doorPy);
      const attackRange = TILE_SIZE * 0.8;

      if (distToDoor <= attackRange) {
        // Attack door
        ghost.isAttackingDoor = true;
        ghost.attackCooldown -= dt;
        if (ghost.attackCooldown <= 0) {
          ghost.attackCooldown = 1;
          if (!this.state.shieldActive) {
            door.hp -= ghost.damage;
            this.addFloatingText(doorPx, doorPy - 15, `-${Math.floor(ghost.damage)}`, '#ff4444');
            this.addParticles(doorPx, doorPy, '#ff4444', 3);
          } else {
            this.addFloatingText(doorPx, doorPy - 15, 'Blocked!', '#00ffff');
          }
        }
      } else {
        // Move toward door
        ghost.isAttackingDoor = false;
        const speed = ghost.speed * ghost.slowFactor;
        const dx = doorPx - ghost.x;
        const dy = doorPy - ghost.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0) {
          ghost.x += (dx / dist) * speed * dt;
          ghost.y += (dy / dist) * speed * dt;
          ghost.angle = Math.atan2(dy, dx);
        }
      }
    }
  }

  private updateTowers(dt: number): void {
    for (const tower of this.state.towers) {
      tower.cooldown -= dt;
      if (tower.cooldown > 0) continue;

      // Find target
      let bestGhost: Ghost | null = null;
      let bestDist = Infinity;
      for (const ghost of this.state.ghosts) {
        if (!ghost.isAlive || ghost.invisible) continue;
        const dist = Math.hypot(ghost.x - tower.x, ghost.y - tower.y);
        if (dist <= tower.range && dist < bestDist) {
          bestDist = dist;
          bestGhost = ghost;
        }
      }

      if (bestGhost) {
        tower.targetId = bestGhost.id;
        tower.angle = Math.atan2(bestGhost.y - tower.y, bestGhost.x - tower.x);
        this.fireProjectile(tower, bestGhost);
        tower.cooldown = 1 / tower.fireRate;
      } else {
        tower.targetId = null;
      }
    }
  }

  private fireProjectile(tower: Tower, target: Ghost): void {
    const proj: Projectile = {
      id: this.nextId(),
      x: tower.x,
      y: tower.y,
      targetX: target.x,
      targetY: target.y,
      targetId: target.id,
      damage: tower.damage,
      speed: 400,
      color: tower.color,
      type: tower.typeId,
      alive: true,
      progress: 0,
    };
    this.state.projectiles.push(proj);
  }

  private updateProjectiles(dt: number): void {
    for (const proj of this.state.projectiles) {
      if (!proj.alive) continue;

      const target = this.state.ghosts.find(g => g.id === proj.targetId && g.isAlive);
      if (target) {
        proj.targetX = target.x;
        proj.targetY = target.y;
      }

      const dx = proj.targetX - proj.x;
      const dy = proj.targetY - proj.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 8) {
        // Hit
        proj.alive = false;
        this.applyProjectileHit(proj, target);
      } else {
        const move = proj.speed * dt;
        proj.x += (dx / dist) * move;
        proj.y += (dy / dist) * move;
        proj.progress += move / dist;
      }

      if (proj.progress > 3) proj.alive = false;
    }

    // Cleanup dead projectiles
    this.state.projectiles = this.state.projectiles.filter(p => p.alive);
  }

  private applyProjectileHit(proj: Projectile, target: Ghost | undefined): void {
    const special = TOWER_CONFIGS[proj.type]?.special;

    if (special === 'splash') {
      // Damage all ghosts in radius
      const radius = TILE_SIZE * 1.5;
      for (const g of this.state.ghosts) {
        if (!g.isAlive) continue;
        const dist = Math.hypot(g.x - proj.targetX, g.y - proj.targetY);
        if (dist <= radius) {
          this.damageGhost(g, proj.damage * (1 - dist / radius * 0.5));
        }
      }
      this.addParticles(proj.targetX, proj.targetY, proj.color, 8);
    } else if (special === 'chain') {
      // Chain to nearby ghosts
      if (target && target.isAlive) {
        this.damageGhost(target, proj.damage);
        let lastX = target.x, lastY = target.y;
        let chainCount = 2;
        const hit = new Set([target.id]);
        for (let i = 0; i < chainCount; i++) {
          let nearest: Ghost | null = null;
          let nearDist = TILE_SIZE * 3;
          for (const g of this.state.ghosts) {
            if (!g.isAlive || hit.has(g.id)) continue;
            const d = Math.hypot(g.x - lastX, g.y - lastY);
            if (d < nearDist) { nearDist = d; nearest = g; }
          }
          if (nearest) {
            hit.add(nearest.id);
            this.damageGhost(nearest, proj.damage * 0.6);
            this.addParticles(nearest.x, nearest.y, proj.color, 3);
            lastX = nearest.x;
            lastY = nearest.y;
          }
        }
      }
    } else {
      if (target && target.isAlive) {
        this.damageGhost(target, proj.damage);
        if (special === 'slow') {
          target.slowFactor = 0.4;
          target.slowTimer = 2;
        }
      }
      this.addParticles(proj.targetX, proj.targetY, proj.color, 4);
    }
  }

  private damageGhost(ghost: Ghost, damage: number): void {
    ghost.hp -= damage;
    ghost.flashTimer = 0.15;
    if (ghost.hp <= 0 && ghost.isAlive) {
      ghost.isAlive = false;
      this.state.gold += ghost.reward;
      this.state.score += ghost.reward;
      this.addFloatingText(ghost.x, ghost.y - 15, `+${ghost.reward}G`, '#ffd700');
      this.addParticles(ghost.x, ghost.y, ghost.color, 10);

      // Split ability
      if (ghost.ability === 'split' && ghost.splitCount && ghost.splitCount > 0 && ghost.typeId === 'split') {
        for (let i = 0; i < ghost.splitCount; i++) {
          const angle = (Math.PI * 2 * i) / ghost.splitCount;
          this.spawnGhost('normal', ghost.x + Math.cos(angle) * 30, ghost.y + Math.sin(angle) * 30);
        }
      }
    }
  }

  private updateBed(dt: number): void {
    const bed = this.state.bed;
    const rate = bed.goldRate * (this.state.goldBoostActive ? 2 : 1) * this.getChar().goldMultiplier;
    bed.goldTimer += dt;
    if (bed.goldTimer >= 1) {
      bed.goldTimer -= 1;
      const goldEarned = Math.floor(rate);
      if (goldEarned > 0) {
        this.state.gold += goldEarned;
        this.addFloatingText(
          bed.x * TILE_SIZE + TILE_SIZE / 2,
          bed.y * TILE_SIZE,
          `+${goldEarned}G`,
          '#ffd700'
        );
      }
    }
  }

  private updateEffects(dt: number): void {
    // Floating texts
    for (const ft of this.state.floatingTexts) {
      ft.life -= dt;
      ft.y -= 30 * dt;
    }
    this.state.floatingTexts = this.state.floatingTexts.filter(ft => ft.life > 0);

    // Particles
    for (const p of this.state.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 100 * dt;
    }
    this.state.particles = this.state.particles.filter(p => p.life > 0);

    // Shield timer
    if (this.state.shieldActive) {
      this.state.shieldTimer -= dt;
      if (this.state.shieldTimer <= 0) {
        this.state.shieldActive = false;
      }
    }

    // Gold boost timer
    if (this.state.goldBoostActive) {
      this.state.goldBoostTimer -= dt;
      if (this.state.goldBoostTimer <= 0) {
        this.state.goldBoostActive = false;
      }
    }

    // Clean dead ghosts
    this.state.ghosts = this.state.ghosts.filter(g => g.isAlive);
  }

  // ============================================================
  // Effects Helpers
  // ============================================================
  private addFloatingText(x: number, y: number, text: string, color: string): void {
    this.state.floatingTexts.push({
      id: this.nextId(), x, y, text, color, life: 1.2, maxLife: 1.2,
    });
  }

  private addParticles(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 80;
      this.state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0.5 + Math.random() * 0.5,
        maxLife: 1,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  // ============================================================
  // Render
  // ============================================================
  private render(): void {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);

    if (this.state.phase === 'menu') {
      this.renderMenuBg();
      return;
    }

    this.renderMap();
    this.renderDoor();
    this.renderBed();
    this.renderTowers();
    this.renderGhosts();
    this.renderProjectiles();
    this.renderParticles();
    this.renderFloatingTexts();
    this.renderHoverPreview();
    this.renderWaveAnnounce();
    this.renderShieldEffect();
  }

  private renderMenuBg(): void {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0a0a1a');
    grad.addColorStop(1, '#1a0a2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Decorative ghosts
    const time = performance.now() / 1000;
    for (let i = 0; i < 8; i++) {
      const x = (W / 8) * i + Math.sin(time + i) * 20 + W / 16;
      const y = H / 2 + Math.cos(time * 0.7 + i * 1.3) * 60;
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = ['#00ff88', '#ff00ff', '#cc0000', '#88ccff', '#ffaa00', '#8800ff', '#ff0044', '#00ff88'][i];
      ctx.beginPath();
      ctx.arc(x, y, 20 + Math.sin(time + i) * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  private renderMap(): void {
    const ctx = this.ctx;
    const map = this.getMap();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const tile = map.grid[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;
        switch (tile.type) {
          case 'wall':
            ctx.fillStyle = '#3d2b5c';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            ctx.fillStyle = '#2d1b4e';
            ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            break;
          case 'floor':
            ctx.fillStyle = tile.buildable ? '#4a3d6e' : '#3d3558';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            if (tile.buildable) {
              ctx.strokeStyle = '#6b5b95';
              ctx.lineWidth = 1;
              ctx.setLineDash([4, 4]);
              ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);
              ctx.setLineDash([]);
            }
            // Grid lines
            ctx.strokeStyle = 'rgba(255,255,255,0.03)';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
            break;
          case 'outside':
            ctx.fillStyle = '#0d0520';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            // Fog effect
            const fogAlpha = 0.05 + Math.sin(performance.now() / 2000 + x + y) * 0.03;
            ctx.fillStyle = `rgba(100, 50, 150, ${fogAlpha})`;
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            break;
          case 'door':
            ctx.fillStyle = '#3d3558';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            break;
          case 'bed':
            ctx.fillStyle = '#3d3558';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            break;
        }
      }
    }
  }

  private renderDoor(): void {
    const ctx = this.ctx;
    const door = this.state.door;
    const px = door.x * TILE_SIZE;
    const py = door.y * TILE_SIZE;
    const hpRatio = door.hp / door.maxHp;

    // Door body
    ctx.fillStyle = hpRatio > 0.5 ? '#8B4513' : hpRatio > 0.25 ? '#aa5500' : '#cc2200';
    ctx.fillRect(px + 4, py + 2, TILE_SIZE - 8, TILE_SIZE - 4);

    // Door details
    ctx.fillStyle = '#654321';
    ctx.fillRect(px + 8, py + 6, TILE_SIZE - 16, TILE_SIZE - 12);

    // Door knob
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(px + TILE_SIZE - 14, py + TILE_SIZE / 2, 3, 0, Math.PI * 2);
    ctx.fill();

    // HP bar
    const barW = TILE_SIZE - 8;
    const barH = 5;
    const barX = px + 4;
    const barY = py - 8;
    ctx.fillStyle = '#333';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = hpRatio > 0.5 ? '#44ff44' : hpRatio > 0.25 ? '#ffaa00' : '#ff4444';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);

    // Level indicator
    if (door.level > 0) {
      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Lv${door.level}`, px + TILE_SIZE / 2, py - 11);
    }
  }

  private renderBed(): void {
    const ctx = this.ctx;
    const bed = this.state.bed;
    const px = bed.x * TILE_SIZE;
    const py = bed.y * TILE_SIZE;

    // Bed frame
    ctx.fillStyle = '#8B6914';
    ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    // Mattress
    ctx.fillStyle = '#4488cc';
    ctx.fillRect(px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
    // Pillow
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + 8, py + 8, 12, 10);
    // Gold icon
    ctx.fillStyle = '#ffd700';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('G', px + TILE_SIZE / 2, py + TILE_SIZE - 8);

    // Level
    if (bed.level > 0) {
      ctx.fillStyle = '#ffd700';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`Lv${bed.level}`, px + TILE_SIZE / 2, py - 3);
    }
  }

  private renderTowers(): void {
    const ctx = this.ctx;
    for (const tower of this.state.towers) {
      const { x, y, color, angle, level, range } = tower;

      // Range circle (subtle)
      if (this.state.hoveredTile &&
        this.state.hoveredTile.x === tower.gridX &&
        this.state.hoveredTile.y === tower.gridY) {
        ctx.strokeStyle = `${color}33`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, range, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Base
      ctx.fillStyle = '#555';
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();

      // Tower body
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();

      // Barrel/direction
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * 18, y + Math.sin(angle) * 18);
      ctx.stroke();

      // Level dots
      for (let i = 0; i < level; i++) {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x - 8 + i * 6, y + 18, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderGhosts(): void {
    const ctx = this.ctx;
    for (const ghost of this.state.ghosts) {
      if (!ghost.isAlive) continue;

      ctx.save();
      ctx.translate(ghost.x, ghost.y);

      // Invisibility effect
      if (ghost.invisible) {
        ctx.globalAlpha = 0.2;
      }

      // Flash on hit
      const bodyColor = ghost.flashTimer > 0 ? '#ffffff' : ghost.color;

      // Ghost body (blob shape)
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(0, -ghost.size * 0.2, ghost.size * 0.7, Math.PI, 0);
      ctx.lineTo(ghost.size * 0.7, ghost.size * 0.4);
      // Wavy bottom
      const segments = 4;
      const segW = (ghost.size * 1.4) / segments;
      for (let i = 0; i < segments; i++) {
        const sx = ghost.size * 0.7 - i * segW;
        const sy = ghost.size * 0.4 + (i % 2 === 0 ? 4 : -2);
        ctx.lineTo(sx - segW / 2, sy);
        ctx.lineTo(sx - segW, ghost.size * 0.4);
      }
      ctx.closePath();
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-ghost.size * 0.2, -ghost.size * 0.25, ghost.size * 0.18, 0, Math.PI * 2);
      ctx.arc(ghost.size * 0.2, -ghost.size * 0.25, ghost.size * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(-ghost.size * 0.15, -ghost.size * 0.22, ghost.size * 0.09, 0, Math.PI * 2);
      ctx.arc(ghost.size * 0.25, -ghost.size * 0.22, ghost.size * 0.09, 0, Math.PI * 2);
      ctx.fill();

      // Boss crown
      if (ghost.isBoss) {
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.moveTo(-ghost.size * 0.4, -ghost.size * 0.7);
        ctx.lineTo(-ghost.size * 0.3, -ghost.size * 1.0);
        ctx.lineTo(-ghost.size * 0.1, -ghost.size * 0.8);
        ctx.lineTo(0, -ghost.size * 1.1);
        ctx.lineTo(ghost.size * 0.1, -ghost.size * 0.8);
        ctx.lineTo(ghost.size * 0.3, -ghost.size * 1.0);
        ctx.lineTo(ghost.size * 0.4, -ghost.size * 0.7);
        ctx.closePath();
        ctx.fill();
      }

      // Slow indicator
      if (ghost.slowTimer > 0) {
        ctx.strokeStyle = '#00ccff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ghost.size + 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();

      // HP bar
      if (ghost.hp < ghost.maxHp) {
        const barW = ghost.size * 1.4;
        const barH = 3;
        const barX = ghost.x - barW / 2;
        const barY = ghost.y - ghost.size - 8;
        const hpRatio = ghost.hp / ghost.maxHp;
        ctx.fillStyle = '#333';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = hpRatio > 0.5 ? '#44ff44' : hpRatio > 0.25 ? '#ffaa00' : '#ff4444';
        ctx.fillRect(barX, barY, barW * hpRatio, barH);
      }
    }
  }

  private renderProjectiles(): void {
    const ctx = this.ctx;
    for (const proj of this.state.projectiles) {
      if (!proj.alive) continue;
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      if (proj.type === 'laser') {
        // Laser beam
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(proj.x, proj.y);
        const dx = proj.targetX - proj.x;
        const dy = proj.targetY - proj.y;
        const d = Math.hypot(dx, dy);
        ctx.lineTo(proj.x + (dx / d) * 15, proj.y + (dy / d) * 15);
        ctx.stroke();
      } else if (proj.type === 'electric') {
        // Lightning bolt
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(proj.x, proj.y);
        const mid = { x: (proj.x + proj.targetX) / 2 + (Math.random() - 0.5) * 20, y: (proj.y + proj.targetY) / 2 + (Math.random() - 0.5) * 20 };
        ctx.lineTo(mid.x, mid.y);
        ctx.lineTo(proj.targetX, proj.targetY);
        ctx.stroke();
      } else {
        ctx.arc(proj.x, proj.y, proj.type === 'splash' ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderParticles(): void {
    const ctx = this.ctx;
    for (const p of this.state.particles) {
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  private renderFloatingTexts(): void {
    const ctx = this.ctx;
    for (const ft of this.state.floatingTexts) {
      ctx.globalAlpha = ft.life / ft.maxLife;
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  private renderHoverPreview(): void {
    const hover = this.state.hoveredTile;
    const towerType = this.state.selectedTowerType;
    if (!hover || !towerType) return;

    const ctx = this.ctx;
    const px = hover.x * TILE_SIZE;
    const py = hover.y * TILE_SIZE;
    const canBuild = this.canBuildAt(hover.x, hover.y);
    const config = TOWER_CONFIGS[towerType];
    const canAfford = this.state.gold >= config.cost;

    ctx.globalAlpha = 0.5;
    ctx.fillStyle = canBuild && canAfford ? '#44ff4444' : '#ff444444';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

    if (canBuild && canAfford) {
      // Show range preview
      ctx.strokeStyle = `${config.color}44`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2, config.range * TILE_SIZE, 0, Math.PI * 2);
      ctx.stroke();

      // Tower preview
      ctx.fillStyle = config.color;
      ctx.beginPath();
      ctx.arc(px + TILE_SIZE / 2, py + TILE_SIZE / 2, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private renderWaveAnnounce(): void {
    if (this.waveAnnounceTimer <= 0) return;
    const ctx = this.ctx;
    const alpha = Math.min(1, this.waveAnnounceTimer);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.waveAnnounceText, this.canvas.width / 2, this.canvas.height / 2);
    ctx.globalAlpha = 1;
  }

  private renderShieldEffect(): void {
    if (!this.state.shieldActive) return;
    const ctx = this.ctx;
    const door = this.state.door;
    const px = door.x * TILE_SIZE + TILE_SIZE / 2;
    const py = door.y * TILE_SIZE + TILE_SIZE / 2;
    const pulse = Math.sin(performance.now() / 200) * 0.2 + 0.3;
    ctx.strokeStyle = `rgba(0, 255, 255, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, TILE_SIZE * 1.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ============================================================
  // Input Handling
  // ============================================================
  handleClick(canvasX: number, canvasY: number): void {
    if (this.state.phase !== 'playing' && this.state.phase !== 'between_waves') return;

    const gx = Math.floor(canvasX / TILE_SIZE);
    const gy = Math.floor(canvasY / TILE_SIZE);

    if (this.state.selectedTowerType) {
      this.placeTower(gx, gy);
    } else {
      // Check if clicking on existing tower to upgrade
      const tower = this.state.towers.find(t => t.gridX === gx && t.gridY === gy);
      if (tower) {
        this.upgradeTower(gx, gy);
      }
    }
  }

  handleMouseMove(canvasX: number, canvasY: number): void {
    const gx = Math.floor(canvasX / TILE_SIZE);
    const gy = Math.floor(canvasY / TILE_SIZE);
    this.setHoveredTile({ x: gx, y: gy });
  }

  handleMouseLeave(): void {
    this.setHoveredTile(null);
  }
}
