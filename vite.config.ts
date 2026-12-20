import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  assetsInclude: ['**/*.traineddata.gz'],
  plugins: [react(), viteSingleFile()],
  build: { target: 'chrome100' },
})
