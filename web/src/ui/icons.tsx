import type { ReactNode } from 'react';
import type { Category } from '../menu';

// One style: 24 box, 2.25 line, round ends
const icon = (path: string) =>
  function Icon() {
    return (
      <svg
        className="icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    );
  };

export const Plus = icon('M12 5v14M5 12h14');
export const Minus = icon('M5 12h14');
export const Bag = icon('M5 8h14l-1 12H6L5 8Zm4 0V7a3 3 0 0 1 6 0v1');
export const Lines = icon('M4 7h16M4 12h16M4 17h16');
export const Cross = icon('M6 6l12 12M18 6L6 18');
export const Phone = icon(
  'M6.5 3.5 9 4l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5.5 2.500c0 1.500-1.500 3-3 3C10 20.500 3.500 14 3.500 6.500c0-1.500 1.500-3 3-3Z',
);
export const Chat = icon('M4 20l1.300-4A8 8 0 1 1 8.500 19L4 20Z');
export const House = icon('M4 11 12 4l8 7v9h-5v-6H9v6H4Z');
export const Person = icon('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 21a7.500 7.500 0 0 1 15 0');
export const Search = icon('M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500l5 5');
export const Cutlery = icon('M5 3v5a2.500 2.500 0 0 0 5 0V3M7.500 3v18M17 21v-7h-2.500V7c0-2.500 1-4 2.500-4Z');

// Our own drawings, one for each part of the menu
export const food: Record<Category, () => ReactNode> = {
  GRILLS: icon(
    'M3 21l2.500-2.500M18.500 5.500 21 3M4.7 16.5a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 1 0 -5.6 0M9.2 12a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 1 0 -5.6 0M13.7 7.5a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 1 0 -5.6 0',
  ),
  CHICKEN: icon(
    'M12.500 4.500c4-2 8.500 1 8 5.500-.400 4-4 6.500-8.500 6l-2 2L6 14l2-2c-.500-3 1.500-6 4.500-7.500ZM8 16l-2.500 2.500a1.700 1.700 0 1 0-2 1.500 1.700 1.700 0 1 0 3-.500L9 17',
  ),
  SANDWICHES: icon(
    'M3 11a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v.500H3ZM3 14.500l2.250-1 2.250 1 2.250-1 2.250 1 2.250-1 2.250 1 2.250-1 2.250 1M3.500 17h17a3 3 0 0 1-3 2.500h-11a3 3 0 0 1-3-2.500Z',
  ),
  SHAWARMA: icon('M12 2v3M12 19v3M7 5h10l-1.500 14h-7ZM7.500 9.500 16.500 8M8 14.500l8-1.500'),
  BURGERS: icon(
    'M4 10.500c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500ZM3 14h18M4 17.500h16c0 1.700-1.300 3-3 3H7c-1.700 0-3-1.300-3-3ZM10 7.500h.01M14 7.500h.01',
  ),
  MEALS: icon('M4 16a8 8 0 0 1 16 0ZM2.500 19.500h19M12 8V6'),
  PIZZA: icon(
    'M4 7c5-3 11-3 16 0l-8 14ZM5.500 9.700c4.300-2 8.700-2 13 0M9.6 12.5a0.9 0.9 0 1 0 1.8 0 0.9 0.9 0 1 0 -1.8 0M12.3 15.8a0.7 0.7 0 1 0 1.4 0 0.7 0.7 0 1 0 -1.4 0',
  ),
  CREPE: icon(
    'M3.500 17C5 9 11 4.500 20.500 4.500 20 13.500 14 19 5.500 19a2 2 0 0 1-2-2ZM20.500 4.500 4.500 18.500M13 6 5 15.500',
  ),
  JUICE: icon('M6 8h12l-1.500 13h-9ZM12 8l1.500-5H17M6.600 13h10.800'),
  DRINKS: icon('M8 3.500h8L17.500 7v10L16 20.500H8L6.500 17V7ZM6.500 7h11M6.500 17h11'),
  OTHER: icon('M4 16a8 8 0 0 1 16 0ZM2.500 19.500h19M12 8V6'),
};
