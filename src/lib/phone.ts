/** Перетворює «095 634 68 00», «+380 95 634 68 00», «380956346800» на +380956346800. */
export function normalizeUaPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let d = digits;
  if (d.startsWith('380')) d = d.slice(3);
  else if (d.startsWith('80')) d = d.slice(2);
  else if (d.startsWith('0')) d = d.slice(1);
  if (d.length !== 9) {
    // Іноземні номери в повному міжнародному форматі
    if (input.trim().startsWith('+') && digits.length >= 10 && digits.length <= 15) return `+${digits}`;
    return null;
  }
  return `+380${d}`;
}

export function prettyUaPhone(e164: string): string {
  const m = e164.match(/^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+380 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : e164;
}

export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim());
}
