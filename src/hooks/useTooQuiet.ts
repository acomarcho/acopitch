import { useEffect, useState } from 'react';

/** When nothing was heard for this long, the student gets a hint. */
const QUIET_MS = 6000;

/** True once the student has been silent for a while. `waiting` says whether a hum is expected. */
export const useTooQuiet = (waiting: boolean): boolean => {
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setQuiet(true), QUIET_MS);
    return () => {
      clearTimeout(timer);
      setQuiet(false);
    };
  }, [waiting]);
  return quiet;
};
