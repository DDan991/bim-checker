import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    },
    // web-ifc wasm 文件需要正确的 MIME 类型
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  // 支持 wasm 导入（web-ifc 需要）
  assetsInclude: ['**/*.wasm'],
  optimizeDeps: {
    exclude: ['web-ifc'],
  },
})
