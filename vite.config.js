import { mergeConfig } from 'vite';
import { gameVersion } from './tools/version.mjs';
import { chosen, forCity } from './tools/city.mjs';
import { ensureMap } from './tools/maps.mjs';
/** `vite preview` shows what is built already and needs no map. */
const city = preview => { const id = chosen(); if (!preview) ensureMap(id); return forCity(id); };
export default async ({ isPreview }) => mergeConfig({ base: './', define: { __VERSION__: JSON.stringify(gameVersion()) }, build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 9000, rollupOptions: { output: { entryFileNames: c => c.name === 'past' ? 'past.js' : 'game.js', chunkFileNames: '[name].js', assetFileNames: 'tex/[name][extname]' } } }, json: { stringify: true } }, await city(isPreview));
