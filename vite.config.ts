import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        chunkFileNames: 'assets/chunk-[hash].js',
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) {
            return 'vendor-three';
          }
          if (
            id.includes('/node_modules/@react-three/') ||
            id.includes('/node_modules/three-stdlib/') ||
            id.includes('/node_modules/maath/') ||
            id.includes('/node_modules/camera-controls/')
          ) {
            return 'vendor-r3f';
          }
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/zustand/') ||
            id.includes('/node_modules/zod/') ||
            id.includes('/node_modules/gsap/')
          ) {
            return 'vendor-app';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    globals: false,
  },
});
