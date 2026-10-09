// Mouth animation follows local playback samples, never transcript arrival or timers.
let currentSource = null;
const listeners = new Set();
export const getEmyLipSyncSource = () => currentSource;
export function subscribeEmyLipSync(listener) {
  listeners.add(listener);
  listener(currentSource);
  return () => listeners.delete(listener);
}
function publish(source) {
  currentSource = source;
  listeners.forEach((listener) => listener(source));
}
// Amplitude approximation, not phoneme recognition. Hysteresis avoids flicker.
export function selectEmyMouthShape(level, previous = 'closed') {
  if (!Number.isFinite(level) || level < (previous === 'closed' ? 0.012 : 0.008)) return 'closed';
  if (level >= (previous === 'open' ? 0.035 : 0.05)) return 'open';
  return 'round';
}
export function createEmyLipSync(context, source, isAudible = () => true) {
  let analyser;
  try {
    analyser = context.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser); // Analysis branch only; do not change the speaker route.
  } catch { return () => {}; }
  const samples = new Float32Array(analyser.fftSize);
  let disposed = false;
  let shape = 'closed';  const meter = {
    readMouthShape() {
      if (disposed || context.state !== 'running' || !isAudible()) return (shape = 'closed');
      try {
        analyser.getFloatTimeDomainData(samples);
        let energy = 0;
        let sum = 0;
        for (const sample of samples) { energy += sample * sample; sum += sample; }
        const mean = sum / samples.length;
        const rms = Math.sqrt(Math.max(0, energy / samples.length - mean * mean));
        return (shape = selectEmyMouthShape(rms, shape));
      } catch { return (shape = 'closed'); }
    },
  };
  publish(meter);
  return () => {
    disposed = true;
    if (currentSource === meter) publish(null);
    try { source.disconnect(analyser); } catch {}
    try { analyser.disconnect(); } catch {}
  };
}
// HTML playback is left untouched until its analysis context is running.
// Remote MediaStreams are observed without routing a second copy to speakers.
export function observeEmyAudioElement(audio, AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext) {
  if (!audio || !AudioContextClass) return () => {};
  let context;
  try { context = new AudioContextClass({ latencyHint: 'interactive' }); }
  catch { return () => {}; }
  let disposed = false;
  let source = null;
  let detach = null;
  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    detach?.();
    detach = null;
    try { source?.disconnect(); } catch {}
    try { void context.close()?.catch?.(() => {}); } catch {}
  };  const connect = () => {
    if (disposed || context.state !== 'running') return;
    try {
      source = audio.srcObject
        ? context.createMediaStreamSource(audio.srcObject)
        : context.createMediaElementSource(audio);
      if (!audio.srcObject) source.connect(context.destination);
      detach = createEmyLipSync(context, source, () =>
        !audio.paused && !audio.ended && !audio.muted && audio.volume !== 0);
    } catch { cleanup(); }
  };
  try {
    if (context.state === 'running') connect();
    else void Promise.resolve(context.resume()).then(connect).catch(cleanup);
  } catch { cleanup(); }
  return cleanup;
}
