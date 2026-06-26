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
    slowFactor: 1,
    slowRemainingMs: 0,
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
