import { describe, it, expect } from 'vitest'
import {
  upgradeCost, purchaseUpgrade, getUpgradeLevel,
  getUpgradeCatalog, createPlayerBuild, buildShopPool,
} from '@game/systems/GrowthSystem'

const turretDamage = () => getUpgradeCatalog().find(o => o.type === 'TurretDamage')!

describe('escalating upgrade economy', () => {
  it('upgradeCost scales with current level (base * (level+1))', () => {
    const opt = turretDamage()
    expect(upgradeCost(opt, 0)).toBe(opt.cost)
    expect(upgradeCost(opt, 2)).toBe(opt.cost * 3)
  })

  it('purchaseUpgrade charges the leveled cost', () => {
    const build = createPlayerBuild()
    const opt = turretDamage()
    build.coins = opt.cost // 恰好够买第 1 级
    expect(purchaseUpgrade(build, 'TurretDamage')).toBe(true)
    expect(build.coins).toBe(0)
    expect(getUpgradeLevel(build, 'TurretDamage')).toBe(1)
  })

  it('rejects purchase when coins cover the base but not the higher level', () => {
    const build = createPlayerBuild()
    const opt = turretDamage()
    build.upgrades.set('TurretDamage', 1) // 下一级需 base*2
    build.coins = opt.cost                // 只有 base
    expect(purchaseUpgrade(build, 'TurretDamage')).toBe(false)
    expect(getUpgradeLevel(build, 'TurretDamage')).toBe(1)
  })

  it('shop offer cost reflects the escalating per-level price', () => {
    const build = createPlayerBuild()
    build.upgrades.set('TurretDamage', 2)
    const opt = turretDamage()
    const offer = buildShopPool(build, 2).find(
      o => o.kind === 'upgrade' && o.upgradeType === 'TurretDamage',
    )
    expect(offer?.cost).toBe(opt.cost * 3) // level 2 → base*3
  })
})
