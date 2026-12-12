import React, { useState } from 'react';

// Header logo. On the first page load of a visit the booklet opens once (public/logo-intro.mp4, 4.5 s),
// then stays on its last frame, which matches logo.png. Later loads, and anyone who prefers reduced motion,
// get the still logo. mix-blend-mode: multiply hides the video's white background on the header.
function shouldAnimate() {
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (sessionStorage.getItem('malazim-intro')) return false;
    sessionStorage.setItem('malazim-intro', '1');
    return true;
  } catch (e) { return false; }
}

export function BrandMark({ size = 32 }) {
  const [animate, setAnimate] = useState(shouldAnimate);
  const box = { width: size, height: size, display: 'block', flexShrink: 0 };
  if (!animate) return <img src="logo.png" alt="" width={size} height={size} style={box} />;
  return (
    <video src="logo-intro.mp4" width={size} height={size} autoPlay muted playsInline preload="auto" aria-hidden="true"
      onError={() => setAnimate(false)} style={Object.assign({}, box, { mixBlendMode: 'multiply', objectFit: 'contain' })} />
  );
}
