import { defineConfig } from 'vite';

// Relative base so the same build works on GitHub Pages (/Detective-Game/)
// and inside the Capacitor iOS app (ios/).
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
});
