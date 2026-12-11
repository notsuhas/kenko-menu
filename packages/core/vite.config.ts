import {defineConfig} from 'vite'
import {svelte} from '@sveltejs/vite-plugin-svelte'

export default defineConfig({
  plugins: [svelte()],
  build: {
    ssr: 'src/viewer/index.ts',
    rolldownOptions: {output: {entryFileNames: 'viewer.js'}},
  },
})
