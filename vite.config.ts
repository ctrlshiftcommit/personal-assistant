import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => {
  // Android can load local assets on demand. Keep the browser download portable.
  const android = mode === 'android'
  return {
    assetsInclude: ['**/*.traineddata.gz'],
    plugins: [react(), !android && viteSingleFile()],
    build: {
      target: 'chrome100',
      outDir: android ? 'build/webview' : 'dist',
      chunkSizeWarningLimit: android ? 9000 : 500,
    },
  }
})
