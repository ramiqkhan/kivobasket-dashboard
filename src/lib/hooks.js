import { useCallback, useEffect, useRef, useState } from 'react';

// Loads data, re-runs when deps change, optionally polls. `reload()` refetches without a spinner.
export function useQuery(fn, deps = [], { interval } = {}) {
  const [state, setState] = useState({ data: undefined, error: null, loading: true });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const run = useCallback(async (quiet) => {
    const id = ++seq.current;
    if (!quiet) setState((s) => ({ ...s, loading: true }));
    try {
      const data = await fnRef.current();
      if (id === seq.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, []);

  useEffect(() => {
    run(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (!interval) return;
    const t = setInterval(() => document.visibilityState === 'visible' && run(true), interval);
    return () => clearInterval(t);
  }, [interval, run]);

  const reload = useCallback(() => run(true), [run]);
  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { ...state, reload, setData };
}

// Wraps a mutation: tracks pending state and reports errors through the toast.
export function useAction(toast) {
  const [pending, setPending] = useState(null);
  const run = useCallback(
    async (key, fn, success) => {
      setPending(key);
      try {
        const out = await fn();
        if (success) toast?.(success, 'success');
        return out;
      } catch (e) {
        toast?.(e.message || 'Something went wrong', 'error');
        return undefined;
      } finally {
        setPending(null);
      }
    },
    [toast],
  );
  return [run, pending];
}

let audioCtx;
export function playNewOrderChime() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const now = audioCtx.currentTime;
    [880, 1175, 1568].forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, now + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.25, now + i * 0.14 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.35);
      o.connect(g).connect(audioCtx.destination);
      o.start(now + i * 0.14);
      o.stop(now + i * 0.14 + 0.4);
    });
  } catch {
    /* audio blocked until the user interacts */
  }
}
