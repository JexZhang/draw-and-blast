# System Registry 架构重构实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 GameState 上帝类拆分为 World 协调器 + 4 个职责单一的 System，新建 InputHandler，修复 snapshot() 类型安全，预留 DeploySystem 接口。

**Architecture:** System Registry 模式。World 持有所有数据并在 update() 中调度各 System；System 通过 WorldData 接口操作数据；phaser/input/InputHandler 隔离触摸事件；GameScene 只做渲染。

**Tech Stack:** Vite + TypeScript (strict) + Phaser 3 + Vitest（单元测试）

---

## 文件变更总览

| 操作 | 文件 |
|---|---|
| 新建 | `vitest.config.ts` |
| 新建 | `tests/helpers.ts` |
| 新建 | `tests/game/systems/CombatSystem.test.ts` |
| 新建 | `tests/game/systems/ChainSystem.test.ts` |
| 新建 | `tests/game/systems/DeploySystem.test.ts` |
| 新建 | `tests/game/systems/IdleSystem.test.ts` |
| 新建 | `src/game/types/entities.ts` |
| 新建 | `src/game/types/systems.ts` |
| 新建 | `src/game/types/world.ts` |
| 新建 | `src/game/types/index.ts` |
| 新建 | `src/game/systems/CombatSystem.ts` |
| 新建 | `src/game/systems/ChainSystem.ts` |
| 新建 | `src/game/systems/DeploySystem.ts` |
| 新建 | `src/game/systems/IdleSystem.ts` |
| 新建 | `src/game/World.ts` |
| 新建 | `src/phaser/input/InputHandler.ts` |
| 改造 | `src/phaser/scenes/GameScene.ts`（只保留渲染） |
| 删除 | `src/game/GameState.ts` |
| 删除 | `src/game/types.ts` |
| 修改 | `package.json`（加 vitest） |

---

## Task 1: 安装 Vitest 并配置

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`

- [ ] **Step 1: 安装 vitest**

```bash
npm install -D vitest
```

预期输出：`added N packages`

- [ ] **Step 2: 创建 vitest.config.ts**

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@game': '/src/game',
      '@phaser': '/src/phaser',
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
```

- [ ] **Step 3: 在 package.json 中添加 test 脚本**

在 `"scripts"` 中加入：
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 4: 验证 vitest 可运行**

创建临时文件 `tests/smoke.test.ts`：
```typescript
import { describe, it, expect } from 'vitest'
describe('smoke', () => {
  it('passes', () => expect(1 + 1).toBe(2))
})
```

运行：
```bash
npm test
```

预期：`✓ tests/smoke.test.ts (1)`

- [ ] **Step 5: 删除临时文件**

```bash
rm tests/smoke.test.ts
```

- [ ] **Step 6: 提交**

```bash
git add vitest.config.ts package.json package-lock.json
git commit -m "chore: add vitest for unit testing"
```

---

## Task 2: 拆分 types.ts → types/ 目录

**Files:**
- Create: `src/game/types/entities.ts`
- Create: `src/game/types/systems.ts`
- Create: `src/game/types/world.ts`
- Create: `src/game/types/index.ts`
- Delete: `src/game/types.ts`

- [ ] **Step 1: 创建 src/game/types/entities.ts**

```typescript
// src/game/types/entities.ts

export type TurretType = 'FireRabbit' | 'LightningDeer'
export type TurretState = 'overloaded' | 'cooling'

export interface TurretData {
  id: string
  type: TurretType
  state: TurretState
  cooldownMs: number
  cooldownElapsedMs: number
  x: number
  y: number
  level: number
  autoSkillCooldownMs: number
  autoSkillElapsedMs: number
}

export type EnemyType = 'Normal' | 'Fast' | 'Tank'

export interface EnemyData {
  id: string
  type: EnemyType
  hp: number
  maxHp: number
  speed: number
  x: number
  y: number
  angle: number
  reward: number
}

export type SkillType = 'FireBall' | 'Lightning' | 'FusionOverloadBlast'

export interface BulletData {
  id: string
  skillType: SkillType
  x: number
  y: number
  vx: number
  vy: number
  damage: number
  piercing: boolean
  hitTargets: Set<string>
  lifeMs: number
}

export interface CoreData {
  hp: number
  maxHp: number
  x: number
  y: number
  radius: number
}

export interface BarrierData {
  id: string
  x: number
  y: number
  angle: number
  hp: number
  maxHp: number
}

export interface SlowFieldData {
  id: string
  x: number
  y: number
  radius: number
  slowFactor: number
}
```

- [ ] **Step 2: 创建 src/game/types/systems.ts**

```typescript
// src/game/types/systems.ts
import type { EnemyType, SkillType } from './entities'

export interface ChainData {
  turretIds: string[]
  active: boolean
}

export interface FusionResult {
  skillType: SkillType
  damage: number
  aoeRadius: number
  chainCount: number
  description: string
}

export type PlayStyle = 'Attack' | 'Defense' | 'Idle'

export type UpgradeType =
  | 'TurretDamage'
  | 'TurretCooldown'
  | 'TurretAutoSkill'
  | 'CoreShield'
  | 'CoreMaxHp'
  | 'WallBarrier'
  | 'SlowField'
  | 'Thorns'
  | 'AutoLink'
  | 'OfflineIncome'

export interface UpgradeOption {
  id: string
  type: UpgradeType
  name: string
  description: string
  cost: number
  level: number
  maxLevel: number
  style: PlayStyle
}

export interface PlayerBuild {
  coins: number
  upgrades: Map<UpgradeType, number>
  style: PlayStyle
  autoLinkEnabled: boolean
}

export interface WaveConfig {
  waveNumber: number
  enemies: Array<{ type: EnemyType; count: number; intervalMs: number }>
  rewardCoins: number
}
```

- [ ] **Step 3: 创建 src/game/types/world.ts**

```typescript
// src/game/types/world.ts
import type {
  TurretData, EnemyData, BulletData, CoreData,
  BarrierData, SlowFieldData,
} from './entities'
import type { ChainData, PlayerBuild } from './systems'

/** System 通过此接口操作世界数据，避免与 World 类循环依赖 */
export interface WorldData {
  turrets: TurretData[]
  enemies: EnemyData[]
  bullets: BulletData[]
  core: CoreData
  chain: ChainData
  barriers: BarrierData[]
  slowFields: SlowFieldData[]
  build: PlayerBuild
  timeScale: number
}

/** 渲染层只读快照，编译期防止渲染层修改游戏数据 */
export interface GameSnapshot {
  readonly turrets: ReadonlyArray<Readonly<TurretData>>
  readonly enemies: ReadonlyArray<Readonly<EnemyData>>
  readonly bullets: ReadonlyArray<Readonly<BulletData>>
  readonly core: Readonly<CoreData>
  readonly chain: Readonly<ChainData>
  readonly barriers: ReadonlyArray<Readonly<BarrierData>>
  readonly slowFields: ReadonlyArray<Readonly<SlowFieldData>>
  readonly wave: number
  readonly coins: number
  readonly timeScale: number
  readonly gameOver: boolean
}
```

- [ ] **Step 4: 创建 src/game/types/index.ts**

```typescript
// src/game/types/index.ts
export * from './entities'
export * from './systems'
export * from './world'
```

- [ ] **Step 5: 删除旧 types.ts**

```bash
rm src/game/types.ts
```

- [ ] **Step 6: 验证编译**

```bash
npx tsc --noEmit 2>&1
```

预期：有 import 错误（各文件还在 import 旧路径），下一步修复。

- [ ] **Step 7: 修复所有受影响文件的 import 路径**

所有 `from '@game/types'` 保持不变——因为 `src/game/types/index.ts` 已 re-export 所有类型，路径别名 `@game/types` 会自动解析到 `index.ts`。

唯一需要修改的是 `src/game/entities/` 和 `src/game/systems/` 中如有直接 `import type { GameSnapshot }` 的引用，改为 `from '@game/types'`。

运行验证：
```bash
npx tsc --noEmit 2>&1
```

预期：零报错。

- [ ] **Step 8: 提交**

```bash
git add src/game/types/ && git rm src/game/types.ts
git commit -m "refactor: split types.ts into types/ directory with Readonly GameSnapshot"
```

---

## Task 3: 创建测试辅助函数

**Files:**
- Create: `tests/helpers.ts`

- [ ] **Step 1: 创建 tests/helpers.ts**

```typescript
// tests/helpers.ts
import { WorldData, TurretData, EnemyData, BulletData } from '@game/types'
import { createCore } from '@game/entities/Core'
import { createTurret } from '@game/entities/Turret'
import { createPlayerBuild } from '@game/systems/GrowthSystem'

export function makeTestWorld(): WorldData {
  return {
    turrets: [
      createTurret('FireRabbit', 0, 6),
      createTurret('FireRabbit', 1, 6),
      createTurret('FireRabbit', 2, 6),
      createTurret('LightningDeer', 3, 6),
      createTurret('LightningDeer', 4, 6),
      createTurret('LightningDeer', 5, 6),
    ],
    enemies: [],
    bullets: [],
    core: createCore(),
    chain: { turretIds: [], active: false },
    barriers: [],
    slowFields: [],
    build: createPlayerBuild(),
    timeScale: 1,
  }
}

export function makeEnemy(overrides: Partial<EnemyData> = {}): EnemyData {
  return {
    id: `enemy_test_${Math.random().toString(36).slice(2)}`,
    type: 'Normal',
    hp: 30,
    maxHp: 30,
    speed: 55,
    x: 0,
    y: 0,
    angle: 0,
    reward: 5,
    ...overrides,
  }
}

export function makeBullet(overrides: Partial<BulletData> = {}): BulletData {
  return {
    id: `bullet_test_${Math.random().toString(36).slice(2)}`,
    skillType: 'FireBall',
    x: 0,
    y: 0,
    vx: 1,
    vy: 0,
    damage: 10,
    piercing: false,
    hitTargets: new Set(),
    lifeMs: 2500,
    ...overrides,
  }
}

export function makeTurret(overrides: Partial<TurretData> = {}): TurretData {
  return {
    ...createTurret('FireRabbit', 0, 6),
    ...overrides,
  }
}
```

- [ ] **Step 2: 验证 helpers 可导入**

```bash
npm test -- --reporter=verbose 2>&1 | head -5
```

预期：无报错（即使没有测试文件也应正常退出）

---

## Task 4: CombatSystem

**Files:**
- Create: `tests/game/systems/CombatSystem.test.ts`
- Create: `src/game/systems/CombatSystem.ts`

- [ ] **Step 1: 创建失败测试**

```typescript
// tests/game/systems/CombatSystem.test.ts
import { describe, it, expect, beforeEach } from 'vitest'
import { CombatSystem } from '@game/systems/CombatSystem'
import { makeTestWorld, makeEnemy, makeBullet } from '../../helpers'
import {
  TURRET_ATTACK_INTERVAL_MS, TURRET_ATTACK_RANGE,
  CORE_X, CORE_Y, CORE_RADIUS,
} from '@game/constants'
import { WorldData } from '@game/types'

describe('CombatSystem', () => {
  let world: WorldData
  let combat: CombatSystem

  beforeEach(() => {
    world = makeTestWorld()
    combat = new CombatSystem(world)
  })

  it('fires bullet when enemy is in range after attack interval', () => {
    // turrets[0] is at approximately (195, 312) — place enemy nearby
    const t = world.turrets[0]
    world.enemies = [makeEnemy({ x: t.x + 20, y: t.y, hp: 30 })]
    combat.update(TURRET_ATTACK_INTERVAL_MS + 1)
    expect(world.bullets.length).toBeGreaterThan(0)
  })

  it('does not fire when no enemy is in range', () => {
    world.enemies = [makeEnemy({ x: -500, y: -500 })]
    combat.update(TURRET_ATTACK_INTERVAL_MS + 1)
    expect(world.bullets).toHaveLength(0)
  })

  it('does not fire before attack interval elapses', () => {
    const t = world.turrets[0]
    world.enemies = [makeEnemy({ x: t.x + 20, y: t.y })]
    combat.update(TURRET_ATTACK_INTERVAL_MS - 1)
    expect(world.bullets).toHaveLength(0)
  })

  it('damages enemy when bullet hits', () => {
    const enemy = makeEnemy({ x: 200, y: 200, hp: 30 })
    world.enemies = [enemy]
    world.bullets = [makeBullet({ x: 200, y: 200, damage: 10 })]
    combat.update(0)
    expect(enemy.hp).toBe(20)
  })

  it('removes enemy from world when hp reaches 0', () => {
    world.enemies = [makeEnemy({ hp: 0 })]
    combat.update(0)
    expect(world.enemies).toHaveLength(0)
  })

  it('adds enemy reward coins when enemy dies', () => {
    world.enemies = [makeEnemy({ hp: 0, reward: 7 })]
    const before = world.build.coins
    combat.update(0)
    expect(world.build.coins).toBe(before + 7)
  })

  it('damages core when enemy reaches it and removes the enemy', () => {
    world.enemies = [makeEnemy({ x: CORE_X, y: CORE_Y, hp: 30 })]
    const hpBefore = world.core.hp
    combat.update(0)
    expect(world.core.hp).toBeLessThan(hpBefore)
    expect(world.enemies).toHaveLength(0)
  })

  it('removes expired bullets', () => {
    world.bullets = [makeBullet({ lifeMs: -1 })]
    combat.update(0)
    expect(world.bullets).toHaveLength(0)
  })

  it('FireRabbit fires FireBall bullets', () => {
    world.turrets = [world.turrets[0]] // FireRabbit only
    const t = world.turrets[0]
    world.enemies = [makeEnemy({ x: t.x + 20, y: t.y })]
    combat.update(TURRET_ATTACK_INTERVAL_MS + 1)
    expect(world.bullets[0].skillType).toBe('FireBall')
  })

  it('LightningDeer fires Lightning bullets', () => {
    world.turrets = [world.turrets[3]] // LightningDeer
    const t = world.turrets[0]
    world.enemies = [makeEnemy({ x: t.x + 20, y: t.y })]
    combat.update(TURRET_ATTACK_INTERVAL_MS + 1)
    expect(world.bullets[0].skillType).toBe('Lightning')
  })
})
```

- [ ] **Step 2: 验证测试失败**

```bash
npm test -- tests/game/systems/CombatSystem.test.ts 2>&1 | tail -5
```

预期：`Cannot find module '@game/systems/CombatSystem'`

- [ ] **Step 3: 实现 CombatSystem.ts**

```typescript
// src/game/systems/CombatSystem.ts
import { WorldData } from '@game/types'
import { createBullet, updateBullet, isBulletExpired } from '@game/entities/Bullet'
import { updateTurret } from '@game/entities/Turret'
import { damageEnemy, isEnemyDead, distanceToCore } from '@game/entities/Enemy'
import { damageCore } from '@game/entities/Core'
import { addCoins, damageMultiplier } from '@game/systems/GrowthSystem'
import {
  TURRET_ATTACK_INTERVAL_MS, TURRET_ATTACK_RANGE,
  CORE_RADIUS, SLOW_FIELD_FACTOR,
} from '@game/constants'

const ENEMY_CORE_DAMAGE = 10

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2)
}

export class CombatSystem {
  private attackTimers = new Map<string, number>()

  constructor(private w: WorldData) {}

  update(deltaMs: number): void {
    this.updateTurretAttacks(deltaMs)
    this.updateBulletPositions(deltaMs)
    this.checkBulletEnemyCollisions()
    this.checkEnemyCoreCollisions()
    this.checkEnemyBarrierCollisions()
    this.cleanup()
  }

  private updateTurretAttacks(deltaMs: number): void {
    for (const turret of this.w.turrets) {
      updateTurret(turret, deltaMs)

      const elapsed = (this.attackTimers.get(turret.id) ?? 0) + deltaMs
      if (elapsed < TURRET_ATTACK_INTERVAL_MS) {
        this.attackTimers.set(turret.id, elapsed)
        continue
      }
      this.attackTimers.set(turret.id, 0)

      const target = this.w.enemies
        .filter(e => dist(e.x, e.y, turret.x, turret.y) <= TURRET_ATTACK_RANGE)
        .sort((a, b) =>
          dist(a.x, a.y, turret.x, turret.y) - dist(b.x, b.y, turret.x, turret.y),
        )[0]

      if (!target) continue

      const skillType = turret.type === 'FireRabbit' ? 'FireBall' : 'Lightning'
      const dmgMult = damageMultiplier(this.w.build)
      this.w.bullets.push(
        createBullet(skillType, turret.x, turret.y, target.x, target.y, dmgMult),
      )
    }
  }

  private updateBulletPositions(deltaMs: number): void {
    for (const b of this.w.bullets) {
      updateBullet(b, deltaMs, this.w.timeScale)
    }
  }

  private checkBulletEnemyCollisions(): void {
    for (const bullet of this.w.bullets) {
      for (const enemy of this.w.enemies) {
        if (bullet.hitTargets.has(enemy.id)) continue
        if (dist(bullet.x, bullet.y, enemy.x, enemy.y) <= 18) {
          damageEnemy(enemy, bullet.damage)
          bullet.hitTargets.add(enemy.id)
          if (!bullet.piercing) bullet.lifeMs = 0
        }
      }
    }
  }

  private checkEnemyCoreCollisions(): void {
    for (const enemy of this.w.enemies) {
      if (distanceToCore(enemy) <= CORE_RADIUS + 12) {
        damageCore(this.w.core, ENEMY_CORE_DAMAGE)
        enemy.hp = 0
      }
    }
  }

  private checkEnemyBarrierCollisions(): void {
    for (const enemy of this.w.enemies) {
      for (const barrier of this.w.barriers) {
        if (dist(enemy.x, enemy.y, barrier.x, barrier.y) <= 20) {
          enemy.hp = 0
          barrier.hp -= 20
        }
      }
    }
  }

  private cleanup(): void {
    const dead = this.w.enemies.filter(isEnemyDead)
    for (const e of dead) addCoins(this.w.build, e.reward)
    this.w.enemies = this.w.enemies.filter(e => !isEnemyDead(e))
    this.w.bullets = this.w.bullets.filter(b => !isBulletExpired(b))
    this.w.barriers = this.w.barriers.filter(b => b.hp > 0)
  }
}
```

- [ ] **Step 4: 运行测试，确认全部通过**

```bash
npm test -- tests/game/systems/CombatSystem.test.ts 2>&1
```

预期：`10 passed`

- [ ] **Step 5: 提交**

```bash
git add src/game/systems/CombatSystem.ts tests/game/systems/CombatSystem.test.ts tests/helpers.ts
git commit -m "feat: add CombatSystem extracted from GameState"
```

---

## Task 5: ChainSystem

**Files:**
- Create: `tests/game/systems/ChainSystem.test.ts`
- Create: `src/game/systems/ChainSystem.ts`

- [ ] **Step 1: 创建失败测试**

```typescript
// tests/game/systems/ChainSystem.test.ts
import { describe, it, expect, beforeEach } from 'vitest'
import { ChainSystem } from '@game/systems/ChainSystem'
import { makeTestWorld, makeEnemy } from '../../helpers'
import { TIME_SCALE_BULLET_TIME, TIME_SCALE_NORMAL, TURRET_COOLDOWN_MS } from '@game/constants'
import { WorldData } from '@game/types'

describe('ChainSystem', () => {
  let world: WorldData
  let chain: ChainSystem

  beforeEach(() => {
    world = makeTestWorld()
    chain = new ChainSystem(world)
  })

  it('sets bullet time on beginChain', () => {
    chain.beginChain()
    expect(world.timeScale).toBe(TIME_SCALE_BULLET_TIME)
    expect(world.chain.active).toBe(true)
  })

  it('clears chain ids on beginChain', () => {
    world.chain.turretIds = ['stale']
    chain.beginChain()
    expect(world.chain.turretIds).toHaveLength(0)
  })

  it('adds overloaded turret to chain', () => {
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    expect(world.chain.turretIds).toContain(world.turrets[0].id)
  })

  it('does not add cooling turret to chain', () => {
    world.turrets[0].state = 'cooling'
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    expect(world.chain.turretIds).toHaveLength(0)
  })

  it('does not add same turret twice', () => {
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    chain.addToChain(world.turrets[0].id)
    expect(world.chain.turretIds).toHaveLength(1)
  })

  it('restores timeScale on releaseChain', () => {
    chain.beginChain()
    chain.releaseChain()
    expect(world.timeScale).toBe(TIME_SCALE_NORMAL)
    expect(world.chain.active).toBe(false)
  })

  it('puts chained turrets into cooling state after release', () => {
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    chain.addToChain(world.turrets[1].id)
    chain.releaseChain()
    expect(world.turrets[0].state).toBe('cooling')
    expect(world.turrets[1].state).toBe('cooling')
  })

  it('unchained turrets stay overloaded after release', () => {
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    chain.releaseChain()
    expect(world.turrets[1].state).toBe('overloaded')
  })

  it('does nothing on releaseChain if not active', () => {
    expect(() => chain.releaseChain()).not.toThrow()
    expect(world.timeScale).toBe(TIME_SCALE_NORMAL)
  })

  it('generates bullet when chain is released with enemies present', () => {
    world.enemies = [makeEnemy({ x: 200, y: 200 })]
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    chain.addToChain(world.turrets[1].id)
    chain.releaseChain()
    expect(world.bullets.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: 验证测试失败**

```bash
npm test -- tests/game/systems/ChainSystem.test.ts 2>&1 | tail -3
```

预期：`Cannot find module '@game/systems/ChainSystem'`

- [ ] **Step 3: 实现 ChainSystem.ts**

```typescript
// src/game/systems/ChainSystem.ts
import { WorldData } from '@game/types'
import { startCooldown } from '@game/entities/Turret'
import { resolveFusion } from '@game/systems/FusionRules'
import { executeFusion } from '@game/systems/SkillSystem'
import { damageMultiplier, cooldownMultiplier } from '@game/systems/GrowthSystem'
import { TIME_SCALE_NORMAL, TIME_SCALE_BULLET_TIME, TURRET_COOLDOWN_MS } from '@game/constants'

export class ChainSystem {
  constructor(private w: WorldData) {}

  beginChain(): void {
    if ((this.w as { gameOver?: boolean }).gameOver) return
    this.w.chain.active = true
    this.w.chain.turretIds = []
    this.w.timeScale = TIME_SCALE_BULLET_TIME
  }

  addToChain(turretId: string): void {
    if (!this.w.chain.active) return
    if (this.w.chain.turretIds.includes(turretId)) return
    const turret = this.w.turrets.find(t => t.id === turretId)
    if (!turret || turret.state !== 'overloaded') return
    this.w.chain.turretIds.push(turretId)
  }

  releaseChain(): void {
    if (!this.w.chain.active) return
    this.w.chain.active = false
    this.w.timeScale = TIME_SCALE_NORMAL

    const participants = this.w.turrets.filter(t =>
      this.w.chain.turretIds.includes(t.id),
    )
    if (participants.length === 0) return

    if (this.w.enemies.length > 0) {
      const fusion = resolveFusion(participants.map(t => t.type))
      const dmgMult = damageMultiplier(this.w.build)
      executeFusion(fusion, participants, this.w.enemies, this.w.bullets, dmgMult)
    }

    const cdMult = cooldownMultiplier(this.w.build)
    for (const t of participants) {
      t.cooldownMs = TURRET_COOLDOWN_MS * cdMult
      startCooldown(t)
    }

    this.w.chain.turretIds = []
  }
}
```

- [ ] **Step 4: 验证测试全部通过**

```bash
npm test -- tests/game/systems/ChainSystem.test.ts 2>&1
```

预期：`10 passed`

- [ ] **Step 5: 提交**

```bash
git add src/game/systems/ChainSystem.ts tests/game/systems/ChainSystem.test.ts
git commit -m "feat: add ChainSystem extracted from GameState"
```

---

## Task 6: DeploySystem

**Files:**
- Create: `tests/game/systems/DeploySystem.test.ts`
- Create: `src/game/systems/DeploySystem.ts`

- [ ] **Step 1: 创建失败测试**

```typescript
// tests/game/systems/DeploySystem.test.ts
import { describe, it, expect, beforeEach } from 'vitest'
import { DeploySystem } from '@game/systems/DeploySystem'
import { makeTestWorld } from '../../helpers'
import { WorldData } from '@game/types'

describe('DeploySystem', () => {
  let world: WorldData
  let deploy: DeploySystem

  beforeEach(() => {
    world = makeTestWorld()
    world.turrets = []
    deploy = new DeploySystem(world)
  })

  it('getValidSlots returns positions when turrets < 6', () => {
    const slots = deploy.getValidSlots()
    expect(slots.length).toBeGreaterThan(0)
  })

  it('getValidSlots returns empty when all 6 slots filled', () => {
    deploy.initDefaultTurrets()
    const slots = deploy.getValidSlots()
    expect(slots).toHaveLength(0)
  })

  it('canDeploy returns true for valid slot', () => {
    const slots = deploy.getValidSlots()
    expect(deploy.canDeploy('FireRabbit', slots[0].x, slots[0].y)).toBe(true)
  })

  it('canDeploy returns false when all slots are filled', () => {
    deploy.initDefaultTurrets()
    expect(deploy.canDeploy('FireRabbit', 0, 0)).toBe(false)
  })

  it('deploy creates turret and adds to world', () => {
    const slots = deploy.getValidSlots()
    const result = deploy.deploy('FireRabbit', slots[0].x, slots[0].y)
    expect(result).not.toBeNull()
    expect(world.turrets).toHaveLength(1)
    expect(world.turrets[0].type).toBe('FireRabbit')
  })

  it('deploy returns null when cannot deploy', () => {
    deploy.initDefaultTurrets()
    const result = deploy.deploy('FireRabbit', 0, 0)
    expect(result).toBeNull()
  })

  it('initDefaultTurrets places 6 turrets', () => {
    deploy.initDefaultTurrets()
    expect(world.turrets).toHaveLength(6)
  })

  it('initDefaultTurrets places 3 FireRabbit and 3 LightningDeer', () => {
    deploy.initDefaultTurrets()
    const fire = world.turrets.filter(t => t.type === 'FireRabbit').length
    const lightning = world.turrets.filter(t => t.type === 'LightningDeer').length
    expect(fire).toBe(3)
    expect(lightning).toBe(3)
  })
})
```

- [ ] **Step 2: 验证测试失败**

```bash
npm test -- tests/game/systems/DeploySystem.test.ts 2>&1 | tail -3
```

预期：`Cannot find module '@game/systems/DeploySystem'`

- [ ] **Step 3: 实现 DeploySystem.ts**

```typescript
// src/game/systems/DeploySystem.ts
import { WorldData, TurretType, TurretData } from '@game/types'
import { createTurret } from '@game/entities/Turret'
import { CORE_X, CORE_Y, TURRET_DEPLOY_RADIUS } from '@game/constants'

const MAX_TURRETS = 6
const DEFAULT_LAYOUT: TurretType[] = [
  'FireRabbit', 'FireRabbit', 'FireRabbit',
  'LightningDeer', 'LightningDeer', 'LightningDeer',
]

function slotPosition(index: number, total: number): { x: number; y: number } {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2
  return {
    x: CORE_X + Math.cos(angle) * TURRET_DEPLOY_RADIUS,
    y: CORE_Y + Math.sin(angle) * TURRET_DEPLOY_RADIUS,
  }
}

export class DeploySystem {
  constructor(private w: WorldData) {}

  /** 返回当前未被占用的部署槽位坐标 */
  getValidSlots(): Array<{ x: number; y: number }> {
    const occupied = this.w.turrets.length
    if (occupied >= MAX_TURRETS) return []
    const slots: Array<{ x: number; y: number }> = []
    for (let i = occupied; i < MAX_TURRETS; i++) {
      slots.push(slotPosition(i, MAX_TURRETS))
    }
    return slots
  }

  canDeploy(_type: TurretType, _x: number, _y: number): boolean {
    return this.w.turrets.length < MAX_TURRETS
  }

  deploy(type: TurretType, x: number, y: number): TurretData | null {
    if (!this.canDeploy(type, x, y)) return null
    const index = this.w.turrets.length
    const turret = createTurret(type, index, MAX_TURRETS)
    turret.x = x
    turret.y = y
    this.w.turrets.push(turret)
    return turret
  }

  recallTurret(id: string): void {
    this.w.turrets = this.w.turrets.filter(t => t.id !== id)
  }

  /** 开局默认布置 6 只炮塔（与原 GameState 行为一致） */
  initDefaultTurrets(): void {
    this.w.turrets = []
    for (let i = 0; i < MAX_TURRETS; i++) {
      this.w.turrets.push(createTurret(DEFAULT_LAYOUT[i], i, MAX_TURRETS))
    }
  }

  /** 能量恢复计时（资源模型待成长系统阶段实现） */
  update(_deltaMs: number): void {
    // 占位，后续在此实现能量条恢复逻辑
  }
}
```

- [ ] **Step 4: 验证测试全部通过**

```bash
npm test -- tests/game/systems/DeploySystem.test.ts 2>&1
```

预期：`8 passed`

- [ ] **Step 5: 提交**

```bash
git add src/game/systems/DeploySystem.ts tests/game/systems/DeploySystem.test.ts
git commit -m "feat: add DeploySystem with default turret placement"
```

---

## Task 7: IdleSystem

**Files:**
- Create: `tests/game/systems/IdleSystem.test.ts`
- Create: `src/game/systems/IdleSystem.ts`

- [ ] **Step 1: 创建失败测试**

```typescript
// tests/game/systems/IdleSystem.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { IdleSystem } from '@game/systems/IdleSystem'
import { ChainSystem } from '@game/systems/ChainSystem'
import { makeTestWorld, makeEnemy } from '../../helpers'
import { IDLE_COIN_PER_SEC } from '@game/constants'
import { WorldData } from '@game/types'

describe('IdleSystem', () => {
  let world: WorldData
  let chainSystem: ChainSystem
  let idle: IdleSystem

  beforeEach(() => {
    world = makeTestWorld()
    chainSystem = new ChainSystem(world)
    idle = new IdleSystem(world, chainSystem)
  })

  it('does not accumulate coins when OfflineIncome not unlocked', () => {
    const before = world.build.coins
    idle.update(1000)
    expect(world.build.coins).toBe(before)
  })

  it('accumulates idle coins when OfflineIncome is unlocked', () => {
    world.build.upgrades.set('OfflineIncome', 1)
    const before = world.build.coins
    idle.update(1000) // 1 second → IDLE_COIN_PER_SEC coins
    expect(world.build.coins).toBeGreaterThanOrEqual(before + IDLE_COIN_PER_SEC)
  })

  it('does not trigger auto-link when autoLinkEnabled is false', () => {
    world.build.autoLinkEnabled = false
    world.enemies = [makeEnemy({ x: 200, y: 200 })]
    const before = world.bullets.length
    idle.update(0)
    expect(world.chain.active).toBe(false)
    expect(world.bullets.length).toBe(before)
  })

  it('triggers auto-link when autoLinkEnabled and 2+ overloaded turrets', () => {
    world.build.autoLinkEnabled = true
    world.enemies = [makeEnemy({ x: 200, y: 200 })]
    // all 6 turrets overloaded by default
    idle.update(0)
    // After auto-link, turrets should be in cooling state
    const cooling = world.turrets.filter(t => t.state === 'cooling').length
    expect(cooling).toBeGreaterThan(0)
  })

  it('does not trigger auto-link when fewer than 2 turrets overloaded', () => {
    world.build.autoLinkEnabled = true
    world.turrets.forEach(t => { t.state = 'cooling' })
    world.turrets[0].state = 'overloaded' // only 1
    idle.update(0)
    expect(world.chain.active).toBe(false)
  })

  it('does not fire auto-skill when TurretAutoSkill not unlocked', () => {
    idle.update(99999)
    expect(world.bullets).toHaveLength(0)
  })

  it('fires auto-skill when TurretAutoSkill unlocked and cooldown elapsed', () => {
    world.build.upgrades.set('TurretAutoSkill', 1)
    world.enemies = [makeEnemy({ x: 200, y: 200 })]
    const { TURRET_AUTO_SKILL_INTERVAL_MS } = await import('@game/constants')
    idle.update(TURRET_AUTO_SKILL_INTERVAL_MS + 1)
    expect(world.bullets.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 2: 验证测试失败**

```bash
npm test -- tests/game/systems/IdleSystem.test.ts 2>&1 | tail -3
```

预期：`Cannot find module '@game/systems/IdleSystem'`

- [ ] **Step 3: 实现 IdleSystem.ts**

```typescript
// src/game/systems/IdleSystem.ts
import { WorldData } from '@game/types'
import { ChainSystem } from '@game/systems/ChainSystem'
import { getUpgradeLevel } from '@game/systems/GrowthSystem'
import { addCoins } from '@game/systems/GrowthSystem'
import { isAutoSkillReady, resetAutoSkill, updateTurret } from '@game/entities/Turret'
import { createBullet } from '@game/entities/Bullet'
import { IDLE_COIN_PER_SEC } from '@game/constants'

export class IdleSystem {
  private idleCoinAccum = 0

  constructor(
    private w: WorldData,
    private chainSystem: ChainSystem,
  ) {}

  update(deltaMs: number): void {
    this.accumulateIdleCoins(deltaMs)
    this.tryAutoLink()
    this.tryAutoSkills()
  }

  private accumulateIdleCoins(deltaMs: number): void {
    if (getUpgradeLevel(this.w.build, 'OfflineIncome') === 0) return
    this.idleCoinAccum += (deltaMs / 1000) * IDLE_COIN_PER_SEC
    if (this.idleCoinAccum >= 1) {
      const earned = Math.floor(this.idleCoinAccum)
      addCoins(this.w.build, earned)
      this.idleCoinAccum -= earned
    }
  }

  private tryAutoLink(): void {
    if (!this.w.build.autoLinkEnabled) return
    if (this.w.chain.active) return
    const overloaded = this.w.turrets.filter(t => t.state === 'overloaded')
    if (overloaded.length < 2) return
    this.chainSystem.beginChain()
    for (const t of overloaded) this.chainSystem.addToChain(t.id)
    this.chainSystem.releaseChain()
  }

  private tryAutoSkills(): void {
    if (getUpgradeLevel(this.w.build, 'TurretAutoSkill') === 0) return
    for (const t of this.w.turrets) {
      updateTurret(t, 0)
      if (isAutoSkillReady(t)) {
        resetAutoSkill(t)
        const target = this.w.enemies[0]
        if (!target) continue
        const skillType = t.type === 'FireRabbit' ? 'FireBall' : 'Lightning'
        this.w.bullets.push(
          createBullet(skillType, t.x, t.y, target.x, target.y, 0.5),
        )
      }
    }
  }
}
```

- [ ] **Step 4: 修复 test 中的 dynamic import**

测试中 `await import('@game/constants')` 这种写法在 vitest 应改为顶部静态 import。修改 `IdleSystem.test.ts` 的最后一个 test：

```typescript
import { IDLE_COIN_PER_SEC, TURRET_AUTO_SKILL_INTERVAL_MS } from '@game/constants'

// ... 其他 test 不变 ...

  it('fires auto-skill when TurretAutoSkill unlocked and cooldown elapsed', () => {
    world.build.upgrades.set('TurretAutoSkill', 1)
    world.enemies = [makeEnemy({ x: 200, y: 200 })]
    idle.update(TURRET_AUTO_SKILL_INTERVAL_MS + 1)
    expect(world.bullets.length).toBeGreaterThan(0)
  })
```

同时删除 import 行中的 `await import`，在文件顶部加入：
```typescript
import { IDLE_COIN_PER_SEC, TURRET_AUTO_SKILL_INTERVAL_MS } from '@game/constants'
```

- [ ] **Step 5: 验证测试全部通过**

```bash
npm test -- tests/game/systems/IdleSystem.test.ts 2>&1
```

预期：`7 passed`

- [ ] **Step 6: 提交**

```bash
git add src/game/systems/IdleSystem.ts tests/game/systems/IdleSystem.test.ts
git commit -m "feat: add IdleSystem extracted from GameState"
```

---

## Task 8: 重构 GameState → World

**Files:**
- Create: `src/game/World.ts`
- Delete: `src/game/GameState.ts`

- [ ] **Step 1: 创建 src/game/World.ts**

```typescript
// src/game/World.ts
import {
  TurretData, EnemyData, BulletData, CoreData,
  ChainData, BarrierData, SlowFieldData, PlayerBuild,
  GameSnapshot, WorldData,
} from '@game/types'
import { createCore, isCoreAlive } from '@game/entities/Core'
import { createEnemy } from '@game/entities/Enemy'
import { addCoins } from '@game/systems/GrowthSystem'
import { WaveManager } from '@game/systems/WaveManager'
import { CombatSystem } from '@game/systems/CombatSystem'
import { ChainSystem } from '@game/systems/ChainSystem'
import { DeploySystem } from '@game/systems/DeploySystem'
import { IdleSystem } from '@game/systems/IdleSystem'
import { createPlayerBuild } from '@game/systems/GrowthSystem'
import { TIME_SCALE_NORMAL } from '@game/constants'

export class World implements WorldData {
  turrets: TurretData[] = []
  enemies: EnemyData[] = []
  bullets: BulletData[] = []
  core: CoreData = createCore()
  chain: ChainData = { turretIds: [], active: false }
  barriers: BarrierData[] = []
  slowFields: SlowFieldData[] = []
  build: PlayerBuild = createPlayerBuild()
  timeScale = TIME_SCALE_NORMAL

  readonly waveManager: WaveManager
  readonly chainSystem: ChainSystem
  private readonly combatSystem: CombatSystem
  private readonly deploySystem: DeploySystem
  private readonly idleSystem: IdleSystem
  private gameOver = false

  constructor() {
    this.waveManager = new WaveManager()
    this.combatSystem = new CombatSystem(this)
    this.chainSystem = new ChainSystem(this)
    this.deploySystem = new DeploySystem(this)
    this.idleSystem = new IdleSystem(this, this.chainSystem)

    this.waveManager.onSpawnEnemy = (type) => {
      this.enemies.push(createEnemy(type))
    }
    this.waveManager.onWaveEnd = () => {
      addCoins(this.build, this.waveManager.currentWave() * 10)
    }

    this.deploySystem.initDefaultTurrets()
    this.waveManager.forceStartFirst()
  }

  update(deltaMs: number): void {
    if (this.gameOver) return
    this.waveManager.update(deltaMs)
    this.combatSystem.update(deltaMs)
    this.idleSystem.update(deltaMs)
    this.deploySystem.update(deltaMs)
    if (!isCoreAlive(this.core)) this.gameOver = true
  }

  isGameOver(): boolean { return this.gameOver }

  snapshot(): GameSnapshot {
    return {
      turrets: this.turrets,
      enemies: this.enemies,
      bullets: this.bullets,
      core: this.core,
      chain: this.chain,
      barriers: this.barriers,
      slowFields: this.slowFields,
      wave: this.waveManager.currentWave(),
      coins: this.build.coins,
      timeScale: this.timeScale,
      gameOver: this.gameOver,
    }
  }
}
```

- [ ] **Step 2: 删除 GameState.ts**

```bash
rm src/game/GameState.ts
```

- [ ] **Step 3: 验证编译（会有 GameScene 报错，下一 task 修）**

```bash
npx tsc --noEmit 2>&1
```

预期：只剩 `GameScene.ts` 找不到 `GameState` 的错误。

- [ ] **Step 4: 运行所有测试确认无回归**

```bash
npm test 2>&1
```

预期：所有测试继续通过。

- [ ] **Step 5: 提交**

```bash
git add src/game/World.ts && git rm src/game/GameState.ts
git commit -m "refactor: replace GameState god class with World coordinator"
```

---

## Task 9: InputHandler + 瘦身 GameScene

**Files:**
- Create: `src/phaser/input/InputHandler.ts`
- Modify: `src/phaser/scenes/GameScene.ts`

- [ ] **Step 1: 创建 InputHandler.ts**

```typescript
// src/phaser/input/InputHandler.ts
import Phaser from 'phaser'
import { ChainSystem } from '@game/systems/ChainSystem'
import { WorldData } from '@game/types'

export class InputHandler {
  private pointerDown = false

  constructor(
    private scene: Phaser.Scene,
    private world: WorldData,
    private chainSystem: ChainSystem,
  ) {}

  register(): void {
    this.scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointerDown = true
      this.chainSystem.beginChain()
      this.tryAddTurretAt(p.x, p.y)
    })

    this.scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.pointerDown) return
      this.tryAddTurretAt(p.x, p.y)
    })

    this.scene.input.on('pointerup', () => {
      this.pointerDown = false
      this.chainSystem.releaseChain()
    })
  }

  destroy(): void {
    this.scene.input.off('pointerdown')
    this.scene.input.off('pointermove')
    this.scene.input.off('pointerup')
  }

  private tryAddTurretAt(px: number, py: number): void {
    for (const t of this.world.turrets) {
      if (t.state !== 'overloaded') continue
      const dx = t.x - px
      const dy = t.y - py
      if (Math.sqrt(dx * dx + dy * dy) <= 36) {
        this.chainSystem.addToChain(t.id)
      }
    }
  }
}
```

- [ ] **Step 2: 重写 GameScene.ts（只保留渲染）**

```typescript
// src/phaser/scenes/GameScene.ts
import Phaser from 'phaser'
import { World } from '@game/World'
import { TurretData, EnemyData, BulletData, GameSnapshot } from '@game/types'
import { COLOR, CANVAS_WIDTH, CANVAS_HEIGHT, CORE_RADIUS } from '@game/constants'
import { InputHandler } from '@phaser/input/InputHandler'

export class GameScene extends Phaser.Scene {
  private world!: World
  private inputHandler!: InputHandler
  private gfx!: Phaser.GameObjects.Graphics
  private hudWave!: Phaser.GameObjects.Text
  private hudCoins!: Phaser.GameObjects.Text
  private hudHp!: Phaser.GameObjects.Text
  private hudBulletTime!: Phaser.GameObjects.Text
  private kills = 0

  constructor() { super({ key: 'GameScene' }) }

  create(): void {
    this.world = new World()
    this.kills = 0

    this.inputHandler = new InputHandler(this, this.world, this.world.chainSystem)
    this.inputHandler.register()

    this.gfx = this.add.graphics()

    const textStyle = { fontSize: '15px', color: '#ffffff', fontFamily: 'sans-serif' }
    this.hudWave        = this.add.text(12, 12, '', textStyle)
    this.hudCoins       = this.add.text(12, 34, '', textStyle)
    this.hudHp          = this.add.text(12, 56, '', textStyle)
    this.hudBulletTime  = this.add.text(CANVAS_WIDTH / 2, 28, '◉ 子弹时刻', {
      fontSize: '18px', color: '#ffff00', fontFamily: 'sans-serif', fontStyle: 'bold',
    }).setOrigin(0.5).setVisible(false)

    this.world.waveManager.onWaveEnd = () => {
      const snap = this.world.snapshot()
      this.scene.launch('ShopScene', {
        build: this.world.build,
        wave: snap.wave,
        onClose: () => {},
      })
    }
  }

  update(_time: number, delta: number): void {
    const prevCount = this.world.enemies.length
    this.world.update(delta)
    this.kills += Math.max(0, prevCount - this.world.enemies.length)

    if (this.world.isGameOver()) {
      this.inputHandler.destroy()
      this.scene.start('ResultScene', {
        wave: this.world.snapshot().wave,
        kills: this.kills,
      })
      return
    }

    this.render()
    this.updateHud()
  }

  private render(): void {
    const g = this.gfx
    g.clear()
    const snap = this.world.snapshot()

    g.fillStyle(COLOR.BG)
    g.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

    for (const sf of snap.slowFields) {
      g.fillStyle(COLOR.SLOW_FIELD, 0.18)
      g.fillCircle(sf.x, sf.y, sf.radius)
      g.lineStyle(1, COLOR.SLOW_FIELD, 0.5)
      g.strokeCircle(sf.x, sf.y, sf.radius)
    }

    for (const b of snap.barriers) {
      g.fillStyle(COLOR.BARRIER)
      g.fillRect(b.x - 10, b.y - 20, 20, 40)
    }

    for (const e of snap.enemies) this.drawEnemy(g, e)
    for (const b of snap.bullets) this.drawBullet(g, b)

    if (snap.chain.active && snap.chain.turretIds.length > 1) {
      g.lineStyle(3, COLOR.CHAIN_LINE, 0.85)
      const pts = snap.chain.turretIds
        .map(id => snap.turrets.find(t => t.id === id))
        .filter((t): t is TurretData => t !== undefined)
      for (let i = 0; i < pts.length - 1; i++) {
        g.lineBetween(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y)
      }
    }

    this.drawCore(g, snap)
    for (const t of snap.turrets) {
      this.drawTurret(g, t, snap.chain.turretIds.includes(t.id))
    }
  }

  private drawCore(g: Phaser.GameObjects.Graphics, snap: GameSnapshot): void {
    const hpRatio = snap.core.hp / snap.core.maxHp
    const color = hpRatio > 0.4 ? COLOR.CORE : COLOR.CORE_DAMAGED
    g.fillStyle(color)
    g.fillCircle(snap.core.x, snap.core.y, CORE_RADIUS)
    g.fillStyle(0x333333)
    g.fillRect(snap.core.x - 30, snap.core.y + CORE_RADIUS + 8, 60, 6)
    g.fillStyle(color)
    g.fillRect(snap.core.x - 30, snap.core.y + CORE_RADIUS + 8, 60 * hpRatio, 6)
  }

  private drawTurret(
    g: Phaser.GameObjects.Graphics,
    t: TurretData,
    inChain: boolean,
  ): void {
    const base = t.type === 'FireRabbit' ? COLOR.TURRET_FIRE : COLOR.TURRET_LIGHTNING
    const overloaded = t.state === 'overloaded'
    if (overloaded) {
      g.fillStyle(base, 0.25)
      g.fillCircle(t.x, t.y, 32)
    }
    if (inChain) {
      g.lineStyle(3, 0xffffff, 0.9)
      g.strokeCircle(t.x, t.y, 24)
    }
    g.fillStyle(overloaded ? base : COLOR.TURRET_COOLING)
    g.fillCircle(t.x, t.y, 20)
    g.fillStyle(0xffffff, 0.8)
    if (t.type === 'FireRabbit') {
      g.fillTriangle(t.x, t.y - 8, t.x - 7, t.y + 6, t.x + 7, t.y + 6)
    } else {
      g.fillRect(t.x - 5, t.y - 5, 10, 10)
    }
    if (!overloaded) {
      const progress = t.cooldownElapsedMs / t.cooldownMs
      g.lineStyle(3, base, 0.7)
      g.beginPath()
      g.arc(t.x, t.y, 23, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress)
      g.strokePath()
    }
  }

  private drawEnemy(g: Phaser.GameObjects.Graphics, e: EnemyData): void {
    const colors = { Normal: COLOR.ENEMY_NORMAL, Fast: COLOR.ENEMY_FAST, Tank: COLOR.ENEMY_TANK }
    const radius = e.type === 'Tank' ? 16 : e.type === 'Fast' ? 10 : 13
    g.fillStyle(colors[e.type])
    g.fillCircle(e.x, e.y, radius)
    if (e.hp < e.maxHp) {
      const ratio = e.hp / e.maxHp
      g.fillStyle(0x333333)
      g.fillRect(e.x - radius, e.y - radius - 6, radius * 2, 4)
      g.fillStyle(0x44ff44)
      g.fillRect(e.x - radius, e.y - radius - 6, radius * 2 * ratio, 4)
    }
  }

  private drawBullet(g: Phaser.GameObjects.Graphics, b: BulletData): void {
    const colors = {
      FireBall: COLOR.BULLET_FIRE,
      Lightning: COLOR.BULLET_LIGHTNING,
      FusionOverloadBlast: COLOR.BULLET_FUSION,
    }
    g.fillStyle(colors[b.skillType])
    g.fillCircle(b.x, b.y, b.skillType === 'FusionOverloadBlast' ? 10 : 6)
  }

  private updateHud(): void {
    const snap = this.world.snapshot()
    this.hudWave.setText(`波次：${snap.wave}`)
    this.hudCoins.setText(`金币：${snap.coins}`)
    this.hudHp.setText(`核心：${snap.core.hp} / ${snap.core.maxHp}`)
    this.hudBulletTime.setVisible(snap.timeScale < 1)
  }
}
```

- [ ] **Step 3: 验证编译**

```bash
npx tsc --noEmit 2>&1
```

预期：零报错。

- [ ] **Step 4: 验证构建**

```bash
npx vite build 2>&1 | tail -5
```

预期：`✓ built in Ns`

- [ ] **Step 5: 运行全部测试**

```bash
npm test 2>&1
```

预期：所有测试通过。

- [ ] **Step 6: 提交**

```bash
git add src/phaser/input/InputHandler.ts src/phaser/scenes/GameScene.ts
git commit -m "refactor: extract InputHandler, slim GameScene to rendering only"
```

---

## Task 10: 最终验证

- [ ] **Step 1: 检查 World.ts 不含业务逻辑**

```bash
grep -n "dist\|damageEnemy\|damageCore\|hitTargets\|beginChain\|autoLink" src/game/World.ts
```

预期：无输出（这些逻辑应全在各 System 中）

- [ ] **Step 2: 检查 GameScene.ts 不含输入逻辑**

```bash
grep -n "pointerdown\|pointerup\|pointermove\|addToChain\|beginChain" src/phaser/scenes/GameScene.ts
```

预期：无输出（输入逻辑已在 InputHandler 中）

- [ ] **Step 3: 运行完整测试套件**

```bash
npm test 2>&1
```

预期：`XX passed`，零失败

- [ ] **Step 4: TypeScript 严格检查**

```bash
npx tsc --noEmit 2>&1
```

预期：零报错

- [ ] **Step 5: 生产构建**

```bash
npx vite build 2>&1 | tail -5
```

预期：`✓ built in Ns`，无编译错误

- [ ] **Step 6: 最终提交**

```bash
git add -A
git commit -m "chore: system registry refactor complete - all tests pass"
git push origin main
```

---

## 自查：Spec 覆盖检查

| Spec 要求 | 覆盖任务 |
|---|---|
| GameState 拆分为 World + Systems | Task 4-8 |
| snapshot() 返回 Readonly 类型 | Task 2（GameSnapshot 定义） |
| GameScene 只负责渲染 | Task 9 |
| InputHandler 从 GameScene 拆出 | Task 9 |
| DeploySystem 接口预留 | Task 6 |
| types.ts 按领域拆分 | Task 2 |
| CombatSystem（攻击+碰撞+清理） | Task 4 |
| ChainSystem（连线+子弹时刻） | Task 5 |
| IdleSystem（挂机+自动连线+自动技能） | Task 7 |
| tsc --noEmit 零报错 | Task 10 |
| vite build 成功 | Task 10 |
