import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Back navigation that never dead-ends.
 * Goes one step back in history when there is history to go back to,
 * otherwise lands on the given fallback route (replace, so the stranded
 * page doesn't stay in the stack).
 *
 * Plain `navigate(-1)` silently does nothing on a fresh tab, deep link,
 * or page reload — which reads as "the back button doesn't work".
 */
export function useBack(fallback = '/') {
  const navigate = useNavigate();
  return useCallback(() => {
    // HashRouter (Capacitor file://) doesn't always populate history.state.idx
    // on first load, so fall back to history.length before giving up.
    const idx = window.history.state?.idx;
    if (typeof idx === 'number' ? idx > 0 : window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallback, { replace: true });
    }
  }, [navigate, fallback]);
}
