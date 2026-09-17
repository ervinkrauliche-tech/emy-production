function characterWeight(char, nextChar) {
  if (/[.!?]/.test(char)) return 3.9;
  if (/[,;:]/.test(char)) return 2.25;
  if (/\s/.test(char)) return 0.62;
  if (/[.!?,;:]/.test(nextChar)) return 1.18;
  return 1;
}

export function followMascotAudio({
  audio,
  text,
  onText,
  reducedMotion = false,
  schedule = setTimeout,
  unschedule = clearTimeout,
}) {
  const weights = [];
  let totalWeight = 0;
  for (let index = 0; index < text.length; index += 1) {
    weights.push(totalWeight);
    totalWeight += characterWeight(text[index], text[index + 1] || '');
  }
  let timer;
  let disposed = false;
  let visibleLength = 0;
  // The `playing` event can arrive with currentTime already a little ahead of what the
  // user is actually hearing through the output device. Treat that first media-clock
  // position as our visual zero so the bubble never jumps several words ahead.
  const playbackVisualOrigin = Math.max(0, Number(audio.currentTime) || 0);

  const update = () => {
    if (disposed) return;
    const duration = Number(audio.duration);
    const currentTime = Math.max(0, Number(audio.currentTime) || 0);
    let nextLength = visibleLength;
    if (audio.ended || reducedMotion) {
      nextLength = text.length;
    } else if (Number.isFinite(duration) && duration > playbackVisualOrigin) {
      // Follow elapsed playback from the moment the voice actually entered `playing`.
      // This keeps the first visible characters tied to audible speech instead of to
      // buffered media time that accumulated before the speaker became audible.
      const elapsed = Math.max(0, currentTime - playbackVisualOrigin);
      const visualDuration = Math.max(0.1, duration - playbackVisualOrigin);
      const targetWeight = Math.min(1, elapsed / visualDuration) * totalWeight;
      while (nextLength < text.length && weights[nextLength] < targetWeight) nextLength += 1;
    }
    if (nextLength !== visibleLength) {
      visibleLength = nextLength;
      onText(text.slice(0, visibleLength));
    }
    if (!audio.ended && visibleLength < text.length) timer = schedule(update, 40);
  };

  update();
  return () => {
    disposed = true;
    unschedule(timer);
  };
}
