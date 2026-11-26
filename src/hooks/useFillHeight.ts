import { useLayoutEffect, useRef, useState } from 'react';

/** Space below a table inside a page Section: card bottom padding + card margin + page padding (px). */
const SECTION_BOTTOM = 64;
/** Height of a row of controls under a table (pagination, "Load older" button) with its margin (px). */
export const CONTROLS_BELOW = 52;

/**
 * Height that makes the element end at the bottom of the window, so a long table scrolls inside itself
 * (header pinned) instead of scrolling the page. Put `ref` on a box wrapping the table and pass `height`
 * as the table's `maxHeight`. `extraBelow` is space for anything rendered under the table. Re-measured on
 * window resize and whenever `extraBelow` or `deps` change (e.g. when the data finishes loading).
 */
export function useFillHeight(extraBelow = 0, deps: unknown[] = []) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(480);
  const reserve = SECTION_BOTTOM + extraBelow;
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setHeight(Math.max(320, Math.floor(window.innerHeight - top - reserve)));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [reserve, ...deps]);
  return { ref, height };
}
