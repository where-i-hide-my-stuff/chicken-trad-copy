import { useSyncExternalStore } from 'react';

// Customers have no account. The browser that sent an order keeps its random key, and only the key opens the order.
// It is never in an address, so it cannot be shared or logged by mistake
const name = 'my-order';
const changed = 'my-order-changed';
// Private mode or full storage: known until the page closes
let here = '';

const read = () => {
  try {
    return localStorage.getItem(name) || here;
  } catch {
    return here;
  }
};

export function setMyOrder(key: string) {
  here = '';
  try {
    if (key) localStorage.setItem(name, key);
    else localStorage.removeItem(name);
  } catch {
    here = key;
  }
  window.dispatchEvent(new Event(changed));
}

const listen = (update: () => void) => {
  window.addEventListener(changed, update);
  return () => window.removeEventListener(changed, update);
};
/** The key of the last order from this browser, or an empty text */
export const useMyOrder = () => useSyncExternalStore(listen, read);
