export function loadHighScore(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const value = Number.parseInt(raw ?? "0", 10);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(key, score) {
  try {
    window.localStorage.setItem(key, String(score));
  } catch {
    // localStorage can fail in private mode or blocked contexts
  }
}

