import Phaser from 'phaser'
import { BootScene } from '@phaser/scenes/BootScene'
import { GameScene } from '@phaser/scenes/GameScene'
import { ShopScene } from '@phaser/scenes/ShopScene'
import { ResultScene } from '@phaser/scenes/ResultScene'
import { CANVAS_WIDTH, CANVAS_HEIGHT, COLOR } from '@game/constants'

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  backgroundColor: `#${COLOR.BG.toString(16).padStart(6, '0')}`,
  scene: [BootScene, GameScene, ShopScene, ResultScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    activePointers: 3,
  },
}

new Phaser.Game(config)
