export function hapticTap(pattern: number | number[] = 14) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported platforms (e.g., iOS Safari)
  }
}
