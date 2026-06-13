import { defineConfig } from 'vite'

export default defineConfig({
  resolve: {
    alias: {
      '@game': '/src/game',
      '@phaser': '/src/phaser',
    },
  },
  build: {
    target: 'es2020',
  },
})
