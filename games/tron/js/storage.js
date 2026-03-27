export function loadHighScore(key) {
  try {
    const value = Number.parseInt(localStorage.getItem(key) || "0", 10);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(key, score) {
  try {
    localStorage.setItem(key, String(score));
  } catch {
    // Ignore persistence errors.
  }
}
