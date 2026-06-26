# 可玩 v1 · 核心玩法层（src/game）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `src/game` 纯逻辑层补全为一版能正常游玩的肉鸽塔防——敌人会移动、三元素（火/电/冰）融合、防御/放置流全部生效、开局随机 2 只靠商店招募养大、12 波战役通关解锁无尽——全部 TDD，单测覆盖，且每步保持 `tsc` 编译通过。

**Architecture:** 沿用现有 System Registry：`World` 持有 `WorldData` 并按序调度各 System；System 只依赖 `WorldData` 接口；实体是「贫血数据 + 纯函数」。本计划新增 `MovementSystem`、`DefenseSystem` 两个 System，扩展现有实体/系统，全部留在 `src/game`（零 Phaser 依赖）。所有逐帧位移乘 `timeScale`（子弹时刻铁律）。

**Tech Stack:** TypeScript (strict, noUnusedLocals/Parameters) · Vitest (`environment: node`) · 路径别名 `@game/*`。

**范围边界:** 本计划只动 `src/game/`、`tests/`，以及为保持编译通过而必须的最小 `src/phaser` 触碰（颜色表、victory 跳转）。Kenney 贴图、DOM UI、5 个界面、持久化 = **Plan 2（渲染/UI 层）**，本计划完成后单独编写。完成本计划后，游戏用现有 Phaser 渲染即可端到端游玩（色块美术 + 现有场景）。

**通用命令:**
- 跑单个测试文件：`npx vitest run tests/game/systems/MovementSystem.test.ts`
- 全部测试：`npm test`
- 类型门禁：`npx tsc --noEmit`
- 构建门禁：`npm run build`

**前置:** 已在分支 `feat/playable-v1`。

---

## 文件结构总览

| 操作 | 文件 | 职责 |
|---|---|---|
| 修改 | `src/game/constants.ts` | 布局/三元素/减速/护盾/荆棘/招募/战役 等常量 |
| 修改 | `src/game/types/entities.ts` | `FrostPenguin`、`Frost`、敌人减速字段、核心护盾字段 |
| 修改 | `src/game/types/systems.ts` | `FusionResult` 扩展（slow/visual）、`GameMode` |
| 修改 | `src/game/types/world.ts` | `GameSnapshot` 加 victory/mode 字段 |
| 修改 | `src/game/entities/Enemy.ts` | 减速施加/结算、`updateEnemy` 支持减速因子 |
| 修改 | `src/game/entities/Core.ts` | 护盾扣减/添加、`damageCore` 走护盾 |
| 修改 | `src/game/entities/Bullet.ts` | `Frost` 基础伤害 |
| 新建 | `src/game/systems/MovementSystem.ts` | 敌人移动 + 减速场结算 |
| 新建 | `src/game/systems/DefenseSystem.ts` | 护盾回复/同步、荆棘、护墙/减速场波次填充 |
| 修改 | `src/game/systems/FusionRules.ts` | 元素叠加融合（含冰） |
| 修改 | `src/game/systems/SkillSystem.ts` | 融合施加减速、用 `visual` 发弹 |
| 修改 | `src/game/systems/CombatSystem.ts` | 冰基础攻击命中减速 |
| 修改 | `src/game/systems/ChainSystem.ts` | 连线释放额外加护盾 |
| 修改 | `src/game/systems/GrowthSystem.ts` | `recruitCost`、防御等级读取辅助 |
| 修改 | `src/game/systems/DeploySystem.ts` | `deployAtNextSlot`、`recruit`、`initRandomStart` |
| 修改 | `src/game/systems/IdleSystem.ts` | 离线收益封顶 `grantOfflineIncome` |
| 修改 | `src/game/systems/WaveManager.ts` | 战役长度、通关事件、前期波形平衡 |
| 修改 | `src/game/World.ts` | 调度新 System、开局随机 2 只、victory、防御波次填充 |
| 修改 | `tests/helpers.ts` | 新字段同步 |
| 修改 | `src/phaser/scenes/GameScene.ts` | （最小）Frost 弹配色、victory 跳转 |
| 修改 | `src/phaser/scenes/ResultScene.ts` | （最小）胜利分支文案 |

---

## Task 1: 基础扩展（常量 / 类型 / 实体默认值 / helpers，保持编译通过）

本任务只做**加字段、改数值、补默认值**，不引入新行为，目标是让后续任务有稳定地基，且 `tsc` 与现有测试全绿。

**Files:**
- Modify: `src/game/constants.ts`
- Modify: `src/game/types/entities.ts`
- Modify: `src/game/types/systems.ts`
- Modify: `src/game/types/world.ts`
- Modify: `src/game/entities/Enemy.ts:6-20`（createEnemy）
- Modify: `src/game/entities/Core.ts:4-12`（createCore）
- Modify: `tests/helpers.ts`
- Modify: `src/phaser/scenes/GameScene.ts:194-202`（drawBullet 配色）
- Test: `tests/game/entities/Entities.test.ts`

- [ ] **Step 1: 写失败测试（实体默认值）**

新建 `tests/game/entities/Entities.test.ts`：
```typescript
import { describe, it, expect } from 'vitest'
import { createEnemy } from '@game/entities/Enemy'
import { createCore } from '@game/entities/Core'

describe('entity defaults for v1 fields', () => {
  it('createEnemy initializes slow fields to neutral', () => {
    const e = createEnemy('Normal')
    expect(e.slowFactor).toBe(1)
    expect(e.slowRemainingMs).toBe(0)
  })

  it('createCore initializes shield fields to zero', () => {
    const c = createCore()
    expect(c.shield).toBe(0)
    expect(c.shieldMax).toBe(0)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/entities/Entities.test.ts`
Expected: FAIL —— `slowFactor`/`shield` 属性不存在（类型错误或 undefined）。

- [ ] **Step 3: 扩展 constants.ts**

在 `src/game/constants.ts` 改两个布局值并追加新常量。把
```typescript
export const CORE_RADIUS = 36
```
改为
```typescript
export const CORE_RADIUS = 22
```
把
```typescript
export const TURRET_DEPLOY_RADIUS = 110  // 炮塔距中心距离
```
改为
```typescript
export const TURRET_DEPLOY_RADIUS = 48  // 炮塔贴洞沿（紧凑居中岛）
```
在 `SKILL_BASE_DAMAGE` 中加入 `Frost`：
```typescript
export const SKILL_BASE_DAMAGE = {
  FireBall:             40,
  Lightning:            25,
  Frost:                18,
  FusionOverloadBlast:  80,
} as const
```
在文件末尾（COLOR 之前）追加：
```typescript
// ── 三元素融合单价（元素叠加模型） ────────────────────────────────────────────
export const FIRE_FUSION_DMG = 40
export const LIGHTNING_FUSION_DMG = 25
export const FROST_FUSION_DMG = 15

// ── 冰减速 ────────────────────────────────────────────────────────────────────
export const FROST_SLOW_FACTOR = 0.7        // 减速到 70%
export const FROST_SLOW_DURATION_MS = 1500
export const FROST_SLOW_FACTOR_PER_EXTRA = 0.08  // 链中每多一只冰，slowFactor 再降

// ── 战役 / 模式 ───────────────────────────────────────────────────────────────
export const CAMPAIGN_LENGTH = 12

// ── 防御流 ────────────────────────────────────────────────────────────────────
export const CORE_MAXHP_PER_LEVEL = 25
export const CORE_SHIELD_PER_LEVEL = 25
export const CORE_SHIELD_REGEN_PER_SEC = 5
export const CHAIN_SHIELD_BONUS_PER_LEVEL = 10
export const THORNS_DPS_PER_LEVEL = 12       // 荆棘光环每秒伤害/级
export const THORNS_RANGE = 26               // 光环额外半径（core_radius 之外）

// ── 招募 ──────────────────────────────────────────────────────────────────────
export const RECRUIT_BASE_COST = 20
export const RECRUIT_COST_STEP = 15          // 每多一只已有炮塔，招募价 +15
```
在 `COLOR` 对象里加入冰弹配色（紧挨 `BULLET_LIGHTNING` 后）：
```typescript
  BULLET_FROST:    0xaee3ff,
```

- [ ] **Step 4: 扩展 types/entities.ts**

把
```typescript
export type TurretType = 'FireRabbit' | 'LightningDeer'
```
改为
```typescript
export type TurretType = 'FireRabbit' | 'LightningDeer' | 'FrostPenguin'
```
把
```typescript
export type SkillType = 'FireBall' | 'Lightning' | 'FusionOverloadBlast'
```
改为
```typescript
export type SkillType = 'FireBall' | 'Lightning' | 'Frost' | 'FusionOverloadBlast'
```
在 `EnemyData` 接口中追加两字段（放在 `reward` 后）：
```typescript
  slowFactor: number       // 当前生效减速因子，1 = 不减速
  slowRemainingMs: number  // 计时减速剩余时长（冰命中）
```
在 `CoreData` 接口中追加两字段（放在 `radius` 后）：
```typescript
  shield: number
  shieldMax: number
```

- [ ] **Step 5: 扩展 types/systems.ts**

把 `FusionResult` 接口
```typescript
export interface FusionResult {
  skillType: SkillType
  damage: number
  aoeRadius: number
  chainCount: number
  description: string
}
```
改为
```typescript
export interface FusionResult {
  visual: SkillType          // 用于渲染的弹种配色
  damage: number
  aoeRadius: number
  chainCount: number
  slowFactor: number         // 1 = 无减速
  slowDurationMs: number     // 0 = 无减速
  description: string
}
```
在文件末尾追加模式类型：
```typescript
export type GameMode = 'campaign' | 'endless'
```

- [ ] **Step 6: 扩展 types/world.ts（GameSnapshot）**

在 `GameSnapshot` 接口中追加（放在 `gameOver` 后）：
```typescript
  readonly victory: boolean
  readonly mode: import('./systems').GameMode
  readonly campaignLength: number
```

- [ ] **Step 7: 实体默认值**

`src/game/entities/Enemy.ts` 的 `createEnemy` return 对象追加：
```typescript
    reward: stats.reward,
    slowFactor: 1,
    slowRemainingMs: 0,
```
`src/game/entities/Core.ts` 的 `createCore` return 对象追加：
```typescript
    radius: CORE_RADIUS,
    shield: 0,
    shieldMax: 0,
```

- [ ] **Step 8: 同步 tests/helpers.ts**

`makeEnemy` 的字面量追加两字段（放在 `reward: 5,` 后）：
```typescript
    reward: 5,
    slowFactor: 1,
    slowRemainingMs: 0,
```
（`makeTestWorld` 用 `createCore()` 已自动带护盾字段，无需改。）

- [ ] **Step 9: 修复 phaser 编译（drawBullet 配色表）**

`src/phaser/scenes/GameScene.ts` 的 `drawBullet` 中
```typescript
    const colors = {
      FireBall: COLOR.BULLET_FIRE,
      Lightning: COLOR.BULLET_LIGHTNING,
      FusionOverloadBlast: COLOR.BULLET_FUSION,
    }
```
改为（补 `Frost`，否则 `SkillType` 含 `'Frost'` 后索引报错）：
```typescript
    const colors: Record<string, number> = {
      FireBall: COLOR.BULLET_FIRE,
      Lightning: COLOR.BULLET_LIGHTNING,
      Frost: COLOR.BULLET_FROST,
      FusionOverloadBlast: COLOR.BULLET_FUSION,
    }
```

- [ ] **Step 10: 跑测试与类型门禁**

Run: `npx vitest run tests/game/entities/Entities.test.ts`
Expected: PASS（2 通过）

Run: `npm test`
Expected: 全部既有测试仍 PASS。

Run: `npx tsc --noEmit`
Expected: 零报错。

- [ ] **Step 11: 提交**

```bash
git add src/game/constants.ts src/game/types/ src/game/entities/Enemy.ts src/game/entities/Core.ts tests/helpers.ts tests/game/entities/Entities.test.ts src/phaser/scenes/GameScene.ts
git commit -m "feat(core): extend constants/types for three elements, slow, shield, campaign"
```

---

## Task 2: MovementSystem —— 敌人移动 + 计时减速（修根 bug）

**Files:**
- Modify: `src/game/entities/Enemy.ts`（`updateEnemy` 支持减速因子 + 新增 `applySlow`）
- Create: `src/game/systems/MovementSystem.ts`
- Test: `tests/game/systems/MovementSystem.test.ts`

- [ ] **Step 1: 写失败测试**

新建 `tests/game/systems/MovementSystem.test.ts`：
```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { MovementSystem } from '@game/systems/MovementSystem'
import { makeTestWorld, makeEnemy } from '../../helpers'
import { applySlow, distanceToCore } from '@game/entities/Enemy'
import { CORE_X, CORE_Y } from '@game/constants'
import { WorldData } from '@game/types'

describe('MovementSystem', () => {
  let world: WorldData
  let move: MovementSystem

  beforeEach(() => {
    world = makeTestWorld()
    move = new MovementSystem(world)
  })

  it('moves enemy toward the core', () => {
    const e = makeEnemy({ x: CORE_X, y: 0 }) // 正上方
    e.angle = Math.atan2(CORE_Y - e.y, CORE_X - e.x)
    world.enemies = [e]
    const before = distanceToCore(e)
    move.update(1000)
    expect(distanceToCore(e)).toBeLessThan(before)
  })

  it('scales movement by timeScale (bullet time slows enemies)', () => {
    const a = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    a.angle = Math.atan2(CORE_Y - a.y, CORE_X - a.x)
    const b = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    b.angle = a.angle
    const slowWorld = makeTestWorld(); slowWorld.timeScale = 0.15; slowWorld.enemies = [a]
    const normalWorld = makeTestWorld(); normalWorld.timeScale = 1; normalWorld.enemies = [b]
    new MovementSystem(slowWorld).update(1000)
    new MovementSystem(normalWorld).update(1000)
    expect(distanceToCore(a)).toBeGreaterThan(distanceToCore(b)) // 慢动作走得少（离核心更远）
  })

  it('a slowed enemy travels less than a non-slowed one', () => {
    const fast = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    fast.angle = Math.atan2(CORE_Y - fast.y, CORE_X - fast.x)
    const slow = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    slow.angle = fast.angle
    applySlow(slow, 0.5, 5000)
    const w1 = makeTestWorld(); w1.enemies = [fast]
    const w2 = makeTestWorld(); w2.enemies = [slow]
    new MovementSystem(w1).update(1000)
    new MovementSystem(w2).update(1000)
    expect(distanceToCore(slow)).toBeGreaterThan(distanceToCore(fast))
  })

  it('timed slow expires and enemy returns to full speed', () => {
    const e = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    e.angle = Math.atan2(CORE_Y - e.y, CORE_X - e.x)
    applySlow(e, 0.5, 500)
    world.enemies = [e]
    move.update(600) // 超过 500ms，减速到期
    expect(e.slowRemainingMs).toBe(0)
    expect(e.slowFactor).toBe(1)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/systems/MovementSystem.test.ts`
Expected: FAIL —— `Cannot find module '@game/systems/MovementSystem'`。

- [ ] **Step 3: 改 Enemy.ts（减速因子 + applySlow）**

把 `src/game/entities/Enemy.ts` 的 `updateEnemy` 整体替换为：
```typescript
export function applySlow(enemy: EnemyData, factor: number, durationMs: number): void {
  // 取更强的减速（更小的 factor），并刷新/延长时长
  if (enemy.slowRemainingMs <= 0 || factor < enemy.slowFactor) {
    enemy.slowFactor = factor
  }
  enemy.slowRemainingMs = Math.max(enemy.slowRemainingMs, durationMs)
}

export function updateEnemy(
  enemy: EnemyData,
  deltaMs: number,
  timeScale: number,
  fieldSlowFactor = 1,
): void {
  // 计时减速结算
  let timedFactor = 1
  if (enemy.slowRemainingMs > 0) {
    timedFactor = enemy.slowFactor
    enemy.slowRemainingMs -= deltaMs * timeScale
    if (enemy.slowRemainingMs <= 0) {
      enemy.slowRemainingMs = 0
      enemy.slowFactor = 1
    }
  }
  const factor = Math.min(timedFactor, fieldSlowFactor)
  const dt = (deltaMs / 1000) * timeScale * factor
  enemy.x += Math.cos(enemy.angle) * enemy.speed * dt
  enemy.y += Math.sin(enemy.angle) * enemy.speed * dt
  // 重新对准中心（敌人直线冲向核心）
  enemy.angle = Math.atan2(CORE_Y - enemy.y, CORE_X - enemy.x)
}
```

- [ ] **Step 4: 实现 MovementSystem.ts**

新建 `src/game/systems/MovementSystem.ts`：
```typescript
import { WorldData } from '@game/types'
import { updateEnemy } from '@game/entities/Enemy'

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2)
}

export class MovementSystem {
  constructor(private w: WorldData) {}

  update(deltaMs: number): void {
    for (const enemy of this.w.enemies) {
      const fieldSlow = this.fieldSlowAt(enemy.x, enemy.y)
      updateEnemy(enemy, deltaMs, this.w.timeScale, fieldSlow)
    }
  }

  /** 敌人位于任意减速力场内时，取最强（最小）场强 */
  private fieldSlowAt(x: number, y: number): number {
    let factor = 1
    for (const f of this.w.slowFields) {
      if (dist(x, y, f.x, f.y) <= f.radius) {
        factor = Math.min(factor, f.slowFactor)
      }
    }
    return factor
  }
}
```

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run tests/game/systems/MovementSystem.test.ts`
Expected: PASS（4 通过）

- [ ] **Step 6: 接入 World 调度（在 waveManager 之后、combatSystem 之前）**

`src/game/World.ts` 顶部 import 区加：
```typescript
import { MovementSystem } from '@game/systems/MovementSystem'
```
字段区（`private readonly combatSystem: CombatSystem` 上方）加：
```typescript
  private readonly movementSystem: MovementSystem
```
构造函数中（`this.combatSystem = new CombatSystem(this)` 上方）加：
```typescript
    this.movementSystem = new MovementSystem(this)
```
`update(deltaMs)` 中把
```typescript
    this.waveManager.update(deltaMs)
    this.combatSystem.update(deltaMs)
```
改为
```typescript
    this.waveManager.update(deltaMs)
    this.movementSystem.update(deltaMs)
    this.combatSystem.update(deltaMs)
```

- [ ] **Step 7: 全量门禁**

Run: `npm test`（全绿）
Run: `npx tsc --noEmit`（零报错）

- [ ] **Step 8: 提交**

```bash
git add src/game/entities/Enemy.ts src/game/systems/MovementSystem.ts src/game/World.ts tests/game/systems/MovementSystem.test.ts
git commit -m "feat(core): add MovementSystem so enemies move toward core, with slow support"
```

---

## Task 3: 冰霜企鹅基础攻击 —— Frost 弹种 + 命中减速

**Files:**
- Modify: `src/game/systems/CombatSystem.ts`（炮塔→弹种映射、命中施加减速）
- Test: `tests/game/systems/CombatSystem.test.ts`（追加用例）

- [ ] **Step 1: 追加失败测试**

在 `tests/game/systems/CombatSystem.test.ts` 顶部 import 补 `makeTurret` 与减速常量：
```typescript
import { makeTestWorld, makeEnemy, makeBullet, makeTurret } from '../../helpers'
import { FROST_SLOW_FACTOR } from '@game/constants'
```
在 `describe('CombatSystem', ...)` 内追加：
```typescript
  it('FrostPenguin fires Frost bullets', () => {
    const t = makeTurret({ type: 'FrostPenguin' })
    world.turrets = [t]
    world.enemies = [makeEnemy({ x: t.x + 20, y: t.y })]
    combat.update(1300) // > TURRET_ATTACK_INTERVAL_MS
    expect(world.bullets[0].skillType).toBe('Frost')
  })

  it('a Frost bullet slows the enemy it hits', () => {
    const enemy = makeEnemy({ x: 200, y: 200 })
    world.enemies = [enemy]
    world.bullets = [makeBullet({ skillType: 'Frost', x: 200, y: 200, damage: 5 })]
    combat.update(0)
    expect(enemy.slowFactor).toBeLessThanOrEqual(FROST_SLOW_FACTOR)
    expect(enemy.slowRemainingMs).toBeGreaterThan(0)
  })
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/systems/CombatSystem.test.ts`
Expected: FAIL —— FrostPenguin 当前被映射成 `'Lightning'`，且命中未施加减速。

- [ ] **Step 3: 改 CombatSystem.ts**

顶部 import 追加：
```typescript
import { damageEnemy, isEnemyDead, distanceToCore, applySlow } from '@game/entities/Enemy'
import {
  TURRET_ATTACK_INTERVAL_MS, TURRET_ATTACK_RANGE,
  CORE_RADIUS, FROST_SLOW_FACTOR, FROST_SLOW_DURATION_MS,
} from '@game/constants'
```
（把原有的 `damageEnemy, isEnemyDead, distanceToCore` 与常量 import 替换为上面这两行。）

把 `updateTurretAttacks` 中的弹种映射
```typescript
      const skillType = turret.type === 'FireRabbit' ? 'FireBall' : 'Lightning'
```
改为
```typescript
      const skillType =
        turret.type === 'FireRabbit' ? 'FireBall' :
        turret.type === 'FrostPenguin' ? 'Frost' : 'Lightning'
```
把 `checkBulletEnemyCollisions` 中命中处理
```typescript
        if (dist(bullet.x, bullet.y, enemy.x, enemy.y) <= 18) {
          damageEnemy(enemy, bullet.damage)
          bullet.hitTargets.add(enemy.id)
          if (!bullet.piercing) {
            bullet.lifeMs = 0
            break
          }
        }
```
改为
```typescript
        if (dist(bullet.x, bullet.y, enemy.x, enemy.y) <= 18) {
          damageEnemy(enemy, bullet.damage)
          if (bullet.skillType === 'Frost') {
            applySlow(enemy, FROST_SLOW_FACTOR, FROST_SLOW_DURATION_MS)
          }
          bullet.hitTargets.add(enemy.id)
          if (!bullet.piercing) {
            bullet.lifeMs = 0
            break
          }
        }
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run tests/game/systems/CombatSystem.test.ts`
Expected: PASS（原有 + 2 新用例全过）

- [ ] **Step 5: 提交**

```bash
git add src/game/systems/CombatSystem.ts tests/game/systems/CombatSystem.test.ts
git commit -m "feat(core): FrostPenguin fires slowing Frost bullets"
```

---

## Task 4: 融合元素叠加模型（含冰）+ 融合施加减速

**Files:**
- Modify: `src/game/systems/FusionRules.ts`（重写 `resolveFusion`）
- Modify: `src/game/systems/SkillSystem.ts`（用 `visual` 发弹 + 施加减速）
- Test: `tests/game/systems/FusionRules.test.ts`、`tests/game/systems/SkillSystem.test.ts`

- [ ] **Step 1: 写 FusionRules 失败测试**

新建 `tests/game/systems/FusionRules.test.ts`：
```typescript
import { describe, it, expect } from 'vitest'
import { resolveFusion } from '@game/systems/FusionRules'
import { TurretType } from '@game/types'

const F: TurretType = 'FireRabbit'
const L: TurretType = 'LightningDeer'
const C: TurretType = 'FrostPenguin'

describe('resolveFusion (element-additive model)', () => {
  it('pure fire = AoE, no chain, no slow', () => {
    const r = resolveFusion([F, F])
    expect(r.aoeRadius).toBeGreaterThan(0)
    expect(r.chainCount).toBe(0)
    expect(r.slowDurationMs).toBe(0)
    expect(r.visual).toBe('FireBall')
  })

  it('pure lightning = chain, no AoE, no slow', () => {
    const r = resolveFusion([L, L])
    expect(r.chainCount).toBeGreaterThan(0)
    expect(r.aoeRadius).toBe(0)
    expect(r.slowDurationMs).toBe(0)
    expect(r.visual).toBe('Lightning')
  })

  it('pure frost = slow, no AoE, no chain', () => {
    const r = resolveFusion([C, C])
    expect(r.slowDurationMs).toBeGreaterThan(0)
    expect(r.slowFactor).toBeLessThan(1)
    expect(r.aoeRadius).toBe(0)
    expect(r.chainCount).toBe(0)
    expect(r.visual).toBe('Frost')
  })

  it('fire+lightning = AoE and chain (overload blast)', () => {
    const r = resolveFusion([F, L])
    expect(r.aoeRadius).toBeGreaterThan(0)
    expect(r.chainCount).toBeGreaterThan(0)
    expect(r.visual).toBe('FusionOverloadBlast')
  })

  it('fire+frost = AoE and slow', () => {
    const r = resolveFusion([F, C])
    expect(r.aoeRadius).toBeGreaterThan(0)
    expect(r.slowDurationMs).toBeGreaterThan(0)
    expect(r.chainCount).toBe(0)
  })

  it('all three = AoE, chain and slow', () => {
    const r = resolveFusion([F, L, C])
    expect(r.aoeRadius).toBeGreaterThan(0)
    expect(r.chainCount).toBeGreaterThan(0)
    expect(r.slowDurationMs).toBeGreaterThan(0)
  })

  it('more fire scales damage and radius up', () => {
    const one = resolveFusion([F])
    const three = resolveFusion([F, F, F])
    expect(three.damage).toBeGreaterThan(one.damage)
    expect(three.aoeRadius).toBeGreaterThan(one.aoeRadius)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/systems/FusionRules.test.ts`
Expected: FAIL —— 旧 `resolveFusion` 返回 `skillType` 字段、无 `slowFactor`/`visual`。

- [ ] **Step 3: 重写 FusionRules.ts**

把 `src/game/systems/FusionRules.ts` 整体替换为：
```typescript
import { TurretType, FusionResult, SkillType } from '@game/types'
import {
  FIRE_FUSION_DMG, LIGHTNING_FUSION_DMG, FROST_FUSION_DMG,
  FIREBALL_AOE_RADIUS, LIGHTNING_CHAIN_COUNT,
  FROST_SLOW_FACTOR, FROST_SLOW_DURATION_MS, FROST_SLOW_FACTOR_PER_EXTRA,
} from '@game/constants'

function counts(types: TurretType[]): { f: number; l: number; c: number } {
  return {
    f: types.filter(t => t === 'FireRabbit').length,
    l: types.filter(t => t === 'LightningDeer').length,
    c: types.filter(t => t === 'FrostPenguin').length,
  }
}

function pickVisual(f: number, l: number, c: number): SkillType {
  const elements = [f > 0, l > 0, c > 0].filter(Boolean).length
  if (elements > 1) return 'FusionOverloadBlast'
  if (f > 0) return 'FireBall'
  if (l > 0) return 'Lightning'
  return 'Frost'
}

function describe(f: number, l: number, c: number): string {
  const parts: string[] = []
  if (f > 0) parts.push(`火×${f}`)
  if (l > 0) parts.push(`电×${l}`)
  if (c > 0) parts.push(`冰×${c}`)
  return parts.join(' ')
}

export function resolveFusion(turretTypes: TurretType[]): FusionResult {
  const { f, l, c } = counts(turretTypes)

  const damage = f * FIRE_FUSION_DMG + l * LIGHTNING_FUSION_DMG + c * FROST_FUSION_DMG
  const aoeRadius = f > 0 ? FIREBALL_AOE_RADIUS + (f - 1) * 15 : 0
  const chainCount = l > 0 ? LIGHTNING_CHAIN_COUNT + (l - 1) * 2 : 0
  const slowFactor = c > 0
    ? Math.max(0.2, FROST_SLOW_FACTOR - (c - 1) * FROST_SLOW_FACTOR_PER_EXTRA)
    : 1
  const slowDurationMs = c > 0 ? FROST_SLOW_DURATION_MS + (c - 1) * 400 : 0

  return {
    visual: pickVisual(f, l, c),
    damage,
    aoeRadius,
    chainCount,
    slowFactor,
    slowDurationMs,
    description: describe(f, l, c),
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run tests/game/systems/FusionRules.test.ts`
Expected: PASS（7 通过）

- [ ] **Step 5: 写 SkillSystem 失败测试**

新建 `tests/game/systems/SkillSystem.test.ts`：
```typescript
import { describe, it, expect } from 'vitest'
import { executeFusion } from '@game/systems/SkillSystem'
import { resolveFusion } from '@game/systems/FusionRules'
import { makeEnemy, makeTurret } from '../../helpers'
import { BulletData } from '@game/types'

describe('executeFusion', () => {
  it('uses the fusion visual as the bullet skillType', () => {
    const enemies = [makeEnemy({ x: 200, y: 200 })]
    const bullets: BulletData[] = []
    const fusion = resolveFusion(['LightningDeer', 'LightningDeer'])
    executeFusion(fusion, [makeTurret({ x: 150, y: 150 })], enemies, bullets, 1)
    expect(bullets[0].skillType).toBe('Lightning')
  })

  it('a frost fusion slows enemies in its area', () => {
    const enemies = [makeEnemy({ x: 200, y: 200, slowFactor: 1, slowRemainingMs: 0 })]
    const bullets: BulletData[] = []
    const fusion = resolveFusion(['FrostPenguin', 'FrostPenguin'])
    executeFusion(fusion, [makeTurret({ x: 200, y: 200 })], enemies, bullets, 1)
    expect(enemies[0].slowRemainingMs).toBeGreaterThan(0)
    expect(enemies[0].slowFactor).toBeLessThan(1)
  })
})
```

- [ ] **Step 6: 跑测试确认失败**

Run: `npx vitest run tests/game/systems/SkillSystem.test.ts`
Expected: FAIL —— `executeFusion` 仍读 `fusion.skillType`，且未施加减速。

- [ ] **Step 7: 改 SkillSystem.ts**

`src/game/systems/SkillSystem.ts` 顶部 import：
```typescript
import { damageEnemy, applySlow } from '@game/entities/Enemy'
```
把 `executeFusion` 函数体改为（核心变更：`fusion.skillType`→`fusion.visual`；AoE/链命中后施加减速）：
```typescript
export function executeFusion(
  fusion: FusionResult,
  originTurrets: TurretData[],
  enemies: EnemyData[],
  bullets: BulletData[],
  damageMultiplier: number,
): void {
  if (enemies.length === 0) return

  const originX = centroidX(originTurrets)
  const originY = centroidY(originTurrets)

  const target = nearestEnemy(enemies, originX, originY)
  if (!target) return

  const bullet = createBullet(
    fusion.visual,
    originX,
    originY,
    target.x,
    target.y,
    fusion.damage / 40 * damageMultiplier,
  )
  bullet.damage = fusion.damage * damageMultiplier

  // AoE 即时伤害 + 减速
  if (fusion.aoeRadius > 0) {
    applyAoe(
      enemies, originX, originY, fusion.aoeRadius,
      fusion.damage * damageMultiplier, fusion,
    )
  }

  // 链式跳跃伤害 + 减速
  if (fusion.chainCount > 0) {
    applyChain(
      enemies, target, fusion.chainCount,
      fusion.damage * damageMultiplier * 0.6, fusion,
    )
  }

  // 纯冰（无 AoE 无链）时，对最近目标周围施加减速
  if (fusion.slowDurationMs > 0 && fusion.aoeRadius === 0 && fusion.chainCount === 0) {
    applyAoe(enemies, target.x, target.y, 90, 0, fusion)
  }

  bullets.push(bullet)
}
```
把 `applyAoe` 与 `applyChain` 改为接收 `fusion` 并施加减速：
```typescript
function applyAoe(
  enemies: EnemyData[],
  cx: number,
  cy: number,
  radius: number,
  damage: number,
  fusion: FusionResult,
): void {
  for (const e of enemies) {
    const dx = e.x - cx
    const dy = e.y - cy
    if (Math.sqrt(dx * dx + dy * dy) <= radius) {
      if (damage > 0) damageEnemy(e, damage)
      if (fusion.slowDurationMs > 0) applySlow(e, fusion.slowFactor, fusion.slowDurationMs)
    }
  }
}

function applyChain(
  enemies: EnemyData[],
  start: EnemyData,
  maxJumps: number,
  damage: number,
  fusion: FusionResult,
): void {
  const hit = new Set<string>([start.id])
  let current = start
  for (let i = 0; i < maxJumps; i++) {
    const next = nearestEnemyExcluding(enemies, current.x, current.y, hit)
    if (!next) break
    damageEnemy(next, damage * (0.8 ** i))
    if (fusion.slowDurationMs > 0) applySlow(next, fusion.slowFactor, fusion.slowDurationMs)
    hit.add(next.id)
    current = next
  }
}
```
确保顶部已 import `FusionResult`（原文件已 import 自 `@game/types`，无需重复）。

- [ ] **Step 8: 跑测试确认通过 + 回归**

Run: `npx vitest run tests/game/systems/SkillSystem.test.ts`
Expected: PASS（2 通过）

Run: `npm test`（ChainSystem 等既有测试仍全绿——`releaseChain` 不读已删除的 `skillType`）
Run: `npx tsc --noEmit`（零报错）

- [ ] **Step 9: 提交**

```bash
git add src/game/systems/FusionRules.ts src/game/systems/SkillSystem.ts tests/game/systems/FusionRules.test.ts tests/game/systems/SkillSystem.test.ts
git commit -m "feat(core): element-additive fusion with frost slow"
```

---

## Task 5: DefenseSystem（一）—— 核心护盾 / 荆棘 / 最大血同步 + 连线加盾

**Files:**
- Modify: `src/game/entities/Core.ts`（`damageCore` 走护盾、新增 `addShield`）
- Modify: `src/game/systems/GrowthSystem.ts`（防御等级读取辅助）
- Create: `src/game/systems/DefenseSystem.ts`
- Modify: `src/game/systems/ChainSystem.ts`（释放时加盾）
- Modify: `src/game/World.ts`（构造 DefenseSystem、波次同步、update 调度）
- Test: `tests/game/entities/Core.test.ts`、`tests/game/systems/DefenseSystem.test.ts`

- [ ] **Step 1: 写 Core 护盾失败测试**

新建 `tests/game/entities/Core.test.ts`：
```typescript
import { describe, it, expect } from 'vitest'
import { createCore, damageCore, addShield } from '@game/entities/Core'

describe('core shield', () => {
  it('damage depletes shield before hp', () => {
    const c = createCore(); c.shieldMax = 30; c.shield = 30
    damageCore(c, 20)
    expect(c.shield).toBe(10)
    expect(c.hp).toBe(c.maxHp)
  })

  it('overflow damage spills into hp after shield gone', () => {
    const c = createCore(); c.shieldMax = 10; c.shield = 10
    damageCore(c, 25)
    expect(c.shield).toBe(0)
    expect(c.hp).toBe(c.maxHp - 15)
  })

  it('addShield is capped at shieldMax', () => {
    const c = createCore(); c.shieldMax = 20; c.shield = 15
    addShield(c, 100)
    expect(c.shield).toBe(20)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/entities/Core.test.ts`
Expected: FAIL —— `addShield` 不存在；`damageCore` 不走护盾。

- [ ] **Step 3: 改 Core.ts**

把 `damageCore` 替换并新增 `addShield`：
```typescript
export function damageCore(core: CoreData, amount: number): void {
  let remaining = amount
  if (core.shield > 0) {
    const absorbed = Math.min(core.shield, remaining)
    core.shield -= absorbed
    remaining -= absorbed
  }
  core.hp = Math.max(0, core.hp - remaining)
}

export function addShield(core: CoreData, amount: number): void {
  core.shield = Math.min(core.shieldMax, core.shield + amount)
}
```

- [ ] **Step 4: 跑 Core 测试确认通过**

Run: `npx vitest run tests/game/entities/Core.test.ts`
Expected: PASS（3 通过）

- [ ] **Step 5: GrowthSystem 等级读取（已存在 getUpgradeLevel，无需新函数）**

确认 `src/game/systems/GrowthSystem.ts` 已导出 `getUpgradeLevel(build, type)`（现有）。本任务直接用它，无需改动 GrowthSystem。

- [ ] **Step 6: 写 DefenseSystem 失败测试**

新建 `tests/game/systems/DefenseSystem.test.ts`：
```typescript
import { describe, it, expect, beforeEach } from 'vitest'
import { DefenseSystem } from '@game/systems/DefenseSystem'
import { makeTestWorld, makeEnemy } from '../../helpers'
import { CORE_X, CORE_Y, CORE_MAX_HP, CORE_MAXHP_PER_LEVEL, CORE_SHIELD_PER_LEVEL } from '@game/constants'
import { WorldData } from '@game/types'

describe('DefenseSystem', () => {
  let world: WorldData
  let def: DefenseSystem

  beforeEach(() => {
    world = makeTestWorld()
    def = new DefenseSystem(world)
  })

  it('syncCore raises maxHp and shieldMax from upgrade levels', () => {
    world.build.upgrades.set('CoreMaxHp', 2)
    world.build.upgrades.set('CoreShield', 1)
    def.syncCore()
    expect(world.core.maxHp).toBe(CORE_MAX_HP + 2 * CORE_MAXHP_PER_LEVEL)
    expect(world.core.shieldMax).toBe(1 * CORE_SHIELD_PER_LEVEL)
  })

  it('regenerates shield over time up to shieldMax', () => {
    world.build.upgrades.set('CoreShield', 2)
    def.syncCore()
    world.core.shield = 0
    def.update(1000) // 1s
    expect(world.core.shield).toBeGreaterThan(0)
    expect(world.core.shield).toBeLessThanOrEqual(world.core.shieldMax)
  })

  it('thorns damages enemies near the core each tick', () => {
    world.build.upgrades.set('Thorns', 1)
    const e = makeEnemy({ x: CORE_X, y: CORE_Y, hp: 50, maxHp: 50 })
    world.enemies = [e]
    def.update(1000)
    expect(e.hp).toBeLessThan(50)
  })

  it('does no thorns damage to far enemies', () => {
    world.build.upgrades.set('Thorns', 1)
    const e = makeEnemy({ x: CORE_X + 300, y: CORE_Y, hp: 50, maxHp: 50 })
    world.enemies = [e]
    def.update(1000)
    expect(e.hp).toBe(50)
  })
})
```

- [ ] **Step 7: 实现 DefenseSystem.ts**

新建 `src/game/systems/DefenseSystem.ts`：
```typescript
import { WorldData } from '@game/types'
import { getUpgradeLevel } from '@game/systems/GrowthSystem'
import { addShield } from '@game/entities/Core'
import { damageEnemy } from '@game/entities/Enemy'
import {
  CORE_MAX_HP, CORE_MAXHP_PER_LEVEL, CORE_SHIELD_PER_LEVEL,
  CORE_SHIELD_REGEN_PER_SEC, THORNS_DPS_PER_LEVEL, THORNS_RANGE, CORE_RADIUS,
} from '@game/constants'

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2)
}

export class DefenseSystem {
  constructor(private w: WorldData) {}

  /** 按防御等级同步核心最大血/护盾上限（购买后 & 波次开始时调用） */
  syncCore(): void {
    const maxHpLv = getUpgradeLevel(this.w.build, 'CoreMaxHp')
    const shieldLv = getUpgradeLevel(this.w.build, 'CoreShield')
    const newMax = CORE_MAX_HP + maxHpLv * CORE_MAXHP_PER_LEVEL
    const delta = newMax - this.w.core.maxHp
    this.w.core.maxHp = newMax
    if (delta > 0) this.w.core.hp += delta // 提升上限时补等量当前血
    this.w.core.shieldMax = shieldLv * CORE_SHIELD_PER_LEVEL
    if (this.w.core.shield > this.w.core.shieldMax) this.w.core.shield = this.w.core.shieldMax
  }

  update(deltaMs: number): void {
    const dt = (deltaMs / 1000) * this.w.timeScale
    this.regenShield(dt)
    this.applyThorns(dt)
  }

  private regenShield(dt: number): void {
    if (this.w.core.shieldMax <= 0) return
    addShield(this.w.core, CORE_SHIELD_REGEN_PER_SEC * dt)
  }

  private applyThorns(dt: number): void {
    const lv = getUpgradeLevel(this.w.build, 'Thorns')
    if (lv === 0) return
    const range = CORE_RADIUS + THORNS_RANGE
    const dmg = THORNS_DPS_PER_LEVEL * lv * dt
    for (const e of this.w.enemies) {
      if (dist(e.x, e.y, this.w.core.x, this.w.core.y) <= range) {
        damageEnemy(e, dmg)
      }
    }
  }
}
```

- [ ] **Step 8: 跑 DefenseSystem 测试确认通过**

Run: `npx vitest run tests/game/systems/DefenseSystem.test.ts`
Expected: PASS（4 通过）

- [ ] **Step 9: ChainSystem 释放时加盾（联动爽点）**

`src/game/systems/ChainSystem.ts` 顶部 import 追加：
```typescript
import { addShield } from '@game/entities/Core'
import { getUpgradeLevel } from '@game/systems/GrowthSystem'
import { CHAIN_SHIELD_BONUS_PER_LEVEL } from '@game/constants'
```
（与现有 import 合并；`getUpgradeLevel` 可能已通过 `damageMultiplier` 等间接引入，按需补。）
在 `releaseChain()` 内、`this.w.chain.turretIds = []` 之前追加：
```typescript
    const shieldLv = getUpgradeLevel(this.w.build, 'CoreShield')
    if (shieldLv > 0) addShield(this.w.core, CHAIN_SHIELD_BONUS_PER_LEVEL * shieldLv)
```

- [ ] **Step 10: World 接入 DefenseSystem**

`src/game/World.ts` import 追加：
```typescript
import { DefenseSystem } from '@game/systems/DefenseSystem'
```
字段区追加：
```typescript
  private readonly defenseSystem: DefenseSystem
```
构造函数中（`this.idleSystem = ...` 附近）追加构造与波次同步钩子：
```typescript
    this.defenseSystem = new DefenseSystem(this)
```
把构造函数里的 `onWaveStart` 钩子设置（若尚无，则新增）为：
```typescript
    this.waveManager.onWaveStart = () => {
      this.defenseSystem.syncCore()
    }
```
并在 `deploySystem.initDefaultTurrets()` 那一段之后调用一次初始同步（确保开局即生效）：
```typescript
    this.defenseSystem.syncCore()
```
`update(deltaMs)` 调度中，把 combat 之后插入 defense：
```typescript
    this.movementSystem.update(deltaMs)
    this.combatSystem.update(deltaMs)
    this.defenseSystem.update(deltaMs)
    this.idleSystem.update(deltaMs)
```

> 注意：Task 9 会再扩展 `onWaveStart`（填充护墙/减速场）。此处先只放 `syncCore()`。

- [ ] **Step 11: 全量门禁**

Run: `npm test`（全绿）
Run: `npx tsc --noEmit`（零报错）

- [ ] **Step 12: 提交**

```bash
git add src/game/entities/Core.ts src/game/systems/DefenseSystem.ts src/game/systems/ChainSystem.ts src/game/World.ts tests/game/entities/Core.test.ts tests/game/systems/DefenseSystem.test.ts
git commit -m "feat(core): DefenseSystem - core shield, thorns aura, chain-shield bonus"
```

---

## Task 6: DefenseSystem（二）—— 护墙 / 减速场波次填充

**Files:**
- Modify: `src/game/systems/DefenseSystem.ts`（新增 `populateDefenses`）
- Modify: `src/game/World.ts`（onWaveStart 调用填充）
- Test: `tests/game/systems/DefenseSystem.test.ts`（追加用例）

- [ ] **Step 1: 追加失败测试**

在 `tests/game/systems/DefenseSystem.test.ts` 顶部 import 追加常量：
```typescript
import { SLOW_FIELD_RADIUS, SLOW_FIELD_FACTOR, BARRIER_HP } from '@game/constants'
```
在 `describe` 内追加：
```typescript
  it('populateDefenses creates slow fields when SlowField purchased', () => {
    world.build.upgrades.set('SlowField', 1)
    def.populateDefenses()
    expect(world.slowFields.length).toBeGreaterThan(0)
    expect(world.slowFields[0].radius).toBe(SLOW_FIELD_RADIUS)
    expect(world.slowFields[0].slowFactor).toBe(SLOW_FIELD_FACTOR)
  })

  it('populateDefenses creates barriers when WallBarrier purchased', () => {
    world.build.upgrades.set('WallBarrier', 2)
    def.populateDefenses()
    expect(world.barriers.length).toBe(2)
    expect(world.barriers[0].hp).toBe(BARRIER_HP)
  })

  it('populateDefenses is idempotent (clears before refilling)', () => {
    world.build.upgrades.set('WallBarrier', 1)
    def.populateDefenses()
    def.populateDefenses()
    expect(world.barriers.length).toBe(1)
  })

  it('no defenses when nothing purchased', () => {
    def.populateDefenses()
    expect(world.slowFields).toHaveLength(0)
    expect(world.barriers).toHaveLength(0)
  })
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/systems/DefenseSystem.test.ts`
Expected: FAIL —— `populateDefenses` 不存在。

- [ ] **Step 3: 实现 populateDefenses**

`src/game/systems/DefenseSystem.ts` 顶部 import 追加：
```typescript
import { BarrierData, SlowFieldData } from '@game/types'
import {
  CORE_X, CORE_Y, SLOW_FIELD_RADIUS, SLOW_FIELD_FACTOR, BARRIER_HP,
} from '@game/constants'
```
（与已有常量 import 合并。）在 `DefenseSystem` 类中新增方法：
```typescript
  /** 波次开始时按防御等级重建护墙/减速场（先清空再填充，幂等） */
  populateDefenses(): void {
    this.w.slowFields = this.buildSlowFields()
    this.w.barriers = this.buildBarriers()
  }

  private buildSlowFields(): SlowFieldData[] {
    const lv = getUpgradeLevel(this.w.build, 'SlowField')
    if (lv === 0) return []
    // 单个覆盖核心的减速场，半径随等级略增
    return [{
      id: 'slowfield_core',
      x: CORE_X,
      y: CORE_Y,
      radius: SLOW_FIELD_RADIUS + (lv - 1) * 20,
      slowFactor: SLOW_FIELD_FACTOR,
    }]
  }

  private buildBarriers(): BarrierData[] {
    const lv = getUpgradeLevel(this.w.build, 'WallBarrier')
    const out: BarrierData[] = []
    const ringRadius = CORE_RADIUS + 40
    for (let i = 0; i < lv; i++) {
      const angle = (i / Math.max(1, lv)) * Math.PI * 2 - Math.PI / 2
      out.push({
        id: `barrier_${i}`,
        x: CORE_X + Math.cos(angle) * ringRadius,
        y: CORE_Y + Math.sin(angle) * ringRadius,
        angle,
        hp: BARRIER_HP,
        maxHp: BARRIER_HP,
      })
    }
    return out
  }
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run tests/game/systems/DefenseSystem.test.ts`
Expected: PASS（8 通过）

- [ ] **Step 5: World onWaveStart 调用填充**

`src/game/World.ts` 把 `onWaveStart` 钩子改为同时同步核心与填充防御：
```typescript
    this.waveManager.onWaveStart = () => {
      this.defenseSystem.syncCore()
      this.defenseSystem.populateDefenses()
    }
```
并在构造函数末尾的初始 `this.defenseSystem.syncCore()` 旁补一次初始填充：
```typescript
    this.defenseSystem.syncCore()
    this.defenseSystem.populateDefenses()
```

- [ ] **Step 6: 全量门禁**

Run: `npm test`（全绿；CombatSystem 既有的护墙碰撞测试不受影响）
Run: `npx tsc --noEmit`（零报错）

- [ ] **Step 7: 提交**

```bash
git add src/game/systems/DefenseSystem.ts src/game/World.ts tests/game/systems/DefenseSystem.test.ts
git commit -m "feat(core): defense flow populates slow fields and barriers per wave"
```

---

## Task 7: 招募补槽 + 开局随机 2 只

**Files:**
- Modify: `src/game/systems/GrowthSystem.ts`（`recruitCost`）
- Modify: `src/game/systems/DeploySystem.ts`（`deployAtNextSlot`、`recruit`、`initRandomStart`）
- Modify: `src/game/World.ts`（开局改随机 2 只）
- Test: `tests/game/systems/DeploySystem.test.ts`（追加用例）

- [ ] **Step 1: 追加失败测试**

`tests/game/systems/DeploySystem.test.ts` 顶部 import 追加：
```typescript
import { recruitCost } from '@game/systems/GrowthSystem'
import { RECRUIT_BASE_COST } from '@game/constants'
```
在 `describe` 内追加：
```typescript
  it('recruitCost rises with existing turret count', () => {
    expect(recruitCost(0)).toBe(RECRUIT_BASE_COST)
    expect(recruitCost(3)).toBeGreaterThan(recruitCost(0))
  })

  it('deployAtNextSlot appends a turret of the given type', () => {
    world.turrets = []
    const t = deploy.deployAtNextSlot('FrostPenguin')
    expect(t).not.toBeNull()
    expect(world.turrets).toHaveLength(1)
    expect(world.turrets[0].type).toBe('FrostPenguin')
  })

  it('deployAtNextSlot returns null when all 6 slots full', () => {
    deploy.initDefaultTurrets()
    expect(deploy.deployAtNextSlot('FireRabbit')).toBeNull()
  })

  it('recruit deducts coins and places a turret', () => {
    world.turrets = []
    world.build.coins = 1000
    const before = world.build.coins
    const t = deploy.recruit('LightningDeer')
    expect(t).not.toBeNull()
    expect(world.turrets).toHaveLength(1)
    expect(world.build.coins).toBe(before - recruitCost(0))
  })

  it('recruit fails (no turret, no coin loss) when unaffordable', () => {
    world.turrets = []
    world.build.coins = 0
    expect(deploy.recruit('FireRabbit')).toBeNull()
    expect(world.turrets).toHaveLength(0)
    expect(world.build.coins).toBe(0)
  })

  it('initRandomStart places exactly 2 turrets (deterministic rng)', () => {
    world.turrets = []
    deploy.initRandomStart(2, () => 0) // rng=0 → 始终第一个类型
    expect(world.turrets).toHaveLength(2)
    expect(world.turrets.every(t => t.type === 'FireRabbit')).toBe(true)
  })
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/systems/DeploySystem.test.ts`
Expected: FAIL —— `recruitCost`/`deployAtNextSlot`/`recruit`/`initRandomStart` 不存在。

- [ ] **Step 3: GrowthSystem 加 recruitCost**

`src/game/systems/GrowthSystem.ts` 顶部 import 追加常量：
```typescript
import { RECRUIT_BASE_COST, RECRUIT_COST_STEP } from '@game/constants'
```
文件末尾追加：
```typescript
/** 招募新炮塔的金币成本：随已有炮塔数线性递增 */
export function recruitCost(currentTurretCount: number): number {
  return RECRUIT_BASE_COST + currentTurretCount * RECRUIT_COST_STEP
}
```

- [ ] **Step 4: DeploySystem 加方法**

`src/game/systems/DeploySystem.ts` 顶部 import 追加：
```typescript
import { recruitCost } from '@game/systems/GrowthSystem'
```
在 `DeploySystem` 类中新增三个方法（放在 `initDefaultTurrets` 之后）：
```typescript
  /** 在下一个空槽位放置一只炮塔（绕洞均布，自动定位） */
  deployAtNextSlot(type: TurretType): TurretData | null {
    if (this.w.turrets.length >= MAX_TURRETS) return null
    const turret = createTurret(type, this.w.turrets.length, MAX_TURRETS)
    this.w.turrets.push(turret)
    return turret
  }

  /** 商店招募：扣金币后补到下一空槽，钱不够/满槽返回 null */
  recruit(type: TurretType): TurretData | null {
    if (this.w.turrets.length >= MAX_TURRETS) return null
    const cost = recruitCost(this.w.turrets.length)
    if (this.w.build.coins < cost) return null
    this.w.build.coins -= cost
    return this.deployAtNextSlot(type)
  }

  /** 开局：从 3 种类型随机抽 count 只（rng 可注入便于测试） */
  initRandomStart(count: number, rng: () => number = Math.random): void {
    const types: TurretType[] = ['FireRabbit', 'LightningDeer', 'FrostPenguin']
    this.w.turrets = []
    for (let i = 0; i < count; i++) {
      const type = types[Math.floor(rng() * types.length)]
      this.deployAtNextSlot(type)
    }
  }
```

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run tests/game/systems/DeploySystem.test.ts`
Expected: PASS（原有 8 + 新 6 全过）

- [ ] **Step 6: World 开局改随机 2 只**

`src/game/World.ts` 构造函数中把
```typescript
    this.deploySystem.initDefaultTurrets()
```
改为
```typescript
    this.deploySystem.initRandomStart(2)
```

- [ ] **Step 7: 全量门禁**

Run: `npm test`（全绿）
Run: `npx tsc --noEmit`（零报错）

- [ ] **Step 8: 提交**

```bash
git add src/game/systems/GrowthSystem.ts src/game/systems/DeploySystem.ts src/game/World.ts tests/game/systems/DeploySystem.test.ts
git commit -m "feat(core): recruit turrets into free slots, random 2-turret start"
```

---

## Task 8: 放置流 —— 离线收益封顶

**Files:**
- Modify: `src/game/systems/IdleSystem.ts`（新增 `grantOfflineIncome`）
- Test: `tests/game/systems/IdleSystem.test.ts`（追加用例）

- [ ] **Step 1: 追加失败测试**

`tests/game/systems/IdleSystem.test.ts` 顶部 import 追加：
```typescript
import { IDLE_COIN_PER_SEC, OFFLINE_COIN_CAP_SEC } from '@game/constants'
```
在 `describe` 内追加：
```typescript
  it('grantOfflineIncome returns 0 when OfflineIncome not unlocked', () => {
    const got = idle.grantOfflineIncome(1000)
    expect(got).toBe(0)
  })

  it('grantOfflineIncome pays per elapsed second when unlocked', () => {
    world.build.upgrades.set('OfflineIncome', 1)
    const before = world.build.coins
    const got = idle.grantOfflineIncome(10) // 10 秒
    expect(got).toBe(10 * IDLE_COIN_PER_SEC)
    expect(world.build.coins).toBe(before + got)
  })

  it('grantOfflineIncome caps elapsed at OFFLINE_COIN_CAP_SEC', () => {
    world.build.upgrades.set('OfflineIncome', 1)
    const got = idle.grantOfflineIncome(OFFLINE_COIN_CAP_SEC * 5)
    expect(got).toBe(OFFLINE_COIN_CAP_SEC * IDLE_COIN_PER_SEC)
  })
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/systems/IdleSystem.test.ts`
Expected: FAIL —— `grantOfflineIncome` 不存在。

- [ ] **Step 3: 实现 grantOfflineIncome**

`src/game/systems/IdleSystem.ts` 顶部 import 补 `OFFLINE_COIN_CAP_SEC`：
```typescript
import { IDLE_COIN_PER_SEC, OFFLINE_COIN_CAP_SEC } from '@game/constants'
```
在 `IdleSystem` 类中新增方法（放在 `update` 之后）：
```typescript
  /** 回归时一次性结算离线收益（封顶 OFFLINE_COIN_CAP_SEC），返回发放金币数 */
  grantOfflineIncome(elapsedSec: number): number {
    if (getUpgradeLevel(this.w.build, 'OfflineIncome') === 0) return 0
    const capped = Math.min(Math.max(0, elapsedSec), OFFLINE_COIN_CAP_SEC)
    const coins = Math.floor(capped * IDLE_COIN_PER_SEC)
    addCoins(this.w.build, coins)
    return coins
  }
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run tests/game/systems/IdleSystem.test.ts`
Expected: PASS（原有 + 3 新用例全过）

- [ ] **Step 5: 提交**

```bash
git add src/game/systems/IdleSystem.ts tests/game/systems/IdleSystem.test.ts
git commit -m "feat(core): capped offline income payout"
```

---

## Task 9: 战役 / 无尽 + 胜利状态

**Files:**
- Modify: `src/game/systems/WaveManager.ts`（模式、战役长度、通关事件、前期波形平衡）
- Modify: `src/game/World.ts`（victory、mode、snapshot 字段）
- Modify: `src/phaser/scenes/GameScene.ts`（victory → 进结算）
- Modify: `src/phaser/scenes/ResultScene.ts`（胜利分支文案）
- Test: `tests/game/systems/WaveManager.test.ts`

- [ ] **Step 1: 写 WaveManager 失败测试**

新建 `tests/game/systems/WaveManager.test.ts`：
```typescript
import { describe, it, expect } from 'vitest'
import { WaveManager } from '@game/systems/WaveManager'
import { CAMPAIGN_LENGTH, WAVE_BETWEEN_INTERVAL_MS } from '@game/constants'

// 推进一整波：先跨过波间间隔（若处于波间则开启下一波），再耗尽该波 spawn 队列，最后通知全灭。
// 两次 update 是必要的——update 在「波间→开新波」的那一拍会立即 return，不在同一拍 spawn。
function clearOneWave(wm: WaveManager) {
  wm.update(WAVE_BETWEEN_INTERVAL_MS + 1)
  wm.update(60_000)
  wm.notifyAllEnemiesDead()
}

describe('WaveManager campaign/endless', () => {
  it('campaign mode fires onCampaignClear exactly when the last wave is cleared', () => {
    const wm = new WaveManager()
    let cleared = false
    let clearedAtWave = 0
    wm.onCampaignClear = () => { cleared = true; clearedAtWave = wm.currentWave() }
    wm.forceStartFirst() // wave 1
    let guard = 0
    while (!cleared && guard++ < 100) clearOneWave(wm)
    expect(cleared).toBe(true)
    expect(clearedAtWave).toBe(CAMPAIGN_LENGTH)
  })

  it('endless mode never fires onCampaignClear and keeps advancing past the cap', () => {
    const wm = new WaveManager()
    wm.setMode('endless')
    let cleared = false
    wm.onCampaignClear = () => { cleared = true }
    wm.forceStartFirst()
    for (let i = 0; i < CAMPAIGN_LENGTH + 3; i++) clearOneWave(wm)
    expect(cleared).toBe(false)
    expect(wm.currentWave()).toBeGreaterThan(CAMPAIGN_LENGTH)
  })

  it('wave 1 spawns only a few Normal enemies (gentle opening)', () => {
    const wm = new WaveManager()
    const spawned: string[] = []
    wm.onSpawnEnemy = (type) => spawned.push(type)
    wm.forceStartFirst()
    wm.update(60_000) // 耗尽第 1 波队列
    expect(spawned.length).toBeLessThanOrEqual(4)
    expect(spawned.every(t => t === 'Normal')).toBe(true)
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/game/systems/WaveManager.test.ts`
Expected: FAIL —— `onCampaignClear`/`setMode` 不存在；第 1 波目前会生成 5 只。

- [ ] **Step 3: 改 WaveManager.ts**

顶部 import 追加：
```typescript
import { WAVE_BETWEEN_INTERVAL_MS, CAMPAIGN_LENGTH } from '@game/constants'
import { GameMode } from '@game/types'
```
（替换原 `import { WAVE_BETWEEN_INTERVAL_MS } ...`。）
在类字段区追加：
```typescript
  private mode: GameMode = 'campaign'
  onCampaignClear: (() => void) | null = null
```
新增方法：
```typescript
  setMode(mode: GameMode): void { this.mode = mode }
  getMode(): GameMode { return this.mode }
```
把 `notifyAllEnemiesDead()` 改为——清掉最后一波时，战役模式触发通关而非进入下一波：
```typescript
  notifyAllEnemiesDead(): void {
    if (!this.waveActive || this.spawnQueue.length > 0) return
    this.waveActive = false
    // 战役最后一波清完 → 通关（不触发 onWaveEnd，避免在胜利波弹出商店）
    if (this.mode === 'campaign' && this.wave >= CAMPAIGN_LENGTH) {
      this.onCampaignClear?.()
      return
    }
    this.onWaveEnd?.()
    this.isBetweenWaves = true
    this.betweenWaveElapsedMs = 0
  }
```
把 `buildWaveConfig` 的前期波形改温和（保证开局 2 只能守）：
```typescript
function buildWaveConfig(wave: number): WaveConfig {
  const normal = wave === 1 ? 3 : Math.min(2 + wave * 2, 22)
  const fast   = wave >= 3 ? Math.min(wave - 2, 8) : 0
  const tank   = wave >= 5 ? Math.min(Math.floor((wave - 4) / 2) + 1, 5) : 0
  return {
    waveNumber: wave,
    enemies: [
      { type: 'Normal' as EnemyType, count: normal, intervalMs: 1200 },
      { type: 'Fast'   as EnemyType, count: fast,   intervalMs: 800  },
      { type: 'Tank'   as EnemyType, count: tank,   intervalMs: 2000 },
    ].filter(e => e.count > 0),
    rewardCoins: wave * 10,
  }
}
```

- [ ] **Step 4: 跑 WaveManager 测试确认通过**

Run: `npx vitest run tests/game/systems/WaveManager.test.ts`
Expected: PASS（3 通过）

- [ ] **Step 5: 写 World victory 失败测试**

新建 `tests/game/World.test.ts`：
```typescript
import { describe, it, expect } from 'vitest'
import { World } from '@game/World'

describe('World victory', () => {
  it('starts not victorious, in campaign mode', () => {
    const w = new World()
    expect(w.isVictory()).toBe(false)
    expect(w.snapshot().mode).toBe('campaign')
    expect(w.snapshot().campaignLength).toBeGreaterThan(0)
  })

  it('snapshot exposes victory flag', () => {
    const w = new World()
    expect(w.snapshot().victory).toBe(false)
  })
})
```

- [ ] **Step 6: 跑测试确认失败**

Run: `npx vitest run tests/game/World.test.ts`
Expected: FAIL —— `isVictory`/snapshot 新字段不存在。

- [ ] **Step 7: 改 World.ts（victory + snapshot 字段）**

import 追加：
```typescript
import { CAMPAIGN_LENGTH } from '@game/constants'
import { GameMode } from '@game/types'
```
字段区 `private gameOver = false` 旁追加：
```typescript
  private victory = false
```
构造函数中把通关钩子接上（紧邻 `onWaveStart` 设置处）：
```typescript
    this.waveManager.onCampaignClear = () => { this.victory = true }
```
`update(deltaMs)` 开头的早退守卫改为同时考虑胜利：
```typescript
  update(deltaMs: number): void {
    if (this.gameOver || this.victory) return
```
新增查询方法（紧邻 `isGameOver`）：
```typescript
  isVictory(): boolean { return this.victory }
  setMode(mode: GameMode): void { this.waveManager.setMode(mode) }
```
`snapshot()` 返回对象追加三字段：
```typescript
      gameOver: this.gameOver,
      victory: this.victory,
      mode: this.waveManager.getMode(),
      campaignLength: CAMPAIGN_LENGTH,
```

- [ ] **Step 8: 跑 World 测试 + 全量回归**

Run: `npx vitest run tests/game/World.test.ts`（2 通过）
Run: `npm test`（全绿）
Run: `npx tsc --noEmit`（零报错）

- [ ] **Step 9: GameScene 接 victory 跳转（保持可玩）**

`src/phaser/scenes/GameScene.ts` 的 `update()` 中，把
```typescript
    if (this.world.isGameOver()) {
      this.inputHandler.destroy()
      this.scene.start('ResultScene', {
        wave: this.world.snapshot().wave,
        kills: this.kills,
      })
      return
    }
```
改为
```typescript
    if (this.world.isGameOver() || this.world.isVictory()) {
      this.inputHandler.destroy()
      this.scene.start('ResultScene', {
        wave: this.world.snapshot().wave,
        kills: this.kills,
        victory: this.world.isVictory(),
      })
      return
    }
```

- [ ] **Step 10: ResultScene 胜利分支**

`src/phaser/scenes/ResultScene.ts` 把 `interface ResultData` 改为：
```typescript
interface ResultData {
  wave: number
  kills: number
  victory?: boolean
}
```
把标题文本那段
```typescript
    this.add.text(width / 2, height * 0.35, '核心崩溃', {
      fontSize: '42px',
      color: '#ff4422',
      fontFamily: 'sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5)
```
改为
```typescript
    this.add.text(width / 2, height * 0.35, data.victory ? '通关胜利！' : '核心崩溃', {
      fontSize: '42px',
      color: data.victory ? '#ffdd44' : '#ff4422',
      fontFamily: 'sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5)
```

- [ ] **Step 11: 类型 + 构建门禁**

Run: `npx tsc --noEmit`（零报错）
Run: `npm run build`
Expected: `✓ built`，产物 `dist/index.html` 生成。

- [ ] **Step 12: 提交**

```bash
git add src/game/systems/WaveManager.ts src/game/World.ts tests/game/systems/WaveManager.test.ts tests/game/World.test.ts src/phaser/scenes/GameScene.ts src/phaser/scenes/ResultScene.ts
git commit -m "feat(core): 12-wave campaign with victory state, endless mode hook"
```

---

## Task 10: 集成验证 + 自查

**Files:** 无新增，仅验证。

- [ ] **Step 1: 全量测试**

Run: `npm test`
Expected: 全部 PASS（含本计划新增：MovementSystem 4 / FusionRules 7 / SkillSystem 2 / Core 3 / DefenseSystem 8 / WaveManager 3 / World 2 / Entities 2 + 既有套件追加用例）。

- [ ] **Step 2: 类型门禁**

Run: `npx tsc --noEmit`
Expected: 零报错。

- [ ] **Step 3: 构建门禁**

Run: `npm run build`
Expected: `✓ built in Ns`，无编译错误。

- [ ] **Step 4: 手动冒烟（可选但推荐）**

Run: `npm run dev`，浏览器打开本地地址。核对：
- 开局只有 2 只炮塔（随机类型），敌人**会向中心移动**（根 bug 已修）。
- 连线触发慢动作、松手发招；敌人被减速/连锁/爆炸。
- 波次推进、商店弹出（现有 ShopScene，DOM 化在 Plan 2）。
- 撑到第 12 波清完 → 「通关胜利！」结算；核心爆 → 「核心崩溃」。

- [ ] **Step 5: 边界检查（无业务逻辑泄漏到渲染层）**

确认纯逻辑层零 Phaser 依赖：
```bash
grep -rn "phaser" src/game/ || echo "OK: src/game 无 phaser 依赖"
```
Expected: `OK: src/game 无 phaser 依赖`

- [ ] **Step 6: 最终提交**

```bash
git add -A
git commit -m "chore: core gameplay layer (v1) complete - all tests green"
```

---

## Self-Review（计划自查）

**Spec 覆盖核对（对照设计文档各节）:**

| Spec 章节 | 覆盖任务 |
|---|---|
| §2 紧凑布局常量（CORE_RADIUS/DEPLOY_RADIUS） | Task 1 |
| §3.1 三种炮台（FrostPenguin/Frost） | Task 1（类型）/ Task 3（基础攻击） |
| §3.2 元素叠加融合（含冰） | Task 4 |
| §3.3 开局随机 2 + 招募补槽 | Task 7 |
| §4.1 敌人映射（数值沿用，贴图属 Plan 2） | Task 1（减速字段）/ 数值未改沿用 |
| §4.2/4.3 12 波战役 + 通关 + 无尽 + 前期平衡 | Task 9 |
| §5.1 敌人移动 + 减速（修根 bug） | Task 2 |
| §5.2 调度顺序 | Task 2/5/9（World.update 接入） |
| §6.1 攻击流（已实现，确认） | 既有，无需改动 |
| §6.2 防御流（护盾/荆棘/最大血/护墙/减速场/连线加盾） | Task 5 + Task 6 |
| §6.3 放置流离线封顶 | Task 8 |
| §9 持久化 | **Plan 2**（渲染/UI 层，需浏览器 localStorage） |
| §7 渲染/DOM UI、§8 美术管线 | **Plan 2** |
| §11 测试策略 | 每个 Task 的 TDD 步骤 + Task 10 门禁 |

**Plan 2（后续）将覆盖:** Kenney 贴图接入与尺寸归一化、可替换渲染映射、5 个 DOM 界面（主菜单/HUD/商店/暂停/结算）、animal-island CSS 移植、localStorage 持久化（无尽解锁/最高分/离线时间戳）、GameScene 画「洞」与贴图、无尽模式入口与 `setMode('endless')` 接线。

**类型一致性核对:**
- `FusionResult.visual`（非 `skillType`）在 Task 1 定义、Task 4 produce、SkillSystem consume —— 一致。
- `applySlow(enemy, factor, durationMs)` 在 Task 2 定义，Task 3/4 调用 —— 签名一致。
- `addShield(core, amount)` Task 5 定义，ChainSystem/DefenseSystem 调用 —— 一致。
- `deployAtNextSlot(type)` Task 7 定义并被 `recruit`/`initRandomStart` 复用 —— 一致。
- `getMode()/setMode()/onCampaignClear` 在 WaveManager（Task 9）定义，World 调用 —— 一致。
- 减速因子语义统一：`slowFactor` 越小越慢，1 = 不减速（Enemy/Fusion/SlowField 一致）。

**Placeholder 扫描:** 无 TBD/TODO；每个改代码的步骤均给出完整代码与确切命令/预期输出。
