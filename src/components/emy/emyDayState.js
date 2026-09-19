export const EMY_DAY_STATE_UPDATE_MS = 60 * 1000;
export const EMY_DAY_STATE_OVERRIDE_EVENT = 'emy:day-state-override';
export const EMY_DAY_STATE_OVERRIDE_STORAGE_KEY = 'emy_day_state_override';
export const EMY_DAY_TIME_OVERRIDE_STORAGE_KEY = 'emy_day_time_override';
export const EMY_DAY_WEATHER_OVERRIDE_STORAGE_KEY = 'emy_day_weather_override';
export const EMY_DAY_STATES = ['morning', 'afternoon', 'night'];
export const EMY_DAY_WEATHER_STATES = ['clear', 'normal', 'cloudy', 'rain'];

const DAY_PERIODS = {
  morning: { start: 5 * 60, end: 12 * 60 },
  afternoon: { start: 12 * 60, end: 19 * 60 },
  night: { start: 19 * 60, end: 29 * 60 },
};

function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function getMinuteOfDay(date = new Date()) {
  return date.getHours() * 60 + date.getMinutes();
}

function normalizeMinuteForPeriod(minute, period) {
  if (!period || period.end <= 24 * 60) return minute;
  return minute < period.end - 24 * 60 ? minute + 24 * 60 : minute;
}

function parseStoredTimeOverride(value) {
  const match = String(value || '').trim().match(/^(\d{1,2})(?::(\d{1,2}))?$/);
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2] || 0);

  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return { hour, minute };
}

export function getEmyDayState(date = new Date()) {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 19) return 'afternoon';

  return 'night';
}

export function getStoredEmyDayTimeOverride() {
  if (typeof window === 'undefined') return null;

  return parseStoredTimeOverride(window.localStorage.getItem(EMY_DAY_TIME_OVERRIDE_STORAGE_KEY));
}

export function getStoredEmyDayStateOverride() {
  if (typeof window === 'undefined') return null;

  const dayState = window.localStorage.getItem(EMY_DAY_STATE_OVERRIDE_STORAGE_KEY);

  return EMY_DAY_STATES.includes(dayState) ? dayState : null;
}

export function getStoredEmyDayWeatherOverride() {
  if (typeof window === 'undefined') return 'normal';

  const weatherState = String(
    window.localStorage.getItem(EMY_DAY_WEATHER_OVERRIDE_STORAGE_KEY) || ''
  ).trim().toLowerCase();

  return EMY_DAY_WEATHER_STATES.includes(weatherState) ? weatherState : 'normal';
}

export function getActiveEmyDate(date = new Date()) {
  // Production scene time always follows the device clock. Manual time overrides
  // were only used by the old visual preview control.
  return date;
}

export function getActiveEmyDayState(date = new Date()) {
  return getEmyDayState(getActiveEmyDate(date));
}

export function getEmyDayPeriodProgress(date = new Date(), dayState = getEmyDayState(date)) {
  const period = DAY_PERIODS[dayState] || DAY_PERIODS.afternoon;
  const minute = normalizeMinuteForPeriod(getMinuteOfDay(date), period);
  const isInsidePeriod = minute >= period.start && minute < period.end;

  if (!isInsidePeriod) return 0.5;

  return clamp((minute - period.start) / Math.max(period.end - period.start, 1));
}

export function getEmyDaySkyIndex(periodProgress = 0) {
  return Math.min(2, Math.floor(clamp(periodProgress, 0, 0.9999) * 3));
}

export function getActiveEmyDaySnapshot(date = new Date()) {
  const activeDate = getActiveEmyDate(date);
  const dayState = getActiveEmyDayState(activeDate);
  const periodProgress = getEmyDayPeriodProgress(activeDate, dayState);
  const skyIndex = getEmyDaySkyIndex(periodProgress);
  // The manual weather selector was a preview-only control. Keep the room in
  // its neutral sky variant while sun/moon/day period follow the real clock.
  const weatherState = 'normal';
  const minuteOfDay = getMinuteOfDay(activeDate);

  return {
    dayState,
    weatherState,
    periodProgress,
    skyIndex,
    minuteOfDay,
    hour: activeDate.getHours(),
    minute: activeDate.getMinutes(),
    key: `${dayState}:${weatherState}:${skyIndex}:${minuteOfDay}`,
  };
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

export function setStoredEmyDayTimeOverride(value) {
  if (typeof window === 'undefined') return;

  const timeOverride = parseStoredTimeOverride(value);

  if (timeOverride) {
    window.localStorage.setItem(
      EMY_DAY_TIME_OVERRIDE_STORAGE_KEY,
      `${String(timeOverride.hour).padStart(2, '0')}:${String(timeOverride.minute).padStart(2, '0')}`
    );
  } else {
    window.localStorage.removeItem(EMY_DAY_TIME_OVERRIDE_STORAGE_KEY);
  }

  window.dispatchEvent(new CustomEvent(EMY_DAY_STATE_OVERRIDE_EVENT, {
    detail: {
      dayState: getStoredEmyDayStateOverride(),
      time: getStoredEmyDayTimeOverride(),
    },
  }));
}

export function setStoredEmyDayWeatherOverride(weatherState) {
  if (typeof window === 'undefined') return;

  const normalizedWeatherState = String(weatherState || '').trim().toLowerCase();

  if (EMY_DAY_WEATHER_STATES.includes(normalizedWeatherState)) {
    window.localStorage.setItem(EMY_DAY_WEATHER_OVERRIDE_STORAGE_KEY, normalizedWeatherState);
  } else {
    window.localStorage.removeItem(EMY_DAY_WEATHER_OVERRIDE_STORAGE_KEY);
  }

  window.dispatchEvent(new CustomEvent(EMY_DAY_STATE_OVERRIDE_EVENT, {
    detail: {
      weatherState: getStoredEmyDayWeatherOverride(),
    },
  }));
}

export function getEmyDayStateConfig(config, dayState) {
  const states = config?.dayStates || {};

  return states[dayState] || states.afternoon || states.morning || states.night || {};
}
