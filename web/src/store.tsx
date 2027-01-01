import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, signedOut, User } from './api';
import type { Area, Item, Shop } from './menu';

export type Line = { item: Item; quantity: number; /** For the kitchen, such as بلا توم */ note?: string };
type Saved = {
  id: number;
  quantity: number;
  note?: string;
  /** The price when it was added, only to say that it changed */ seen: number;
};

type Store = {
  items: Item[] | null;
  shop: Shop | null;
  /** Why the menu did not load */
  failed: string;
  reload: () => Promise<void>;
  user: User | null;
  /** false until we know whether somebody is signed in */
  userKnown: boolean;
  setUser: (user: User | null) => void;
  reloadUser: () => Promise<void>;
  /** The session ran out while the page was open */
  ended: boolean;
  lines: Line[];
  count: number;
  subtotal: number;
  /** Lines whose item is gone, hidden or without a price now */
  gone: number;
  changedPrice: Item[];
  /** Without a note, the line keeps the one it has */
  setQuantity: (item: Item, quantity: number, note?: string) => void;
  /** Accepts new prices and drops what is gone */
  settle: () => void;
  empty: () => void;
  /** Where the customer wants the delivery, if chosen and still offered */
  area: Area | null;
  setArea: (id: number) => void;
  /** Said once above the sign-in form, for example after an email link */
  notice: string;
  setNotice: (notice: string) => void;
};

const Context = createContext<Store | null>(null);
export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error('StoreProvider is missing');
  return store;
}

const key = 'cart';
const maxLines = 50;
export const maxQuantity = 99;
export const maxNote = 80;

function load(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(name) ?? 'null');
  } catch {
    return null;
  }
}

/** One short line of text, or nothing at all */
function tidy(note: unknown) {
  const text = typeof note === 'string' ? note.replace(/\s+/g, ' ').trim().slice(0, maxNote) : '';
  return text ? { note: text } : {};
}

function read(): Saved[] {
  const rows = load(key);
  if (!Array.isArray(rows)) return [];
  // Anything can be in there: only whole, sensible lines are used
  const whole = ({ id, quantity }: Partial<Saved>) =>
    Number.isInteger(id) && Number.isInteger(quantity) && quantity! >= 1 && quantity! <= maxQuantity;
  return rows
    .filter((row) => row && whole(row))
    .slice(0, maxLines)
    .map(({ note, ...row }) => ({ ...row, ...tidy(note) }));
}

function write(name: string, value: unknown) {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the cart lives until the page closes
  }
}

async function allItems() {
  const items: Item[] = [];
  for (let page = 1, more = true; more; page++) {
    const part = await api<{ items: Item[]; hasMore: boolean }>(`items?page=${page}&limit=100`);
    items.push(...part.items);
    more = part.hasMore;
  }
  return items;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [failed, setFailed] = useState('');
  const [user, setUserState] = useState<User | null>(null);
  const [userKnown, setUserKnown] = useState(false);
  const [ended, setEnded] = useState(false);
  const [saved, setSaved] = useState(read);
  const [areaId, setAreaId] = useState(() => load('area'));
  const [notice, setNotice] = useState('');

  const reload = useCallback(async () => {
    setFailed('');
    try {
      const [menu, settings] = await Promise.all([allItems(), api<Shop>('shop')]);
      setItems(menu);
      setShop(settings);
    } catch (error) {
      setFailed((error as Error).message);
    }
  }, []);

  const setUser = useCallback((next: User | null) => {
    setUserState(next);
    setEnded(false);
  }, []);
  const reloadUser = useCallback(async () => setUser(await api<User>('auth/me')), [setUser]);

  useEffect(() => {
    void reload();
    api<User>('auth/me')
      .then(setUserState)
      .catch(() => {})
      .finally(() => setUserKnown(true));
    const ranOut = () => {
      setUserState(null);
      setEnded(true);
    };
    // Another tab changed the cart, for example the one opened from the confirmation email
    const otherTab = (e: StorageEvent) => e.key === key && setSaved(read());
    window.addEventListener(signedOut, ranOut);
    window.addEventListener('storage', otherTab);
    return () => {
      window.removeEventListener(signedOut, ranOut);
      window.removeEventListener('storage', otherTab);
    };
  }, [reload]);

  const change = (update: (rows: Saved[]) => Saved[]) => {
    const next = update(read());
    write(key, next);
    setSaved(next);
  };

  const found = saved.map((row) => ({ row, item: items?.find((item) => item.id === row.id) }));
  const good = found.filter(({ item }) => item && item.priceCents !== null) as { row: Saved; item: Item }[];
  const lines = good.map(({ row, item }) => ({ item, quantity: row.quantity, ...tidy(row.note) }));

  const store: Store = {
    items,
    shop,
    failed,
    reload,
    user,
    userKnown,
    setUser,
    reloadUser,
    ended,
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: lines.reduce((sum, line) => sum + line.item.priceCents! * line.quantity, 0),
    gone: items ? found.length - good.length : 0,
    changedPrice: good.filter(({ row, item }) => row.seen !== item.priceCents).map(({ item }) => item),
    setQuantity: (item, quantity, note) =>
      change((rows) => {
        if (quantity < 1) return rows.filter((row) => row.id !== item.id);
        const before = rows.find((row) => row.id === item.id);
        const line = {
          id: item.id,
          quantity: Math.min(quantity, maxQuantity),
          seen: item.priceCents ?? 0,
          ...tidy(note ?? before?.note),
        };
        if (before) return rows.map((row) => (row.id === item.id ? line : row));
        return rows.length < maxLines ? [...rows, line] : rows;
      }),
    settle: () => change(() => good.map(({ row, item }) => ({ ...row, seen: item.priceCents! }))),
    empty: () => change(() => []),
    area: shop?.areas.find((area) => area.id === areaId) ?? null,
    setArea: (id) => {
      write('area', id);
      setAreaId(id);
    },
    notice,
    setNotice,
  };
  return <Context value={store}>{children}</Context>;
}
