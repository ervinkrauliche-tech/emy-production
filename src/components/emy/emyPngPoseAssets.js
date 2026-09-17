export function createPngPoseAssetLoader({
  createImage = () => new Image(),
  fetchImage = (...args) => fetch(...args),
  createUrl = (blob) => URL.createObjectURL(blob),
  revokeUrl = (url) => URL.revokeObjectURL(url),
} = {}) {
  const pending = new Map();

  const load = (src) => {
    if (pending.has(src)) return pending.get(src).promise;
    const entry = { controller: new AbortController(), url: null, promise: null };
    entry.promise = (async () => {
      const response = await fetchImage(src, { signal: entry.controller.signal, cache: 'force-cache' });
      if (!response.ok) throw new Error(`Unable to load pose asset: ${src}`);
      const blob = await response.blob();
      entry.controller.signal.throwIfAborted();
      entry.url = createUrl(blob);
      await new Promise((resolve, reject) => {
        const image = createImage();
        image.onload = async () => {
          try {
            if (image.decode) await image.decode();
            resolve();
          } catch (error) {
            reject(error);
          }
        };
        image.onerror = () => reject(new Error(`Unable to load pose asset: ${src}`));
        image.src = entry.url;
      });
      entry.controller.signal.throwIfAborted();
      return entry.url;
    })().catch((error) => {
      if (entry.url) revokeUrl(entry.url);
      if (pending.get(src) === entry) pending.delete(src);
      throw error;
    });
    pending.set(src, entry);
    return entry.promise;
  };

  const loadPose = async (basePath, layers) => Object.fromEntries(await Promise.all(
    [...new Set(layers.filter(Boolean))].map(async (layer) => [layer, await load(`${basePath}/${layer}`)]),
  ));
  loadPose.dispose = () => {
    for (const entry of pending.values()) {
      entry.controller.abort();
      if (entry.url) { revokeUrl(entry.url); entry.url = null; }
    }
    pending.clear();
  };
  return loadPose;
}
