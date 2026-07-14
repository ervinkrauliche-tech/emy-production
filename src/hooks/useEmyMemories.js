import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  createMemory,
  deleteMemory,
  listMemories,
  updateMemory,
} from '@/api/supabaseAdapters/memoryAdapter';
import { getEffectiveUserId } from '@/utils/getEffectiveUserId';

function getSafeErrorDetails(error) {
  return {
    message: error?.message,
    code: error?.code,
    status: error?.status,
    name: error?.name,
  };
}

function logDevError(label, error) {
  if (import.meta.env.DEV) {
    console.error(label, getSafeErrorDetails(error));
  }
}

function normalizeMemory(memory) {
  if (!memory) return null;

  if (typeof memory === 'string') {
    const text = memory.trim();
    if (!text) return null;

    return {
      id: text,
      label: text.length > 48 ? `${text.slice(0, 45).trim()}…` : text,
      text,
      createdAt: null,
      raw: memory,
    };
  }

  const text = String(
    memory.text ||
      memory.content ||
      memory.title ||
      memory.label ||
      memory.memory_text ||
      ''
  ).trim();

  if (!text) return null;

  return {
    id: String(memory.id || text),
    label: String(memory.label || text).trim().slice(0, 48),
    text,
    createdAt: memory.created_at || memory.createdAt || memory.date || null,
    raw: memory,
  };
}

function scoreMemory(memory, context = '') {
  const text = String(memory?.text || '').toLowerCase();
  const ctx = String(context || '').toLowerCase();

  if (!text || !ctx) return 0;

  let score = 0;
  const words = text
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((word) => word.length >= 4);

  words.forEach((word) => {
    if (ctx.includes(word)) score += 1;
  });

  return score;
}

export function useEmyMemories(userId) {
  const effectiveUserId = useMemo(() => getEffectiveUserId(userId), [userId]);
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(Boolean(effectiveUserId));
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    if (!effectiveUserId) {
      setMemories([]);
      setLoading(false);
      setError(null);
      return Promise.resolve([]);
    }

    setLoading(true);
    setError(null);

    return listMemories(effectiveUserId)
      .then((raw) => {
        const normalized = (Array.isArray(raw) ? raw : [])
          .map(normalizeMemory)
          .filter(Boolean);

        setMemories(normalized);
        setLoading(false);
        return normalized;
      })
      .catch((err) => {
        logDevError('[useEmyMemories] erro ao carregar memórias', err);
        setMemories([]);
        setError(err);
        setLoading(false);
        return [];
      });
  }, [effectiveUserId]);

  const create = useCallback(
    async (memoryText, options = {}) => {
      if (!effectiveUserId) {
        throw new Error('Usuario nao identificado para criar memoria.');
      }

      const created = await createMemory(effectiveUserId, memoryText, options);
      const normalized = normalizeMemory(created);

      if (normalized) {
        setMemories((current) => [
          normalized,
          ...current.filter((memory) => String(memory.id) !== String(normalized.id)),
        ]);
      }

      return normalized || created;
    },
    [effectiveUserId]
  );

  const update = useCallback(
    async (memoryId, memoryTextOrUpdates) => {
      const updates =
        typeof memoryTextOrUpdates === 'string'
          ? { userId: effectiveUserId, memoryText: memoryTextOrUpdates }
          : { ...(memoryTextOrUpdates || {}), userId: effectiveUserId };

      const updated = await updateMemory(memoryId, updates);
      const normalized = normalizeMemory(updated);

      if (normalized) {
        setMemories((current) =>
          current.map((memory) =>
            String(memory.id) === String(memoryId) ? normalized : memory
          )
        );
      }

      return normalized || updated;
    },
    [effectiveUserId]
  );

  const remove = useCallback(
    async (memoryId) => {
      await deleteMemory(memoryId, { userId: effectiveUserId });

      setMemories((current) =>
        current.filter((memory) => String(memory.id) !== String(memoryId))
      );

      return true;
    },
    [effectiveUserId]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const handler = () => load();

    window.addEventListener('emy:memories-updated', handler);
    window.addEventListener('emy:user-updated', handler);

    return () => {
      window.removeEventListener('emy:memories-updated', handler);
      window.removeEventListener('emy:user-updated', handler);
    };
  }, [load]);

  const result = useMemo(() => {
    const arr = [...memories];

    arr.memories = memories;
    arr.loading = loading;
    arr.error = error;
    arr.reload = load;
    arr.load = load;
    arr.create = create;
    arr.createMemory = create;
    arr.update = update;
    arr.updateMemory = update;
    arr.remove = remove;
    arr.deleteMemory = remove;
    arr.deactivate = remove;
    arr.deactivateMemory = remove;
    arr.hasMemories = memories.length > 0;
    arr.memoryCount = memories.length;

    arr.getBestMemory = (context = '') => {
      if (!memories.length) return null;

      const ranked = memories
        .map((memory) => ({
          memory,
          score: scoreMemory(memory, context),
        }))
        .sort((a, b) => b.score - a.score);

      return ranked[0]?.memory || memories[0] || null;
    };

    arr.getMemoryByIndex = (index = 0) => {
      if (!memories.length) return null;
      const safeIndex = Math.abs(Number(index || 0)) % memories.length;
      return memories[safeIndex] || null;
    };

    return arr;
  }, [memories, loading, error, load, create, update, remove]);

  return result;
}
