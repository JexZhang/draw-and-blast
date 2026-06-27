import Phaser from 'phaser'
import { ShopOffer } from '@game/types'

interface ShopData {
  coins: number
  wave: number
  offers: ShopOffer[]
  onPick: (offer: ShopOffer) => boolean // 返回是否购买成功
  onClose: () => void
}

export class ShopScene extends Phaser.Scene {
  constructor() { super({ key: 'ShopScene' }) }

  create(data: ShopData): void {
    const { width, height } = this.scale
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.92)

    this.add.text(width / 2, 70, `第 ${data.wave} 波结束 · 三选一`, {
      fontSize: '22px', color: '#ffdd44', fontFamily: 'sans-serif', fontStyle: 'bold',
    }).setOrigin(0.5)
    this.add.text(width / 2, 104, `金币：${data.coins}`, {
      fontSize: '18px', color: '#ffdd44', fontFamily: 'sans-serif',
    }).setOrigin(0.5)

    let y = 160
    for (const offer of data.offers) {
      const affordable = data.coins >= offer.cost
      const recruit = offer.kind === 'recruit'
      const fill = affordable ? (recruit ? 0x2c3d2a : 0x223547) : 0x332226

      const card = this.add.rectangle(width / 2, y + 46, width - 40, 92, fill)
        .setStrokeStyle(2, recruit ? 0x6fae5a : 0x4f9fd0, affordable ? 1 : 0.35)
        .setInteractive({ useHandCursor: affordable })

      this.add.text(28, y + 16, offer.name, {
        fontSize: '17px', color: affordable ? '#ffffff' : '#998877',
        fontFamily: 'sans-serif', fontStyle: 'bold',
      })
      this.add.text(28, y + 44, offer.description, {
        fontSize: '12px', color: '#bbbbbb', fontFamily: 'sans-serif',
        wordWrap: { width: width - 120 },
      })
      this.add.text(width - 28, y + 46, `${offer.cost}金`, {
        fontSize: '16px', color: affordable ? '#ffdd44' : '#8a6a44',
        fontFamily: 'sans-serif', fontStyle: 'bold',
      }).setOrigin(1, 0.5)

      card.on('pointerdown', () => {
        if (data.onPick(offer)) {
          this.scene.stop()
          data.onClose()
        }
      })
      y += 108
    }

    // 跳过（攒钱 / 没合适的）
    const skip = this.add.rectangle(width / 2, height - 64, 180, 50, 0x555566)
      .setInteractive({ useHandCursor: true })
    this.add.text(width / 2, height - 64, '跳过 ▶', {
      fontSize: '18px', color: '#ffffff', fontFamily: 'sans-serif', fontStyle: 'bold',
    }).setOrigin(0.5)
    skip.on('pointerdown', () => {
      this.scene.stop()
      data.onClose()
    })
  }
}
