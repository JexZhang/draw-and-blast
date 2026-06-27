import { describe, it, expect, beforeEach } from 'vitest'
import { IdleSystem } from '@game/systems/IdleSystem'
import { ChainSystem } from '@game/systems/ChainSystem'
import { makeTestWorld, makeEnemy, makeTurret } from '../../helpers'
import { IDLE_COIN_PER_SEC, OFFLINE_COIN_CAP_SEC, TURRET_AUTO_SKILL_INTERVAL_MS } from '@game/constants'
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
    idle.update(0)
    expect(world.chain.active).toBe(false)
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
    idle.update(TURRET_AUTO_SKILL_INTERVAL_MS + 1)
    expect(world.bullets.length).toBeGreaterThan(0)
  })

  it('FrostPenguin auto-skill fires Frost (not Lightning)', () => {
    world.build.upgrades.set('TurretAutoSkill', 1)
    world.turrets = [makeTurret({ type: 'FrostPenguin' })]
    world.enemies = [makeEnemy({ x: 200, y: 200 })]
    idle.update(TURRET_AUTO_SKILL_INTERVAL_MS + 1)
    expect(world.bullets[0].skillType).toBe('Frost')
  })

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
})
