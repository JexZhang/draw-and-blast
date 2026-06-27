import { describe, it, expect } from 'vitest'
import { executeFusion } from '@game/systems/SkillSystem'
import { resolveFusion } from '@game/systems/FusionRules'
import { makeEnemy, makeTurret } from '../../helpers'
import { BulletData } from '@game/types'

describe('executeFusion', () => {
  it('uses the fusion visual as the bullet skillType', () => {
    const enemies = [makeEnemy({ x: 200, y: 200 })]
    const bullets: BulletData[] = []
    const fusion = resolveFusion(['LightningDeer', 'LightningDeer'])
    executeFusion(fusion, [makeTurret({ x: 150, y: 150 })], enemies, bullets, 1)
    expect(bullets[0].skillType).toBe('Lightning')
  })

  it('a frost fusion slows enemies in its area', () => {
    const enemies = [makeEnemy({ x: 200, y: 200, slowFactor: 1, slowRemainingMs: 0 })]
    const bullets: BulletData[] = []
    const fusion = resolveFusion(['FrostPenguin', 'FrostPenguin'])
    executeFusion(fusion, [makeTurret({ x: 200, y: 200 })], enemies, bullets, 1)
    expect(enemies[0].slowRemainingMs).toBeGreaterThan(0)
    expect(enemies[0].slowFactor).toBeLessThan(1)
  })

  it('a lightning+frost fusion slows the chained targets', () => {
    const e2 = makeEnemy({ x: 250, y: 200, slowFactor: 1, slowRemainingMs: 0 })
    const enemies = [makeEnemy({ x: 200, y: 200 }), e2]
    const bullets: BulletData[] = []
    const fusion = resolveFusion(['LightningDeer', 'FrostPenguin'])
    executeFusion(fusion, [makeTurret({ x: 150, y: 150 })], enemies, bullets, 1)
    expect(e2.slowRemainingMs).toBeGreaterThan(0)
    expect(e2.slowFactor).toBeLessThan(1)
  })
})
