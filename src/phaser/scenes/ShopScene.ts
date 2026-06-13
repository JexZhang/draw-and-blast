import Phaser from 'phaser'
import { PlayerBuild, UpgradeType } from '@game/types'
import { getUpgradeCatalog, purchaseUpgrade, getUpgradeLevel } from '@game/systems/GrowthSystem'

interface ShopData {
  build: PlayerBuild
  wave: number
  onClose: () => void
}

export class ShopScene extends Phaser.Scene {
  private build!: PlayerBuild
  private onClose!: () => void
  private coinText!: Phaser.GameObjects.Text

  constructor() { super({ key: 'ShopScene' }) }

  create(data: ShopData): void {
    this.build = data.build
    this.onClose = data.onClose

    const { width, height } = this.scale
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.92)

    this.add.text(width / 2, 60, `第 ${data.wave} 波结束 · 商店`, {
      fontSize: '22px', color: '#ffdd44', fontFamily: 'sans-serif', fontStyle: 'bold',
    }).setOrigin(0.5)

    this.coinText = this.add.text(width / 2, 100, `金币：${this.build.coins}`, {
      fontSize: '18px', color: '#ffdd44', fontFamily: 'sans-serif',
    }).setOrigin(0.5)

    const catalog = getUpgradeCatalog()
    let yOffset = 150

    for (const option of catalog) {
      const currentLevel = getUpgradeLevel(this.build, option.type)
      const maxed = currentLevel >= option.maxLevel
      const affordable = this.build.coins >= option.cost

      const bg = this.add.rectangle(width / 2, yOffset + 30, width - 32, 72,
        maxed ? 0x334433 : (affordable ? 0x223344 : 0x332222))
        .setInteractive({ useHandCursor: !maxed })

      this.add.text(24, yOffset + 10, `${option.name}  Lv${currentLevel}/${option.maxLevel}`, {
        fontSize: '15px', color: '#ffffff', fontFamily: 'sans-serif', fontStyle: 'bold',
      })
      this.add.text(24, yOffset + 32, option.description, {
        fontSize: '12px', color: '#aaaaaa', fontFamily: 'sans-serif',
      })
      this.add.text(width - 24, yOffset + 25, maxed ? '已满级' : `${option.cost}金`, {
        fontSize: '14px', color: maxed ? '#888888' : '#ffdd44', fontFamily: 'sans-serif',
      }).setOrigin(1, 0.5)

      const type = option.type as UpgradeType
      bg.on('pointerdown', () => {
        if (purchaseUpgrade(this.build, type)) {
          this.coinText.setText(`金币：${this.build.coins}`)
          this.scene.restart(data)
        }
      })

      yOffset += 82
    }

    // 继续按钮
    const continueBtn = this.add.rectangle(width / 2, height - 60, 160, 48, 0x44cc44)
      .setInteractive({ useHandCursor: true })
    this.add.text(width / 2, height - 60, '继续战斗', {
      fontSize: '18px', color: '#ffffff', fontFamily: 'sans-serif', fontStyle: 'bold',
    }).setOrigin(0.5)
    continueBtn.on('pointerdown', () => {
      this.scene.stop()
      this.onClose()
    })
  }
}
