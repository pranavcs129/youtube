import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        watch: resolve(__dirname, 'watch.html'),
        search: resolve(__dirname, 'search.html'),
        channel: resolve(__dirname, 'channel.html'),
        shorts: resolve(__dirname, 'shorts.html'),
        settings: resolve(__dirname, 'settings.html'),
        music: resolve(__dirname, 'music.html'),
        live: resolve(__dirname, 'live.html'),
        gaming: resolve(__dirname, 'gaming.html'),
        podcasts: resolve(__dirname, 'podcasts.html'),
        memberships: resolve(__dirname, 'memberships.html'),
        movies: resolve(__dirname, 'movies.html'),
      },
    },
  },
  server: {
    port: 5173,
    open: false,
  },
});

