import { describe, it, expect } from 'vitest'
import { createCore, damageCore, addShield, isCoreAlive } from '@game/entities/Core'

describe('core shield', () => {
  it('damage depletes shield before hp', () => {
    const c = createCore(); c.shieldMax = 30; c.shield = 30
    damageCore(c, 20)
    expect(c.shield).toBe(10)
    expect(c.hp).toBe(c.maxHp)
  })

  it('overflow damage spills into hp after shield gone', () => {
    const c = createCore(); c.shieldMax = 10; c.shield = 10
    damageCore(c, 25)
    expect(c.shield).toBe(0)
    expect(c.hp).toBe(c.maxHp - 15)
  })

  it('addShield is capped at shieldMax', () => {
    const c = createCore(); c.shieldMax = 20; c.shield = 15
    addShield(c, 100)
    expect(c.shield).toBe(20)
  })

  it('lethal damage clamps hp to 0 and marks core dead', () => {
    const c = createCore()
    damageCore(c, c.maxHp + 50)
    expect(c.hp).toBe(0)
    expect(isCoreAlive(c)).toBe(false)
  })
})
