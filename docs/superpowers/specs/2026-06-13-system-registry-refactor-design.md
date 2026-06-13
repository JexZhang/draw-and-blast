# 架构重构设计文档 · System Registry

**日期：** 2026-06-13
**状态：** 待实现
**范围：** 全量架构重构，含 DeploySystem 接口预留

---

## 1. 背景与目标

当前骨架存在以下问题，在正式功能开发前需一次性修清：

- `GameState.ts`（278行）承担过多职责：连线逻辑、基础攻击、碰撞检测、清理、自动连线、自动技能，是典型上帝类
- `snapshot()` 返回可变引用，渲染层可能意外修改游戏状态
- `GameScene.ts`（232行）混合渲染与输入处理
- `DeploySystem`（炮塔部署）已在 README 规划但未实现，需预留完整接口
- `tryTurretBasicAttack` / `tryAutoSkills` 是系统逻辑但混在 GameState 中

**目标：** 采用 System Registry 模式，将 GameState 拆解为轻量协调器 World + 多个职责单一的 System，同时新建 DeploySystem 接口，为后续功能开发打好基础。

---

## 2. 架构选型

**选型：System Registry（方案 A）**

- 对现有代码改动最小，不需要重写实体层
- 每个 System 单一职责，接口清晰
- `game/` 与 `phaser/` 分层不变，迁移 Cocos 时只改渲染层
- 思路与 Cocos Creator 的 Node/Component 体系一致，未来迁移心智负担小

放弃 ECS（bitecs/miniplex）的原因：对此规模游戏过度设计，且 Cocos 本身已有组件系统，两套体系并存反而增加复杂度。

---

## 3. 重构后目录结构

```
src/
├── game/                          ← 纯逻辑层（零 Phaser 依赖）
│   ├── types/                     ← 原 types.ts 按领域拆分
│   │   ├── entities.ts            ← TurretData / EnemyData / BulletData / CoreData
│   │   ├── systems.ts             ← ChainData / FusionResult / WaveConfig / PlayerBuild
│   │   └── index.ts               ← 统一 re-export
│   ├── constants.ts               ← 不变
│   ├── World.ts                   ← 原 GameState，只持数据 + 调度系统
│   ├── entities/                  ← 不变（纯函数操作数据）
│   │   ├── Turret.ts
│   │   ├── Enemy.ts
│   │   ├── Bullet.ts
│   │   └── Core.ts
│   └── systems/
│       ├── WaveManager.ts         ← 不变
│       ├── FusionRules.ts         ← 不变
│       ├── GrowthSystem.ts        ← 不变
│       ├── CombatSystem.ts        ← 新建：基础攻击 + 碰撞 + 清理
│       ├── ChainSystem.ts         ← 新建：连线 + 子弹时刻
│       ├── DeploySystem.ts        ← 新建：炮塔部署接口
│       └── IdleSystem.ts          ← 新建：挂机金币 + 自动连线 + 自动技能
└── phaser/
    ├── scenes/
    │   ├── BootScene.ts           ← 不变
    │   ├── GameScene.ts           ← 瘦身：只负责渲染，删除输入逻辑
    │   ├── ShopScene.ts           ← 不变
    │   └── ResultScene.ts         ← 不变
    └── input/
        └── InputHandler.ts        ← 新建：触摸/鼠标 → 调用 ChainSystem
```

---

## 4. 各模块职责

### 4.1 World.ts（改造自 GameState）

**职责：** 持有所有游戏数据，在 `update()` 中依次调度各 System，不包含任何业务逻辑。

```typescript
export class World {
  // 数据
  turrets: TurretData[]
  enemies: EnemyData[]
  bullets: BulletData[]
  core: CoreData
  chain: ChainData
  barriers: BarrierData[]
  slowFields: SlowFieldData[]
  build: PlayerBuild
  timeScale: number

  // 系统引用
  private waveManager: WaveManager
  private combatSystem: CombatSystem
  private chainSystem: ChainSystem
  private deploySystem: DeploySystem
  private idleSystem: IdleSystem

  update(deltaMs: number): void {
    this.waveManager.update(deltaMs)
    this.combatSystem.update(deltaMs)
    this.idleSystem.update(deltaMs)
    this.deploySystem.update(deltaMs)  // 能量恢复计时
    if (!isCoreAlive(this.core)) this.gameOver = true
  }

  // ChainSystem 不参与 frame update，由 InputHandler 主动调用
  // beginChain / addToChain / releaseChain 是事件驱动，不是每帧轮询

  snapshot(): Readonly<GameSnapshot>  // 返回 Readonly 包装
  isGameOver(): boolean
}
```

### 4.2 CombatSystem.ts（新建）

**职责：** 所有战斗帧更新逻辑。

- 炮塔基础攻击计时与开火（含攻击间隔 Map）
- 子弹飞行位置更新
- 子弹 vs 敌人碰撞检测
- 敌人到达核心判定与核心扣血
- 敌人 vs 防御壁垒碰撞
- 死亡实体清理（并结算金币奖励）
- 波次全清通知

**依赖：** `World` 数据引用，`GrowthSystem.damageMultiplier()`

### 4.3 ChainSystem.ts（新建）

**职责：** 连线交互与子弹时刻控制。

```typescript
export class ChainSystem {
  constructor(private world: World) {}

  beginChain(): void        // 开始连线，world.timeScale = BULLET_TIME
  addToChain(id: string): void  // 添加炮塔到链
  releaseChain(): void      // 释放：恢复 timeScale，触发融合，进入冷却
}
```

**依赖：** `World`、`FusionRules`、`SkillSystem`、`GrowthSystem`

### 4.4 DeploySystem.ts（新建，接口预留）

**职责：** 炮塔部署逻辑，具体资源模型（能量条 vs 金币）待成长系统阶段填入。

```typescript
export class DeploySystem {
  canDeploy(type: TurretType, x: number, y: number): boolean
  deploy(type: TurretType, x: number, y: number): TurretData | null
  recallTurret(id: string): void          // 后续功能
  getValidSlots(): Array<{x: number; y: number}>  // 供 UI 展示可用槽位
  update(deltaMs: number): void           // 能量恢复计时（占位）
}
```

**初始实现：** 开局直接给 6 只炮塔（与现有行为一致），接口完整但资源检查暂时恒返回 true。

### 4.5 IdleSystem.ts（新建）

**职责：** 放置流相关的被动逻辑。

- 挂机金币累积（需升级 `OfflineIncome`）
- 自动连线（需升级 `AutoLink`，过载炮塔 ≥ 2 时自动触发）
- 炮塔自动技能（需升级 `TurretAutoSkill`）

**依赖：** `World`、`ChainSystem`、`GrowthSystem`

### 4.6 InputHandler.ts（新建）

**职责：** Phaser 输入事件 → ChainSystem 调用，不包含任何游戏逻辑。

```typescript
export class InputHandler {
  constructor(
    private scene: Phaser.Scene,
    private world: World,
    private chainSystem: ChainSystem,
  ) {}

  register(): void    // 注册 pointerdown/pointermove/pointerup
  destroy(): void     // 清理事件监听
}
```

迁移 Cocos 时，只替换 `register()` 内的事件注册方式（`scene.input.on` → Cocos 对应 API）。

### 4.7 GameScene.ts（瘦身）

删除所有输入处理逻辑，只保留：
- `create()`：初始化 World、InputHandler、Graphics
- `update()`：调用 `world.update(delta)`，读 `world.snapshot()` 渲染
- 各 `draw*()` 渲染方法

---

## 5. snapshot() 修复

**当前问题：** 返回 `this.enemies` 等数组的直接引用，渲染层可能意外修改游戏数据。

**方案：** 使用 TypeScript `Readonly<T>` / `ReadonlyArray<T>` 包装返回值。

```typescript
export interface GameSnapshot {
  readonly turrets: ReadonlyArray<Readonly<TurretData>>
  readonly enemies: ReadonlyArray<Readonly<EnemyData>>
  readonly bullets: ReadonlyArray<Readonly<BulletData>>
  readonly core: Readonly<CoreData>
  readonly chain: Readonly<ChainData>
  // ...
}
```

- 编译期拦截所有写操作，运行时零开销（不做深拷贝）
- 渲染层只读，游戏数据安全

---

## 6. types 拆分

原 `types.ts`（155行）按领域拆分为：

| 文件 | 内容 |
|---|---|
| `types/entities.ts` | TurretData / EnemyData / BulletData / CoreData / BarrierData / SlowFieldData |
| `types/systems.ts` | ChainData / FusionResult / WaveConfig / PlayerBuild / UpgradeOption |
| `types/index.ts` | 统一 re-export，外部 import 路径不变 |

---

## 7. 不在本次范围内

- 碰撞检测优化（O(n²) → 空间分区）：等敌人数量真正成为性能瓶颈再处理
- DeploySystem 资源模型具体实现：待成长系统阶段设计
- 新功能开发（新炮塔类型、新怪物、商店扩充等）

---

## 8. 成功标准

1. `tsc --noEmit` 零报错
2. `vite build` 成功
3. `World.ts` 不包含任何战斗/连线/部署/挂机业务逻辑
4. `GameScene.ts` 不包含任何输入处理逻辑
5. 所有现有功能行为与重构前一致（手动验证：自动攻击、连线、波次、商店）
