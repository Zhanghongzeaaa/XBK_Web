'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { GameEngine } from '@/game/engine';
import type { GameState, TowerTypeId, CharacterId, ItemId } from '@/game/types';
import { MAPS, CHARACTERS, TOWER_CONFIGS, ITEMS, DOOR_UPGRADE_COST, BED_UPGRADE_COST, TOTAL_WAVES } from '@/game/gameData';

const CANVAS_W = 960;
const CANVAS_H = 624;

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [gs, setGs] = useState<GameState | null>(null);
  const [showShop, setShowShop] = useState(false);
  const [showItems, setShowItems] = useState(false);
  const [adCooldown, setAdCooldown] = useState(0);

  const onStateChange = useCallback((state: GameState) => {
    setGs({ ...state });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const engine = new GameEngine(canvas, onStateChange);
    engineRef.current = engine;
    engine.start();
    return () => engine.stop();
  }, [onStateChange]);

  // Ad cooldown timer
  useEffect(() => {
    if (adCooldown <= 0) return;
    const timer = setInterval(() => setAdCooldown(c => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [adCooldown]);

  const getCanvasPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getCanvasPos(e);
    engineRef.current?.handleClick(pos.x, pos.y);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pos = getCanvasPos(e);
    engineRef.current?.handleMouseMove(pos.x, pos.y);
  };

  const selectTower = (typeId: TowerTypeId) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.selectTowerType(engine.getState().selectedTowerType === typeId ? null : typeId);
  };

  const simulateAd = (itemId: ItemId) => {
    if (adCooldown > 0) return;
    setAdCooldown(15);
    engineRef.current?.useItem(itemId);
  };

  if (!gs) return null;

  const towerTypes: TowerTypeId[] = ['basic', 'slow', 'laser', 'electric', 'splash'];
  const itemIds: ItemId[] = ['gold_pack', 'random_tower', 'shield', 'repair', 'speed_boost'];

  return (
    <div className="relative w-full h-screen bg-[#0a0a1a] flex items-center justify-center overflow-hidden select-none">
      {/* Canvas */}
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-full"
        style={{ imageRendering: 'pixelated', aspectRatio: `${CANVAS_W}/${CANVAS_H}` }}
        onClick={handleClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => engineRef.current?.handleMouseLeave()}
      />

      {/* ===== MENU SCREEN ===== */}
      {gs.phase === 'menu' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
          <div className="text-center mb-8">
            <h1 className="text-5xl font-bold text-white mb-2" style={{ textShadow: '0 0 20px #8800ff, 0 0 40px #4400aa' }}>
              猛鬼塔防
            </h1>
            <p className="text-gray-400 text-lg">Ghost Tower Defense</p>
          </div>

          {/* Map Selection */}
          <div className="mb-6">
            <h3 className="text-white text-center mb-3 text-sm font-bold tracking-wider">选择地图</h3>
            <div className="flex gap-3 flex-wrap justify-center">
              {MAPS.map(m => (
                <button
                  key={m.id}
                  onClick={() => engineRef.current?.selectMap(m.id)}
                  className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                    gs.selectedMap === m.id
                      ? 'bg-purple-600 text-white ring-2 ring-purple-400'
                      : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>

          {/* Character Selection */}
          <div className="mb-8">
            <h3 className="text-white text-center mb-3 text-sm font-bold tracking-wider">选择角色</h3>
            <div className="flex gap-3 flex-wrap justify-center">
              {(Object.keys(CHARACTERS) as CharacterId[]).map(cid => {
                const c = CHARACTERS[cid];
                return (
                  <button
                    key={cid}
                    onClick={() => engineRef.current?.selectCharacter(cid)}
                    className={`px-4 py-3 rounded-lg text-sm transition-all min-w-[100px] ${
                      gs.selectedCharacter === cid
                        ? 'ring-2 ring-white scale-105'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.color + '33', borderColor: c.color, color: c.color }}
                  >
                    <div className="font-bold">{c.name}</div>
                    <div className="text-xs text-gray-400 mt-1">{c.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => engineRef.current?.startGame()}
            className="px-12 py-4 bg-gradient-to-r from-purple-600 to-pink-600 text-white text-xl font-bold rounded-xl hover:scale-105 transition-transform shadow-lg shadow-purple-500/30"
          >
            开始游戏
          </button>
        </div>
      )}

      {/* ===== HUD (Playing / Between Waves) ===== */}
      {(gs.phase === 'playing' || gs.phase === 'between_waves' || gs.phase === 'paused') && (
        <>
          {/* Top HUD */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 py-2 bg-black/60 backdrop-blur-sm z-10">
            <div className="flex items-center gap-4">
              <span className="text-yellow-400 font-bold text-lg">
                <span className="text-yellow-600 text-sm">GOLD</span> {gs.gold}
              </span>
              <span className="text-red-400 font-bold">
                <span className="text-red-600 text-sm">HP</span> {Math.ceil(gs.door.hp)}/{gs.door.maxHp}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-white font-bold">
                Wave {gs.wave}/{gs.totalWaves}
              </span>
              <span className="text-gray-400 text-sm">Score: {gs.score}</span>
              {gs.phase === 'between_waves' && (
                <span className="text-cyan-400 font-bold animate-pulse">
                  Next: {Math.ceil(gs.waveTimer)}s
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {gs.shieldActive && <span className="text-cyan-400 text-xs">Shield {Math.ceil(gs.shieldTimer)}s</span>}
              {gs.goldBoostActive && <span className="text-yellow-400 text-xs">Gold x2 {Math.ceil(gs.goldBoostTimer)}s</span>}
              <button
                onClick={() => engineRef.current?.togglePause()}
                className="px-3 py-1 bg-gray-700 text-white rounded text-sm hover:bg-gray-600"
              >
                {gs.phase === 'paused' ? 'Resume' : 'Pause'}
              </button>
            </div>
          </div>

          {/* Bottom Panel - Tower Selection */}
          <div className="absolute bottom-0 left-0 right-0 bg-black/70 backdrop-blur-sm z-10 p-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              {/* Tower buttons */}
              <div className="flex gap-2">
                {towerTypes.map(tid => {
                  const tc = TOWER_CONFIGS[tid];
                  const selected = gs.selectedTowerType === tid;
                  const canAfford = gs.gold >= tc.cost;
                  return (
                    <button
                      key={tid}
                      onClick={() => selectTower(tid)}
                      className={`flex flex-col items-center px-3 py-1.5 rounded-lg text-xs transition-all ${
                        selected ? 'ring-2 ring-white scale-105' : ''
                      } ${canAfford ? 'opacity-100' : 'opacity-40'}`}
                      style={{ backgroundColor: tc.color + '33' }}
                      title={tc.description}
                    >
                      <div className="w-5 h-5 rounded-full mb-0.5" style={{ backgroundColor: tc.color }} />
                      <span className="text-white font-bold">{tc.name}</span>
                      <span className="text-yellow-400">{tc.cost}G</span>
                    </button>
                  );
                })}
              </div>

              {/* Utility buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => { setShowShop(!showShop); setShowItems(false); }}
                  className="px-3 py-1.5 bg-blue-900/60 text-blue-300 rounded-lg text-xs font-bold hover:bg-blue-800/60"
                >
                  升级
                </button>
                <button
                  onClick={() => { setShowItems(!showItems); setShowShop(false); }}
                  className="px-3 py-1.5 bg-green-900/60 text-green-300 rounded-lg text-xs font-bold hover:bg-green-800/60"
                >
                  道具
                </button>
                <button
                  onClick={() => engineRef.current?.selectTowerType(null)}
                  className="px-3 py-1.5 bg-gray-800 text-gray-300 rounded-lg text-xs hover:bg-gray-700"
                >
                  取消
                </button>
              </div>
            </div>
          </div>

          {/* Shop Panel */}
          {showShop && (
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-[#0a0a2a]/95 border border-blue-500/30 rounded-xl p-4 z-20 min-w-[300px]">
              <h3 className="text-white font-bold mb-3 text-center">升级商店</h3>
              <div className="space-y-2">
                {/* Door upgrade */}
                {gs.door.level < DOOR_UPGRADE_COST.length ? (
                  <button
                    onClick={() => engineRef.current?.upgradeDoor()}
                    className={`w-full flex justify-between items-center px-4 py-2 rounded-lg ${
                      gs.gold >= DOOR_UPGRADE_COST[gs.door.level]
                        ? 'bg-amber-900/40 hover:bg-amber-800/50 text-white'
                        : 'bg-gray-800/40 text-gray-500'
                    }`}
                  >
                    <span>门加固 Lv{gs.door.level + 1}</span>
                    <span className="text-yellow-400">{DOOR_UPGRADE_COST[gs.door.level]}G</span>
                  </button>
                ) : (
                  <div className="text-center text-gray-500 text-sm py-2">门已满级</div>
                )}
                {/* Bed upgrade */}
                {gs.bed.level < BED_UPGRADE_COST.length ? (
                  <button
                    onClick={() => engineRef.current?.upgradeBed()}
                    className={`w-full flex justify-between items-center px-4 py-2 rounded-lg ${
                      gs.gold >= BED_UPGRADE_COST[gs.bed.level]
                        ? 'bg-yellow-900/40 hover:bg-yellow-800/50 text-white'
                        : 'bg-gray-800/40 text-gray-500'
                    }`}
                  >
                    <span>床升级 Lv{gs.bed.level + 1}</span>
                    <span className="text-yellow-400">{BED_UPGRADE_COST[gs.bed.level]}G</span>
                  </button>
                ) : (
                  <div className="text-center text-gray-500 text-sm py-2">床已满级</div>
                )}
              </div>
              <button onClick={() => setShowShop(false)} className="mt-3 w-full text-gray-400 text-xs hover:text-white">关闭</button>
            </div>
          )}

          {/* Items Panel */}
          {showItems && (
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-[#0a0a2a]/95 border border-green-500/30 rounded-xl p-4 z-20 min-w-[320px]">
              <h3 className="text-white font-bold mb-3 text-center">道具 (模拟广告)</h3>
              <div className="grid grid-cols-2 gap-2">
                {itemIds.map(iid => {
                  const item = ITEMS[iid];
                  return (
                    <button
                      key={iid}
                      onClick={() => simulateAd(iid)}
                      disabled={adCooldown > 0}
                      className={`flex flex-col items-center px-3 py-2 rounded-lg text-xs ${
                        adCooldown > 0
                          ? 'bg-gray-800 text-gray-500'
                          : 'bg-green-900/40 hover:bg-green-800/50 text-white'
                      }`}
                    >
                      <span className="text-lg">{item.icon}</span>
                      <span className="font-bold">{item.name}</span>
                      <span className="text-gray-400">{item.description}</span>
                    </button>
                  );
                })}
              </div>
              {adCooldown > 0 && (
                <div className="text-center text-yellow-400 text-xs mt-2">冷却中: {adCooldown}s</div>
              )}
              <button onClick={() => setShowItems(false)} className="mt-3 w-full text-gray-400 text-xs hover:text-white">关闭</button>
            </div>
          )}

          {/* Pause Overlay */}
          {gs.phase === 'paused' && (
            <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center z-30">
              <h2 className="text-4xl font-bold text-white mb-8">暂停</h2>
              <div className="flex gap-4">
                <button
                  onClick={() => engineRef.current?.togglePause()}
                  className="px-8 py-3 bg-purple-600 text-white font-bold rounded-xl hover:bg-purple-500"
                >
                  继续
                </button>
                <button
                  onClick={() => engineRef.current?.returnToMenu()}
                  className="px-8 py-3 bg-gray-700 text-white font-bold rounded-xl hover:bg-gray-600"
                >
                  返回菜单
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===== VICTORY SCREEN ===== */}
      {gs.phase === 'victory' && (
        <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-30">
          <h2 className="text-5xl font-bold text-yellow-400 mb-4" style={{ textShadow: '0 0 20px #ffd700' }}>
            胜利!
          </h2>
          <p className="text-white text-xl mb-2">你成功抵御了所有猛鬼!</p>
          <p className="text-gray-400 mb-8">最终得分: {gs.score}</p>
          <button
            onClick={() => engineRef.current?.returnToMenu()}
            className="px-10 py-4 bg-gradient-to-r from-yellow-500 to-amber-600 text-white text-lg font-bold rounded-xl hover:scale-105 transition-transform"
          >
            返回菜单
          </button>
        </div>
      )}

      {/* ===== DEFEAT SCREEN ===== */}
      {gs.phase === 'defeat' && (
        <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-30">
          <h2 className="text-5xl font-bold text-red-500 mb-4" style={{ textShadow: '0 0 20px #ff0000' }}>
            失败
          </h2>
          <p className="text-white text-xl mb-2">门被猛鬼突破了...</p>
          <p className="text-gray-400 mb-2">坚持到第 {gs.wave} 波</p>
          <p className="text-gray-400 mb-8">得分: {gs.score}</p>
          <div className="flex gap-4">
            <button
              onClick={() => { engineRef.current?.startGame(); }}
              className="px-8 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-500"
            >
              再来一次
            </button>
            <button
              onClick={() => engineRef.current?.returnToMenu()}
              className="px-8 py-3 bg-gray-700 text-white font-bold rounded-xl hover:bg-gray-600"
            >
              返回菜单
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
