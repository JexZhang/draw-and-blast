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
