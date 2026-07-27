# AGENTS.md

## 项目概览

猛鬼塔防 (Ghost Tower Defense) - 2D俯视角塔防生存网页游戏，类似"猛鬼宿舍"玩法。

## 技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4
- **Rendering**: HTML5 Canvas (游戏画面) + React (UI覆盖层)

## 目录结构

```
src/
├── app/
│   ├── layout.tsx          # 根布局
│   ├── page.tsx            # 首页入口
│   └── globals.css         # 全局样式
├── components/
│   ├── GameCanvas.tsx      # 游戏主组件 (Canvas + UI覆盖层)
│   └── ui/                 # shadcn/ui 组件库
├── game/
│   ├── types.ts            # 游戏类型定义
│   ├── gameData.ts         # 游戏数据 (地图、角色、猛鬼、炮塔、道具、波次)
│   └── engine.ts           # 游戏引擎核心 (游戏循环、渲染、AI、碰撞)
├── hooks/                  # 自定义Hooks
├── lib/                    # 工具库
└── server.ts               # 自定义服务端入口
```

## 构建与运行

```bash
pnpm dev          # 开发环境
pnpm build        # 构建生产版本
pnpm start        # 启动生产服务
pnpm ts-check     # TypeScript 类型检查
pnpm lint         # ESLint 检查
```

## 游戏架构

### 游戏引擎 (engine.ts)
- `GameEngine` 类管理整个游戏逻辑
- 使用 `requestAnimationFrame` 驱动 60fps 游戏循环
- Canvas 负责游戏画面渲染
- React 负责 UI 覆盖层 (菜单、HUD、商店等)
- 通过 `onStateChange` 回调同步状态到 React

### 游戏系统
- **地图系统**: 5张不同地图，基于网格的Tile地图
- **角色系统**: 5个可选角色，不同初始属性和被动技能
- **猛鬼系统**: 7种猛鬼 (含Boss)，各有独特能力
- **炮塔系统**: 5种炮塔，可升级至4级
- **经济系统**: 床产金 + 击杀奖励
- **道具系统**: 模拟广告获得道具
- **波次系统**: 20波递增难度，每5波Boss

### 关键文件说明
- `types.ts`: 所有游戏类型定义
- `gameData.ts`: 地图布局、角色/猛鬼/炮塔配置、波次生成
- `engine.ts`: 游戏循环、实体更新、渲染、输入处理
- `GameCanvas.tsx`: React组件，管理Canvas和UI覆盖层

## 编码规范

- 使用 TypeScript strict 模式
- 函数参数必须标注类型
- 禁止隐式 any
- 使用 pnpm 管理依赖
