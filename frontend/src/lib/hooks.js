import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

/**
 * Small GET hook with cancellation safety. The shared API client deduplicates
 * in-flight requests and supports short-lived client caching.
 */
export function useApi(path, { enabled = true, cacheMs = 0 } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!enabled || !path) {
      setState({ data: null, loading: false, error: null });
      return undefined;
    }
    let active = true;
    setState((previous) => ({ data: previous.data, loading: true, error: null }));
    api.get(path, { cacheMs })
      .then((data) => {
        if (active) setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (active) setState({ data: null, loading: false, error });
      });
    return () => {
      active = false;
    };
  }, [path, enabled, cacheMs, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);
  return { ...state, reload };
}

export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
