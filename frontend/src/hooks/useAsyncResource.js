import { useCallback, useEffect, useState } from 'react';
import { parseApiError } from '../utils/errorUtils';

export function useAsyncResource(
  fetcher,
  { enabled = true, initialData = null, errorFallback = 'Failed to load data.' } = {}
) {
  const [state, setState] = useState({
    data: initialData,
    loading: enabled,
    error: '',
  });
  const [reloadTick, setReloadTick] = useState(0);

  const reload = useCallback(() => {
    setReloadTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let active = true;

    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setState((prev) =>
          prev.loading && !prev.error ? prev : { ...prev, loading: true, error: '' }
        );
        return fetcher();
      })
      .then((result) => {
        if (!active) return;
        setState({ data: result, loading: false, error: '' });
      })
      .catch((err) => {
        if (!active) return;
        const parsed = parseApiError(err, errorFallback);
        setState((prev) => ({ ...prev, loading: false, error: parsed.message }));
      });

    return () => {
      active = false;
    };
  }, [fetcher, enabled, reloadTick, errorFallback]);

  const setData = useCallback((updater) => {
    setState((prev) => ({
      ...prev,
      data: typeof updater === 'function' ? updater(prev.data) : updater,
    }));
  }, []);

  return {
    data: state.data,
    loading: enabled ? state.loading : false,
    error: enabled ? state.error : '',
    reload,
    setData,
  };
}
