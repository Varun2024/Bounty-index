'use client';

import { useCallback, useState } from 'react';

// One-shot shake for rejected/invalid actions (empty submit, bad value). Wire `shaking`
// to the element's `fb-shake` class and `clear` to its onAnimationEnd. shake() restarts
// the animation even on repeat calls: a CSS animation won't replay while its class is
// already applied, so we drop the class and re-add it after two frames (one paint for
// React to remove it, or the browser coalesces both and nothing restarts).
export function useShake() {
  const [shaking, setShaking] = useState(false);
  const shake = useCallback(() => {
    setShaking(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setShaking(true)));
  }, []);
  const clear = useCallback(() => setShaking(false), []);
  return { shaking, shake, clear };
}
