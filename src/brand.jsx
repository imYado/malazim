import React from 'react';

// Header logo: the face (public/logo.png), and the "malazim" wordmark with the face (light and dark versions).
export function BrandMark({ size = 32 }) {
  return <img src="logo.png" alt="" width={size} height={size} style={{ width: size, height: size, display: 'block', flexShrink: 0 }} />;
}
export function Wordmark() {
  return (
    <span className="wordmark" role="img" aria-label="Malazim">
      <img className="wm-light" src="wordmark.png" alt="" />
      <img className="wm-dark" src="wordmark-dark.png" alt="" />
      <img className="wm-face" src="logo.png" alt="" />
    </span>
  );
}
