import { useState } from 'react';

// Red is the color of the shop. The visitor can change it to yellow, and this browser remembers it
const name = 'color';
const bar = { red: '#c8161d', yellow: '#ffc91a' };
type Color = keyof typeof bar;

function saved(): Color {
  try {
    return localStorage.getItem(name) === 'yellow' ? 'yellow' : 'red';
  } catch {
    return 'red';
  }
}

/** Before the first drawing, so nobody sees the other color for a moment */
export function paint(color: Color = saved()) {
  document.documentElement.dataset.color = color;
  // The bar of the browser on phones
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', bar[color]);
}

export function useColor() {
  const [color, setColor] = useState(saved);
  const change = () => {
    const next = color === 'red' ? 'yellow' : 'red';
    setColor(next);
    paint(next);
    try {
      localStorage.setItem(name, next);
    } catch {
      // It stays until the page closes
    }
  };
  return [color, change] as const;
}
