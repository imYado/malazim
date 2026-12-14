import React from 'react';

// Header logo: the still transparent logo (public/logo.png), no animation.
export function BrandMark({ size = 32 }) {
  return <img src="logo.png" alt="" width={size} height={size} style={{ width: size, height: size, display: 'block', flexShrink: 0 }} />;
}
