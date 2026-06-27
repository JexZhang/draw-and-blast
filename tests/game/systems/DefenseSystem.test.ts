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
