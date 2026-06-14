import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  resolve: {
    alias: {
      '@game': '/src/game',
      '@phaser': '/src/phaser',
    },
  },
  plugins: [viteSingleFile()],
  build: {
    target: 'es2020',
  },
})
