import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative base ensures seamless deployment to GitHub Pages (user or project subpath)
  base: './',
});
