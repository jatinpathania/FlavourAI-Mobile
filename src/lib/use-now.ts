import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** The current time, updated every `intervalMs` — for countdowns like "resend in 0:42". */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    // Intervals stop in the background: catch up at once on return (a new day, a timer that ran on).
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [intervalMs]);
  return now;
}
