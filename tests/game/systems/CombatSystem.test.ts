import { describe, it, expect, beforeEach } from 'vitest'
import { CombatSystem } from '@game/systems/CombatSystem'
import { makeTestWorld, makeEnemy, makeBullet, makeTurret } from '../../helpers'
import {
  TURRET_ATTACK_INTERVAL_MS,
  CORE_X, CORE_Y,
  FROST_SLOW_FACTOR,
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
})
