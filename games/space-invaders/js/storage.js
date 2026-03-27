export function loadHighScore(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const value = Number.parseInt(raw || "0", 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage errors.
  }
}
