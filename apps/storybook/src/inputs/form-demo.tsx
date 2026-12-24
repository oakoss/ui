import { useEffect, useRef } from 'react';

// Changes the page every frame, as a spinner would.
export function Ticker() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      if (ref.current) ref.current.textContent = String(frame);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  return <span aria-hidden ref={ref} />;
}
