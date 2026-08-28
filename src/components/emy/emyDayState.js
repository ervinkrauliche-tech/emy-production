export const EMY_DAY_STATE_UPDATE_MS = 60 * 1000;
export const EMY_DAY_STATE_OVERRIDE_EVENT = 'emy:day-state-override';
export const EMY_DAY_STATE_OVERRIDE_STORAGE_KEY = 'emy_day_state_override';
export const EMY_DAY_STATES = ['morning', 'afternoon', 'night'];

export function getEmyDayState(date = new Date()) {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 19) return 'afternoon';

  return 'night';
}

export function getStoredEmyDayStateOverride() {
  if (typeof window === 'undefined') return null;

  const dayState = window.localStorage.getItem(EMY_DAY_STATE_OVERRIDE_STORAGE_KEY);

  return EMY_DAY_STATES.includes(dayState) ? dayState : null;
}

export function getActiveEmyDayState(date = new Date()) {
  return getStoredEmyDayStateOverride() || getEmyDayState(date);
}

export function setStoredEmyDayStateOverride(dayState) {
  if (typeof window === 'undefined') return;

  if (EMY_DAY_STATES.includes(dayState)) {
    window.localStorage.setItem(EMY_DAY_STATE_OVERRIDE_STORAGE_KEY, dayState);
  } else {
    window.localStorage.removeItem(EMY_DAY_STATE_OVERRIDE_STORAGE_KEY);
  }

  window.dispatchEvent(new CustomEvent(EMY_DAY_STATE_OVERRIDE_EVENT, {
    detail: {
      dayState: getStoredEmyDayStateOverride(),
    },
  }));
}

export function getEmyDayStateConfig(config, dayState) {
  const states = config?.dayStates || {};

  return states[dayState] || states.afternoon || states.morning || states.night || {};
}
