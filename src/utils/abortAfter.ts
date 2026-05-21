/**
 * `AbortSignal.timeout` is ES2024 and missing on older Safari (<16.4) and
 * Chrome (<119), which are still common via "Add to Home Screen" PWAs on
 * older phones. This is a tiny polyfill — callers should use it instead of
 * `AbortSignal.timeout` directly so the app doesn't TypeError on those
 * devices.
 */
export function abortAfter(ms: number): AbortSignal {
  if (typeof AbortSignal !== 'undefined' && typeof (AbortSignal as any).timeout === 'function') {
    return (AbortSignal as any).timeout(ms);
  }
  const ctl = new AbortController();
  setTimeout(() => ctl.abort(), ms);
  return ctl.signal;
}
