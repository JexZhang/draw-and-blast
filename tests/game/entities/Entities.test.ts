import { describe, it, expect } from 'vitest'
import { createEnemy } from '@game/entities/Enemy'
import { createCore } from '@game/entities/Core'

describe('entity defaults for v1 fields', () => {
  it('createEnemy initializes slow fields to neutral', () => {
    const e = createEnemy('Normal')
    expect(e.slowFactor).toBe(1)
    expect(e.slowRemainingMs).toBe(0)
  })

  it('createCore initializes shield fields to zero', () => {
    const c = createCore()
    expect(c.shield).toBe(0)
    expect(c.shieldMax).toBe(0)
  })
})
