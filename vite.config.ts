import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { firstCovers } from './scripts/first-covers.ts'

export default defineConfig({
  plugins: [react()],
  define: { __FIRST_COVERS__: JSON.stringify(firstCovers()) },
})
