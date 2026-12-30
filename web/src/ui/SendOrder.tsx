import { FormEvent, MouseEvent, useRef, useState } from 'react';
import { branches, Branch, testWhatsapp } from '../brand';
import { useStore } from '../store';
import { cartMessage, whatsappLink, Where } from '../whatsapp';
import { Choice } from './Choice';
import { Field } from './Field';
import { Result } from './Result';

// Kept only while the page is open, so adding one more dish loses nothing. The site saves no address
let kept: Where = { fulfilment: null, branch: null, address: '' };

/** The test version saves no orders: WhatsApp opens with the order written, and the customer presses send there */
export function SendOrder() {
  const { lines, subtotal } = useStore();
  const [where, setWhere] = useState(kept);
  const [error, setError] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const link = useRef<HTMLAnchorElement>(null);

  const change = (part: Partial<Where>) => {
    kept = { ...where, ...part };
    setWhere(kept);
    setError('');
  };
  function check(e: MouseEvent) {
    if (form.current!.checkValidity()) return setError('');
    e.preventDefault();
    form.current!.querySelector<HTMLInputElement>('input:invalid')?.focus();
    setError(
      !where.fulfilment
        ? 'اختار دليفري أو استلام.'
        : where.fulfilment === 'PICKUP'
          ? 'اختار الفرع يلي بدك تستلم منه.'
          : 'اكتب العنوان لنعرف لوين نوصّل.',
    );
  }
  // Enter in the address does the same as the button
  function enter(e: FormEvent) {
    e.preventDefault();
    link.current!.click();
  }

  return (
    <form ref={form} onSubmit={enter} noValidate>
      <Choice
        legend="كيف بدك الأكل؟"
        name="fulfilment"
        value={where.fulfilment}
        onChange={(fulfilment) => change({ fulfilment })}
        options={[
          { value: 'DELIVERY', title: 'دليفري', text: 'منقلك الأجرة عالواتساب' },
          { value: 'PICKUP', title: 'استلام من الفرع', text: 'بلا أجرة توصيل' },
        ]}
      />
      {where.fulfilment === 'DELIVERY' && (
        <Field
          label="العنوان"
          name="address"
          autoComplete="street-address"
          hint="المنطقة، الشارع، البناية، الطابق، وشي معروف حدك"
          maxLength={300}
          pattern=".*\S.*"
          wrong="هالخانة لازمة."
          required
          value={where.address}
          onChange={(e) => change({ address: e.target.value })}
        />
      )}
      {where.fulfilment === 'PICKUP' && (
        <Choice
          legend="من أي فرع؟"
          name="branch"
          value={where.branch}
          onChange={(branch) => change({ branch })}
          options={(Object.keys(branches) as Branch[]).map((key) => ({
            value: key,
            title: branches[key].name,
            text: branches[key].street,
          }))}
        />
      )}
      <Result error={error} />
      <div>
        <a
          ref={link}
          className="button wide"
          href={whatsappLink(testWhatsapp, cartMessage(lines, subtotal, where))}
          target="_blank"
          rel="noreferrer"
          onClick={check}
        >
          ابعت الطلب عالواتساب
        </a>
        <p className="hint">بيفتح واتساب والطلب مكتوب. اكبس إرسال هونيك ليوصلنا. السعر النهائي بيتأكد عالواتساب.</p>
      </div>
    </form>
  );
}
