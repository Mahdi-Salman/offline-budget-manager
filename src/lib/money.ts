const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function toEnglishDigits(input: string) {
  let out = "";
  for (const ch of input) {
    const fa = FA_DIGITS.indexOf(ch);
    const ar = AR_DIGITS.indexOf(ch);
    if (fa > -1) out += String(fa);
    else if (ar > -1) out += String(ar);
    else out += ch;
  }
  return out;
}

export function toPersianDigits(input: string | number) {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]!);
}

export function groupDigits(n: number) {
  return Math.round(n).toLocaleString("en-US");
}

/** مبلغ همیشه به ریال ذخیره می‌شود؛ اینجا برای نمایش تبدیل می‌شود. */
export function formatAmount(rial: number, unit: "IRR" | "IRT", withUnit = true) {
  const value = unit === "IRT" ? rial / 10 : rial;
  const text = toPersianDigits(groupDigits(value));
  if (!withUnit) return text;
  return `${text} ${unit === "IRT" ? "تومان" : "ریال"}`;
}

export function shortAmount(rial: number, unit: "IRR" | "IRT") {
  const value = unit === "IRT" ? rial / 10 : rial;
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${toPersianDigits((value / 1_000_000_000).toFixed(1))} میلیارد`;
  if (abs >= 1_000_000) return `${toPersianDigits((value / 1_000_000).toFixed(1))} میلیون`;
  if (abs >= 1_000) return `${toPersianDigits((value / 1_000).toFixed(0))} هزار`;
  return toPersianDigits(groupDigits(value));
}

export function unitLabel(unit: "IRR" | "IRT") {
  return unit === "IRT" ? "تومان" : "ریال";
}
