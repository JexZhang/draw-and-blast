import { describe, it, expect, beforeEach } from 'vitest'
import { DeploySystem } from '@game/systems/DeploySystem'
import { makeTestWorld } from '../../helpers'
import { WorldData } from '@game/types'
import { recruitCost } from '@game/systems/GrowthSystem'
import { RECRUIT_BASE_COST } from '@game/constants'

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
})
