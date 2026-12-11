import { useEffect, useRef, useState } from 'react';

/**
 * Width in CSS pixels of the element the returned ref is attached to.
 * Charts draw at this real size (viewBox width = measured width), so 1 SVG unit = 1 px and
 * text keeps the same size in every chart and scales with browser zoom like the rest of the page.
 */
export default function useElementWidth(fallback = 480) {
  const ref = useRef(null);
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 0) setWidth(w);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}
