import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@game': '/src/game',
      '@phaser': '/src/phaser',
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
