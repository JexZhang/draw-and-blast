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
