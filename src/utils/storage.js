// Safe helpers for storing temporary demo data in browser LocalStorage.
// Every call is wrapped in try/catch so blocked or full storage never crashes the app.

const COMPLAINTS_KEY = 'parth_demo_complaints_v1';
const LANGUAGE_KEY = 'parth_language_v1';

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
    return saved === 'te' ? 'te' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(language) {
  try {
    window.localStorage.setItem(LANGUAGE_KEY, language === 'te' ? 'te' : 'en');
  } catch {
    // Ignore storage errors for language preference.
  }
}
