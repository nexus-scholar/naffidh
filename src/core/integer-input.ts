export function integerInput(raw: string): number | 'syntax' | 'range' {
  const normalized = raw.trim().replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632));
  if (!/^[+-]?\d+$/.test(normalized)) return 'syntax';
  const value = Number(normalized);
  if (!Number.isSafeInteger(value)) return 'range';
  return Object.is(value, -0) ? 0 : value;
}

export function parseIntegerInput(raw: string): number | null {
  const result=integerInput(raw);
  return typeof result==='number'?result:null;
}
