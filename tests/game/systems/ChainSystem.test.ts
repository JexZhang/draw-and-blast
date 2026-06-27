import { describe, it, expect, beforeEach } from 'vitest'
import { ChainSystem } from '@game/systems/ChainSystem'
import { makeTestWorld, makeEnemy } from '../../helpers'
import { TIME_SCALE_BULLET_TIME, TIME_SCALE_NORMAL } from '@game/constants'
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

  it('grants core shield on chain release when CoreShield is owned', () => {
    world.build.upgrades.set('CoreShield', 1)
    world.core.shieldMax = 100
    world.core.shield = 0
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    chain.addToChain(world.turrets[1].id)
    chain.releaseChain()
    expect(world.core.shield).toBeGreaterThan(0)
  })

  // 联动护盾不要求场上有敌人：连线本身就是防御准备动作（参与炮塔会进冷却、护盾有上限，
  // 因此波间"空连"补盾是可接受的设计，不是 bug）。
  it('grants chain shield even with no enemies present', () => {
    world.build.upgrades.set('CoreShield', 2)
    world.core.shieldMax = 100
    world.core.shield = 0
    world.enemies = []
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    chain.releaseChain()
    expect(world.core.shield).toBeGreaterThan(0)
  })

  it('grants no chain shield when CoreShield is not owned', () => {
    world.core.shieldMax = 100
    world.core.shield = 0
    chain.beginChain()
    chain.addToChain(world.turrets[0].id)
    chain.releaseChain()
    expect(world.core.shield).toBe(0)
  })
})
