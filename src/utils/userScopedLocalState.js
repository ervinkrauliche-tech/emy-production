const EXACT_LOCAL_KEYS = [
  'emy_archived_conversation_ids',
  'emy_pending_situation',
];

const EXACT_SESSION_KEYS = [
  'emy_home_return_snapshot_v1',
];

const LOCAL_PREFIXES = [
  'emy_sparks_followup_last_',
  'emy_memory_nudge_seen_',
  'emy_profile_',
  'emy_conversation_profile_',
];

const SESSION_PREFIXES = [
  'emy_home_return_snapshot_',
];

function removeMatchingStorageKeys(storage, exactKeys = [], prefixes = []) {
  if (!storage) return;

  exactKeys.forEach((key) => {
    try {
      storage.removeItem(key);
    } catch {
      // ignore storage access errors
    }
  });

  try {
    const keys = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key) keys.push(key);
    }

    keys.forEach((key) => {
      if (prefixes.some((prefix) => key.startsWith(prefix))) {
        storage.removeItem(key);
      }
    });
  } catch {
    // ignore storage access errors
  }
}

export function clearUserScopedLocalState() {
  if (typeof window === 'undefined') return;

  removeMatchingStorageKeys(window.localStorage, EXACT_LOCAL_KEYS, LOCAL_PREFIXES);
  removeMatchingStorageKeys(window.sessionStorage, EXACT_SESSION_KEYS, SESSION_PREFIXES);
}

export default clearUserScopedLocalState;
