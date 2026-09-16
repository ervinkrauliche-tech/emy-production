import { useCallback, useEffect, useState } from 'react';
import { MEMORY_POLICY_EVENT, memoryPolicyStorageKey, readMemoryPreferences } from '../utils/emyMemoryPolicy';
export function useEmyMemoryPolicy(userId) {
  const key = memoryPolicyStorageKey(userId);
  const [state, setState] = useState(() => ({ key, ...readMemoryPreferences(userId) }));
  const current = state.key === key ? state : { key, ...readMemoryPreferences(userId) };
  useEffect(() => {
    const refresh = () => setState({ key, ...readMemoryPreferences(userId) });
    refresh();
    window.addEventListener(MEMORY_POLICY_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => { window.removeEventListener(MEMORY_POLICY_EVENT, refresh); window.removeEventListener('storage', refresh); };
  }, [key, userId]);
  const update = useCallback((patch) => {
    if (!key) return;
    const previous = readMemoryPreferences(userId);
    const next = { ...previous, ...(typeof patch === 'function' ? patch(previous) : patch) };
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { throw new Error('Não foi possível salvar a preferência de memória neste dispositivo.'); }
    setState({ key, ...next });
    window.dispatchEvent(new CustomEvent(MEMORY_POLICY_EVENT, { detail: { userId } }));
  }, [key, userId]);
  const setEnabled = useCallback((value) => update((previous) => ({ enabled: typeof value === 'function' ? value(previous.enabled) : Boolean(value) })), [update]);
  return { enabled: current.enabled, learningEnabled: current.learningEnabled, setEnabled, update };
}
