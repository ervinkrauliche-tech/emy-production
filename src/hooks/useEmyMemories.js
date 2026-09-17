import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createMemory, deleteMemory, listMemories, updateMemory, deactivateMemory } from '@/api/supabaseAdapters/memoryAdapter';
import { isMemoryId } from '../../supabase/functions/_shared/emyMemory.ts';

export function useEmyMemories(userId) {
  const owner = isMemoryId(userId) ? userId : null;
  const activeOwner = useRef(owner);
  activeOwner.current = owner;
  const generation = useRef(0);
  const [state, setState] = useState({ owner, items: [], loading: Boolean(owner), error: null });
  const visible = state.owner === owner ? state : { owner, items: [], loading: Boolean(owner), error: null };
  const load = useCallback(async () => {
    const request = ++generation.current;
    if (!owner) { setState({ owner, items: [], loading: false, error: null }); return []; }
    setState((old) => ({ owner, items: old.owner === owner ? old.items : [], loading: true, error: null }));
    try {
      const items = await listMemories(owner, true);
      if (activeOwner.current !== owner || request !== generation.current) return [];
      setState({ owner, items, loading: false, error: null });
      return items;
    } catch (error) {
      if (activeOwner.current === owner && request === generation.current) setState({ owner, items: [], loading: false, error });
      return [];
    }
  }, [owner]);
  const changed = useCallback(() => {
    if (activeOwner.current !== owner) throw new Error('A conta mudou. Atualize a tela de memória.');
    window.dispatchEvent(new CustomEvent('emy:memories-updated', { detail: { userId: owner } }));
  }, [owner]);
  const create = useCallback(async (text, options = {}) => {
    if (!owner) throw new Error('Entre na sua conta para salvar memórias.');
    const item = await createMemory(owner, text, options);
    changed(); return item;
  }, [owner, changed]);
  const update = useCallback(async (id, values) => {
    const patch = typeof values === 'string' ? { content: values } : values;
    const current = state.owner === owner ? state.items.find((item) => item.id === id) : null;
    const item = await updateMemory(id, { ...patch, userId: owner, revision: patch?.revision ?? current?.revision });
    changed(); return item;
  }, [owner, state, changed]);
  const remove = useCallback(async (id) => {
    await deleteMemory(id, { userId: owner }); changed(); return true;
  }, [owner, changed]);
  const deactivate = useCallback(async (id) => {
    const current = state.owner === owner ? state.items.find((item) => item.id === id) : null;
    const item = await deactivateMemory(id, { userId: owner, revision: current?.revision });
    changed(); return item;
  }, [owner, state, changed]);
  useEffect(() => {
    activeOwner.current = owner;
    load();
    const handler = (event) => { if (!event.detail?.userId || event.detail.userId === owner) load(); };
    window.addEventListener('emy:memories-updated', handler);
    return () => { generation.current += 1; activeOwner.current = null; window.removeEventListener('emy:memories-updated', handler); };
  }, [load, owner]);
  return useMemo(() => {
    const items = visible.items.filter((item) => item.status === 'active' && (!item.expires_at || Date.parse(item.expires_at) > Date.now()));
    return Object.assign([...items], {
      ownerUserId: owner, memories: items, allMemories: visible.items, archivedMemories: visible.items.filter((item) => item.status === 'archived'),
      loading: visible.loading, error: visible.error, reload: load, load,
      create, createMemory: create, update, updateMemory: update, remove, deleteMemory: remove,
      deactivate, deactivateMemory: deactivate, hasMemories: items.length > 0, memoryCount: items.length,
      getBestMemory: (context = '') => {
        const words = String(context).toLowerCase().split(/\s+/).filter((word) => word.length > 3);
        const ranked = items.map((item) => ({ item, score: words.filter((word) => item.text.toLowerCase().includes(word)).length })).sort((a, b) => b.score - a.score);
        return ranked[0]?.score > 0 ? ranked[0].item : null;
      },
      getMemoryByIndex: (index = 0) => items.length ? items[Math.abs(Number(index) || 0) % items.length] : null,
    });
  }, [visible, owner, load, create, update, remove, deactivate]);
}
