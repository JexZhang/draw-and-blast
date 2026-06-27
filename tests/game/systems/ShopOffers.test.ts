import { describe, it, expect } from 'vitest'
import { rollShopOffers, buildShopPool, createPlayerBuild } from '@game/systems/GrowthSystem'
import { UpgradeType } from '@game/types'

const ALL_UPGRADES: UpgradeType[] = [
  'TurretDamage', 'TurretCooldown', 'TurretAutoSkill', 'CoreShield', 'CoreMaxHp',
  'WallBarrier', 'SlowField', 'Thorns', 'AutoLink', 'OfflineIncome',
]

describe('shop offers (random 3, mixed upgrade+recruit pool)', () => {
  it('rolls 3 distinct offers from a full pool', () => {
    const build = createPlayerBuild()
    const offers = rollShopOffers(build, 2)
    expect(offers).toHaveLength(3)
    const ids = offers.map(o => o.kind === 'upgrade' ? `u:${o.upgradeType}` : `r:${o.element}`)
    expect(new Set(ids).size).toBe(3) // 无重复
  })

  it('pool excludes maxed-out upgrades', () => {
    const build = createPlayerBuild()
    build.upgrades.set('TurretDamage', 5) // maxLevel = 5
    const pool = buildShopPool(build, 2)
    expect(pool.some(o => o.kind === 'upgrade' && o.upgradeType === 'TurretDamage')).toBe(false)
  })

  it('pool includes one recruit per element when roster not full', () => {
    const build = createPlayerBuild()
    const recruits = buildShopPool(build, 2).filter(o => o.kind === 'recruit')
    expect(recruits).toHaveLength(3)
    const elements = recruits.map(o => (o.kind === 'recruit' ? o.element : ''))
    expect(new Set(elements)).toEqual(new Set(['FireRabbit', 'LightningDeer', 'FrostPenguin']))
  })

  it('pool excludes recruits when roster is full (6)', () => {
    const build = createPlayerBuild()
    expect(buildShopPool(build, 6).some(o => o.kind === 'recruit')).toBe(false)
  })

  it('never returns more offers than the pool holds', () => {
    const build = createPlayerBuild()
    for (const t of ALL_UPGRADES) build.upgrades.set(t, 99) // 全满级
    const offers = rollShopOffers(build, 6) // 满槽 → 池为空
    expect(offers).toHaveLength(0)
  })

  it('recruit offer cost matches recruitCost for the current roster size', () => {
    const build = createPlayerBuild()
    const recruit = buildShopPool(build, 3).find(o => o.kind === 'recruit')
    expect(recruit).toBeDefined()
    // recruitCost(3) = RECRUIT_BASE_COST + 3*RECRUIT_COST_STEP = 20 + 45 = 65
    expect(recruit!.cost).toBe(65)
  })
})
