import type { NextFunction, Request, Response } from 'express';
import { AsyncLocalStorage } from 'node:async_hooks';

// Remembers the visitor's language while their request is handled
const language = new AsyncLocalStorage<string>();

export function useRequestLanguage(req: Request, _: Response, next: NextFunction) {
  language.run(req.headers['accept-language']?.startsWith('ar') ? 'ar' : 'en', next);
}

// Made once, so a wrong CURRENCY stops the app at start and not at the first order
const currency = process.env.CURRENCY || 'LBP';
const price = new Intl.NumberFormat('en', { style: 'currency', currency });
export const money = (cents: number) =>
  currency === 'LBP' ? `${(cents / 100).toLocaleString('en')} ل.ل` : price.format(cents / 100);

type Mail = [subject: string, text: string];

const en = {
  invite: (link: string): Mail => [
    'You were added to the staff',
    `Choose your password (the link works for 3 days):\n${link}`,
  ],
  reset: (link: string): Mail => ['Reset your password', `Set a new password (the link works for 1 hour):\n${link}`],
  addressTaken: (): Mail => ['You already have an account', 'Someone tried to use this address for another account.'],
  newEmail: (link: string): Mail => [
    'Confirm your new email',
    `Open this link to finish the change (works for 1 hour):\n${link}`,
  ],
  emailChanging: (): Mail => [
    'Your email is being changed',
    'Someone asked to move your account to another address. If it was not you, change your password now.',
  ],
  newOrder: (id: number, total: string, site: string): Mail => [
    `New order #${id}`,
    `A new order for ${total} is waiting.\n${site}/staff`,
  ],
  contact: (name: string, email: string, message: string): Mail => [
    'New contact message',
    `From: ${name} <${email}>\n\n${message}`,
  ],
};

const ar: typeof en = {
  invite: (link) => ['انضممت إلى فريق العمل', `اختر كلمة المرور (الرابط صالح لمدة 3 أيام):\n${link}`],
  reset: (link) => ['إعادة تعيين كلمة المرور', `اختر كلمة مرور جديدة (الرابط صالح لمدة ساعة):\n${link}`],
  addressTaken: () => ['لديك حساب بالفعل', 'حاول شخص ما استخدام هذا العنوان لحساب آخر.'],
  newEmail: (link) => ['أكّد بريدك الجديد', `افتح هذا الرابط لإتمام التغيير (صالح لمدة ساعة):\n${link}`],
  emailChanging: () => [
    'يجري تغيير بريدك الإلكتروني',
    'طلب شخص ما نقل حسابك إلى عنوان آخر. إن لم تكن أنت، غيّر كلمة المرور الآن.',
  ],
  newOrder: (id, total, site) => [`طلب جديد رقم ${id}`, `هناك طلب جديد بقيمة ${total}.\n${site}/staff`],
  contact: (name, email, message) => ['رسالة جديدة من الموقع', `من: ${name} <${email}>\n\n${message}`],
};

export const texts = (chosen: string | undefined = language.getStore()) => (chosen === 'ar' ? ar : en);
