import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync } from 'node:fs'

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: './',
  // The local engine lives under public/engine. It is private runtime input.
  publicDir: command==='serve' ? 'public' : false,
  define: {
    __HAS_WOWSIMS__: command==='serve' &&
      ['public/engine/wasm_exec.js', 'public/engine/player.gz'].every(path => existsSync(path)),
    __LOCAL_WHITEMANE_ASSET__: JSON.stringify(command==='serve' &&
      existsSync('.local-models/human-priest-whitemane/avatar.json') ? 'human-priest-whitemane' : ''),
    __LOCAL_TRUEFAITH_ASSET__: JSON.stringify(command==='serve'
      ? ['human-priest-truefaith-transitions','human-priest-truefaith']
        .find(id=>existsSync('.local-models/'+id+'/avatar.json')) ?? ''
      : ''),
  },
}))
