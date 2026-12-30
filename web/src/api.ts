import { arabic, offline } from './errors';

export type User = {
  email: string;
  // CUSTOMER: no access. The server does not let them sign in
  role: 'ADMIN' | 'STAFF' | 'CUSTOMER';
  twoFactor: boolean;
  // Somebody of the staff who must turn on two-factor login first. Until then the server gives them no access
  needsTwoFactor: boolean;
};
export const isStaff = (user: User | null) => !!user && user.role !== 'CUSTOMER' && !user.needsTwoFactor;

export const signedOut = 'signed-out';

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0: no answer came, so nobody knows whether the server did it */
    readonly status: number,
    /** The English text of the server */
    readonly reason = '',
  ) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, method = 'GET', body?: object): Promise<T> {
  if (import.meta.env.MODE === 'static') {
    const data = (await import('./static')).answer(path);
    if (data) return data as T;
    throw new ApiError('هالشي بعدو مش شغّال. دقلنا.', 404);
  }
  let res: Response;
  try {
    res = await fetch('/api/v1/' + path, {
      method,
      // The language of the site, not of the phone, decides the language of the emails
      headers: { 'Content-Type': 'application/json', 'Accept-Language': 'ar' },
      body: body && JSON.stringify(body),
      // Do not leave a button waiting forever on a bad connection
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ApiError(offline, 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // The session ran out: tell the app to show the sign-in form
    if (res.status === 401 && path !== 'auth/login' && path !== 'auth/me') window.dispatchEvent(new Event(signedOut));
    const reasons: string[] = [data.errors ?? data.message ?? ''].flat();
    throw new ApiError([...new Set(reasons.map(arabic))].join(' '), res.status, reasons.join(', '));
  }
  return data as T;
}
