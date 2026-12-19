import { defineConfig } from 'vite';

// Relative base so the same build works on GitHub Pages (/Detective-Game/)
// and inside a Capacitor iOS wrapper later.
export default defineConfig({
  base: './',
  build: { target: 'es2022' },
});
