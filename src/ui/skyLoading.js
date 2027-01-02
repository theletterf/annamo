import { waiting } from './wait.js';

// Hold the last picture and the ride while a sky change prepares graphics
// resources. Use the same overlay as a jump, and paint it before GPU work.
export function makeSkyLoading($, failed) {
  let tail = Promise.resolve(), pending = 0;
  return {
    get active() { return pending > 0; },
    run(label, prepare) {
      pending++;
      tail = tail.then(async () => {
        const bar = waiting($, { after: 0, least: 0, at: .05, label });
        try {
          await bar.painted();
          await prepare(bar);
        } catch (error) {
          failed(error);
        } finally {
          await bar.done();
          pending--;
        }
      });
      return tail;
    }
  };
}

/** On first use, compile the specific effect before opening the view again. */
export function weatherWarmup(loading, effects, compile) {
  const prepared = new WeakSet(), queued = new WeakSet();
  return kind => {
    const meshes = effects(kind).filter(mesh => !prepared.has(mesh) && !queued.has(mesh));
    if (!meshes.length) return;
    for (const mesh of meshes) queued.add(mesh);
    return loading.run('Preparing weather', async bar => {
      try {
        for (const [i, mesh] of meshes.entries()) {
          const stand = mesh.clone(false);
          stand.visible = true;
          await compile(stand);
          prepared.add(mesh);
          bar.set((i + 1) / meshes.length);
          await bar.painted();
        }
      } finally {
        for (const mesh of meshes) queued.delete(mesh);
      }
    });
  };
}
