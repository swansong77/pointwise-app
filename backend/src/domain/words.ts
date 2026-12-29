/** "1 offer", "12 offers": a count in a sentence someone reads. */
export const counted = (n: number | null | undefined, one: string, many = `${one}s`): string => `${(n ?? 0).toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** "Sky Club Miles", "Harbor Hotels points": a program with its unit, which its name may already say. */
export const withUnit = (program: string, unit: string): string => (new RegExp(`\\b${unit}$`, 'i').test(program.trim()) ? program : `${program} ${unit}`);

/** The greeting for the hour where the server is (TZ). */
export const greetingAt = (now: Date): string => (now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening');

/** An offer pasted as "Hilton: Spend $500, get $100 back, expires 01/07/2027" → "Spend $500, get $100 back": the merchant and the date have fields of their own. */
export function offerText(raw: string, merchant: string): string {
  const head = merchant.trim() ? raw.trim().toLowerCase().indexOf(merchant.trim().toLowerCase()) === 0 : false;
  const rest = (head ? raw.trim().slice(merchant.trim().length).replace(/^\s*[:–—-]\s*/, '') : raw.trim())
    .replace(/[\s,;.–—-]*\b(?:expires?|ends?|through|until|valid (?:through|until))\b[^$%]*$/i, '')
    .trim();
  return rest || raw.trim();
}

/** "today", "tomorrow", "in 6 days". */
export const inDays = (n: number): string => (n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
