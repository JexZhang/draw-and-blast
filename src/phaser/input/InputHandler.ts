// src/phaser/input/InputHandler.ts
import Phaser from 'phaser'
import { ChainSystem } from '@game/systems/ChainSystem'
import { WorldData } from '@game/types'

export class InputHandler {
  private pointerDown = false

  constructor(
    private scene: Phaser.Scene,
    private world: WorldData,
    private chainSystem: ChainSystem,
  ) {}

  register(): void {
    this.scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointerDown = true
      this.chainSystem.beginChain()
      this.tryAddTurretAt(p.x, p.y)
    })

    this.scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.pointerDown) return
      this.tryAddTurretAt(p.x, p.y)
    })

    this.scene.input.on('pointerup', () => {
      this.pointerDown = false
      this.chainSystem.releaseChain()
    })
  }

  destroy(): void {
    this.scene.input.off('pointerdown')
    this.scene.input.off('pointermove')
    this.scene.input.off('pointerup')
  }

  private tryAddTurretAt(px: number, py: number): void {
    for (const t of this.world.turrets) {
      if (t.state !== 'overloaded') continue
      const dx = t.x - px
      const dy = t.y - py
      if (Math.sqrt(dx * dx + dy * dy) <= 36) {
        this.chainSystem.addToChain(t.id)
      }
    }
  }
}
