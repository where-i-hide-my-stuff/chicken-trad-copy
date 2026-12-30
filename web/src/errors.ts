export const offline = 'ما قدرنا نوصل للموقع. شوف الإنترنت وجرّب مرة تانية.';
const other = 'صار في غلط. جرّب مرة تانية، وإذا ضل دقلنا.';

// The server answers in English. Everything a customer or the staff can meet has its Arabic here
const known: Record<string, string> = {
  'Incorrect email or password': 'الإيميل أو كلمة السر غلط.',
  'Password is incorrect': 'كلمة السر غلط.',
  'Current password is incorrect': 'كلمة السر الحالية غلط.',
  'Wrong password. Use "Forgot password" to set a new one.': 'كلمة السر غلط. اكبس «نسيت كلمة السر» لتعمل وحدة جديدة.',
  'Confirm your email first. We sent you a new link.': 'أكّد إيميلك أول. بعتنالك رابط جديد.',
  'Enter a new 6-digit code from your authenticator app': 'اكتب رمز جديد من 6 أرقام من تطبيق التوثيق.',
  'Enter a 6-digit code or a backup code': 'اكتب رمز من 6 أرقام أو رمز احتياطي.',
  'Wrong code': 'الرمز غلط.',
  'The password is too long': 'كلمة السر طويلة كتير.',
  'This link is invalid or has expired': 'الرابط انتهى أو انستعمل قبل. اطلب واحد جديد.',
  'This email cannot be used': 'ما فينا نستعمل هالإيميل.',
  'The restaurant is closed now': 'المطعم مسكّر هلّق، والطلب ما انبعت.',
  'A price has changed': 'في سعر تغيّر. هيدا المجموع الجديد، راجعه وابعت مرة تانية.',
  'We do not deliver to this area': 'هالمنطقة ما عاد فينا نوصّل عليها. اختار غيرها.',
  'Paying in dollars is not available': 'الدفع بالدولار مش متوفر هلّق.',
  'Payment by transfer is not available': 'الدفع بالتحويل مش متوفر.',
  'The order total is too large': 'المجموع أكبر من يلي منقدر نستلمه.',
  'Only a new order can be cancelled': 'الطلب ما عاد فيه ينلغى من هون. دقلنا.',
  'The order cannot be changed to this status': 'حالة الطلب تغيّرت من قبل حدا تاني.',
  'This request id was already used for a different order': 'هالطلب انبعت قبل. شوفه بـ«طلباتي».',
  'Item was changed or deleted. Reload and try again.': 'حدا غيرك عدّل هالصنف. حمّلنا آخر نسخة، عدّل من جديد.',
  'You have open orders. Cancel them or wait for delivery first.':
    'عندك طلب مفتوح. الغيه أو استلمه قبل ما تمحي الحساب.',
  'Two-factor login is already on': 'التحقق بخطوتين شغّال من قبل.',
  'Turn on two-factor login to use staff features': 'شغّل التحقق بخطوتين لتقدر تستعمل الإدارة.',
  'At least one active admin is needed': 'لازم يضل في مدير واحد شغّال على الأقل.',
  'You cannot change your own account here': 'ما فيك تعدّل حسابك من هون.',
  'This account was deleted': 'هالحساب انمحى.',
  'Use a JPEG, PNG or WebP picture': 'الصورة لازم تكون JPEG أو PNG أو WebP.',
  'The picture is larger than 2 MB': 'الصورة أكبر من 2 ميغا.',
  'The price is too high': 'السعر عالي كتير.',
  'Opening and closing time are the same': 'وقت الفتح والتسكير نفس الشي.',
  'Already exists': 'هالاسم موجود قبل.',
  'Not found': 'ما لقيناه. يمكن انمحى.',
  'Enter a valid phone number': 'رقم التلفون مش مكتوب صح. متلاً: 70 123 456',
  Unauthorized: 'لازم تفوت على حسابك أول.',
  Forbidden: 'ما عندك صلاحية لهالشي.',
};
const patterns: [RegExp, string][] = [
  [/Too Many Requests/i, 'محاولات كتير. نطر دقيقة وجرّب مرة تانية.'],
  [/^Item \d+ (does not exist|has no price yet)$/, 'في صنف بالسلة ما عاد متوفر. رجاع عالسلة وشيله.'],
  [/must be an email/, 'الإيميل مش مكتوب صح. متلاً: name@example.com'],
  [/WhatsApp number/, 'رقم الواتساب بينكتب مع رمز البلد وأرقام بس، متل 96170123456'],
  [/easy to guess/, 'كلمة السر سهلة وبتنحزر. جرّب 3 أو 4 كلمات ما إلن علاقة ببعض.'],
  [/password must be longer/i, 'كلمة السر لازم تكون 8 أحرف أو أكتر.'],
];

export function arabic(message: string) {
  if (Object.hasOwn(known, message)) return known[message];
  return patterns.find(([pattern]) => pattern.test(message))?.[1] ?? other;
}
