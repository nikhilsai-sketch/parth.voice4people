// Safe helpers for storing temporary demo data in browser LocalStorage.
// Every call is wrapped in try/catch so blocked or full storage never crashes the app.

const COMPLAINTS_KEY = 'parth_demo_complaints_v1';
const LANGUAGE_KEY = 'parth_language_v1';
const THEME_KEY = 'parth_theme_v1';
const VOICE_GENDER_KEY = 'parth_voice_gender_v1';
const UI_LANGUAGE_KEY = 'parth_ui_language_v1';
const CLUSTER_STATES_KEY = 'parth_cluster_states_v1';

export function isLocalStorageAvailable() {
  try {
    const probeKey = '__parth_storage_check__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function loadComplaints() {
  try {
    const raw = window.localStorage.getItem(COMPLAINTS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.referenceNumber === 'string' &&
        item.referenceNumber.length > 0,
    );
  } catch {
    return [];
  }
}

export function saveComplaints(complaints) {
  try {
    window.localStorage.setItem(COMPLAINTS_KEY, JSON.stringify(complaints));
    return true;
  } catch {
    return false;
  }
}

export function loadLanguage() {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_KEY);
    if (saved === 'te' || saved === 'tenglish') return saved;
    return 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(language) {
  try {
    const clean = language === 'te' || language === 'tenglish' ? language : 'en';
    window.localStorage.setItem(LANGUAGE_KEY, clean);
  } catch {
    // Ignore storage errors for language preference.
  }
}

export function loadTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme === 'dark' ? 'dark' : 'light');
  } catch {
    // Ignore storage errors for theme preference.
  }
}

export function loadVoiceGender() {
  try {
    const saved = window.localStorage.getItem(VOICE_GENDER_KEY);
    return saved === 'male' ? 'male' : 'female';
  } catch {
    return 'female';
  }
}

export function saveVoiceGender(gender) {
  try {
    window.localStorage.setItem(VOICE_GENDER_KEY, gender === 'male' ? 'male' : 'female');
  } catch {
    // Ignore storage errors for voice gender preference.
  }
}

export function loadUiLanguage() {
  try {
    const saved = window.localStorage.getItem(UI_LANGUAGE_KEY);
    return saved === 'te' ? 'te' : 'en';
  } catch {
    return 'en';
  }
}

export function saveUiLanguage(uiLanguage) {
  try {
    window.localStorage.setItem(UI_LANGUAGE_KEY, uiLanguage === 'te' ? 'te' : 'en');
  } catch {
    // Ignore storage errors for UI language preference.
  }
}

export function loadClusterStates() {
  try {
    const raw = window.localStorage.getItem(CLUSTER_STATES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveClusterStates(states) {
  try {
    window.localStorage.setItem(CLUSTER_STATES_KEY, JSON.stringify(states || {}));
    return true;
  } catch {
    return false;
  }
}
