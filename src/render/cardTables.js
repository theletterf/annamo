import { getGPUTier } from '@pmndrs/detect-gpu';
/* The tables of detect-gpu for phones and tablets with Android. They come from our own address, only the one that is needed, and only
   to an Android phone on its first visit. By itself the library would fetch them from another company's. */
const TABLES = import.meta.glob('/node_modules/@pmndrs/detect-gpu/dist/benchmarks/m-{adreno,mali,mali-t,powervr,samsung,nvidia}.json', { import: 'default' });
async function loadBenchmarks(file) {
  const read = Object.entries(TABLES).find(([path]) => path.endsWith('/' + file))?.[1];
  return read ? (await read()).slice(1) : []; // the first entry is the version
}
export const ask = gl => getGPUTier({ glContext: gl, override: { isMobile: true, isIpad: false, loadBenchmarks } });
