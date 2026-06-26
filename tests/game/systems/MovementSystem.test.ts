import { describe, it, expect, beforeEach } from 'vitest'
import { MovementSystem } from '@game/systems/MovementSystem'
import { makeTestWorld, makeEnemy } from '../../helpers'
import { applySlow, distanceToCore } from '@game/entities/Enemy'
import { CORE_X, CORE_Y } from '@game/constants'
import { WorldData } from '@game/types'

describe('MovementSystem', () => {
  let world: WorldData
  let move: MovementSystem

  beforeEach(() => {
    world = makeTestWorld()
    move = new MovementSystem(world)
  })

  it('moves enemy toward the core', () => {
    const e = makeEnemy({ x: CORE_X, y: 0 }) // 正上方
    e.angle = Math.atan2(CORE_Y - e.y, CORE_X - e.x)
    world.enemies = [e]
    const before = distanceToCore(e)
    move.update(1000)
    expect(distanceToCore(e)).toBeLessThan(before)
  })

  it('scales movement by timeScale (bullet time slows enemies)', () => {
    const a = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    a.angle = Math.atan2(CORE_Y - a.y, CORE_X - a.x)
    const b = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    b.angle = a.angle
    const slowWorld = makeTestWorld(); slowWorld.timeScale = 0.15; slowWorld.enemies = [a]
    const normalWorld = makeTestWorld(); normalWorld.timeScale = 1; normalWorld.enemies = [b]
    new MovementSystem(slowWorld).update(1000)
    new MovementSystem(normalWorld).update(1000)
    expect(distanceToCore(a)).toBeGreaterThan(distanceToCore(b)) // 慢动作走得少（离核心更远）
  })

  it('a slowed enemy travels less than a non-slowed one', () => {
    const fast = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    fast.angle = Math.atan2(CORE_Y - fast.y, CORE_X - fast.x)
    const slow = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    slow.angle = fast.angle
    applySlow(slow, 0.5, 5000)
    const w1 = makeTestWorld(); w1.enemies = [fast]
    const w2 = makeTestWorld(); w2.enemies = [slow]
    new MovementSystem(w1).update(1000)
    new MovementSystem(w2).update(1000)
    expect(distanceToCore(slow)).toBeGreaterThan(distanceToCore(fast))
  })

  it('timed slow expires and enemy returns to full speed', () => {
    const e = makeEnemy({ x: CORE_X, y: 0, speed: 100 })
    e.angle = Math.atan2(CORE_Y - e.y, CORE_X - e.x)
    applySlow(e, 0.5, 500)
    world.enemies = [e]
    move.update(600) // 超过 500ms，减速到期
    expect(e.slowRemainingMs).toBe(0)
    expect(e.slowFactor).toBe(1)
  })
})
