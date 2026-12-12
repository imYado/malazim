import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' so the build works from any folder or host, not just the domain root
export default defineConfig({ base: './', plugins: [react()] });
