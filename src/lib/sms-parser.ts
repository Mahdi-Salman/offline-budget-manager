import { jalaaliToDate } from "./jalali.ts";
import { toEnglishDigits } from "./money.ts";
import type { BankPattern, BankTemplate, TxKind } from "./types.ts";

export interface ParsedSms {
  amount: number | null; // همیشه به ریال
  kind: TxKind | null;
  balance: number | null; // همیشه به ریال
  ts: number | null;
  account: string | null;
  channel: string | null;
  unitDetected?: "IRR" | "IRT" | null;
  matchedBy?: "pattern" | "keyword" | "signed" | "none";
}

export const EXPENSE_WORDS = [
  "برداشت",
  "خرید اینترنتی",
  "خرید",
  "کسر",
  "پرداخت",
  "انتقال از",
  "کارت به کارت از",
  "بدهکار",
  "کاهش",
  "پایا از",
  "ساتنا از",
  "بابت خرید",
];

export const INCOME_WORDS = [
  "واریز",
  "دریافت",
  "بستانکار",
  "افزایش",
  "عودت",
  "برگشت",
  "انتقال به",
  "پایا به",
  "ساتنا به",
  "سود",
];

const BALANCE_LABELS = [
  "مانده قابل برداشت",
  "مانده حساب",
  "موجودی حساب",
  "موجودی قابل برداشت",
  "مانده",
  "موجودی",
  "باقیمانده",
  "باقیماند",
];

const OTP_PATTERNS = [
  /رمز\s*(?:دوم|پویا|یکبار\s*مصرف|ورود|تایید)/,
  /کد\s*(?:تایید|ورود|فعال\s*سازی|امنیتی)/,
  /\botp\b/i,
  /\bpin\b/i,
  /محرمانه/,
];

export function escapeRegex(input: string) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeSmsText(text: string) {
  return toEnglishDigits(text)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, " ")
    .replace(/٬/g, ",");
}

export function parseNumeric(raw: string): number | null {
  const cleaned = toEnglishDigits(raw).replace(/[,٬\s_]/g, "");
  if (!cleaned || !/^\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function detectUnitInText(text: string): "IRR" | "IRT" | null {
  const t = normalizeSmsText(text);
  if (/تومان|تومن|\bIRT\b/i.test(t)) return "IRT";
  if (/ریال|\bIRR\b|\bRials?\b/i.test(t)) return "IRR";
  return null;
}

export function isOtpOrNonTxSms(text: string): boolean {
  const t = normalizeSmsText(text);
  // اگر صراحتاً مانده یا علامت +/- تراکنش همراه تاریخ وجود نداشته باشد و کلیدواژه OTP داشته باشد
  if (OTP_PATTERNS.some((re) => re.test(t))) {
    const hasBalance = /مانده|موجودی/.test(t);
    const hasSignedTx = /[\d,]{4,}\s*[+-]/.test(t);
    if (!hasBalance && !hasSignedTx) return true;
  }
  return false;
}

function safeRegex(source: string | undefined, flags = "i"): RegExp | null {
  if (!source) return null;
  try {
    return new RegExp(source, flags);
  } catch {
    return null;
  }
}

export function parseJalaliTimestamp(text: string, customDateRegex?: string): number | null {
  const t = normalizeSmsText(text);

  if (customDateRegex) {
    const re = safeRegex(customDateRegex);
    const m = re ? t.match(re) : null;
    if (m && m[1] && m[2] && m[3]) {
      let y = Number(m[1]);
      if (y < 100) y += 1400;
      const month = Number(m[2]);
      const day = Number(m[3]);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return jalaaliToDate(y, month, day, Number(m[4] ?? 0), Number(m[5] ?? 0)).getTime();
      }
    }
  }

  // سال ۴ رقمی مثل 1405/05/02 یا 1405-5-11 با ساعت اختیاری
  const dt4 = t.match(
    /(1[34]\d{2})[/-](\d{1,2})[/-](\d{1,2})(?:[\sT-]+(\d{1,2}):(\d{2})(?::\d{2})?)?/,
  );
  if (dt4) {
    const y = Number(dt4[1]);
    const month = Number(dt4[2]);
    const day = Number(dt4[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return jalaaliToDate(y, month, day, Number(dt4[4] ?? 0), Number(dt4[5] ?? 0)).getTime();
    }
  }

  // سال ۲ رقمی مثل 05/05/02 یا 04/11/20
  const dt2 = t.match(
    /(?:^|[^\d])(0\d|9\d)[/-](\d{1,2})[/-](\d{1,2})(?:[\sT-]+(\d{1,2}):(\d{2})(?::\d{2})?)?/,
  );
  if (dt2) {
    const rawY = Number(dt2[1]);
    const y = rawY >= 90 ? 1300 + rawY : 1400 + rawY;
    const month = Number(dt2[2]);
    const day = Number(dt2[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return jalaaliToDate(y, month, day, Number(dt2[4] ?? 0), Number(dt2[5] ?? 0)).getTime();
    }
  }

  return null;
}

function matchKeywordAmount(
  t: string,
  expenseWords: string[],
  incomeWords: string[],
): { kind: TxKind; amount: number } | null {
  const expRe =
    expenseWords.length > 0
      ? safeRegex(`(?:${expenseWords.map(escapeRegex).join("|")})\\s*[:：\\-=]?\\s*(?:مبلغ\\s*[:：]?\\s*)?([\\d,]+)`)
      : null;
  const incRe =
    incomeWords.length > 0
      ? safeRegex(`(?:${incomeWords.map(escapeRegex).join("|")})\\s*[:：\\-=]?\\s*(?:مبلغ\\s*[:：]?\\s*)?([\\d,]+)`)
      : null;

  const expMatch = expRe ? t.match(expRe) : null;
  const incMatch = incRe ? t.match(incRe) : null;

  if (expMatch && incMatch) {
    // هر کدام زودتر در متن آمده اولویت دارد
    if ((expMatch.index ?? 0) <= (incMatch.index ?? 0)) {
      const val = parseNumeric(expMatch[1]!);
      if (val !== null && val > 0) return { kind: "expense", amount: val };
    } else {
      const val = parseNumeric(incMatch[1]!);
      if (val !== null && val > 0) return { kind: "income", amount: val };
    }
  }

  if (expMatch) {
    const val = parseNumeric(expMatch[1]!);
    if (val !== null && val > 0) return { kind: "expense", amount: val };
  }
  if (incMatch) {
    const val = parseNumeric(incMatch[1]!);
    if (val !== null && val > 0) return { kind: "income", amount: val };
  }
  return null;
}

function matchSignedAmount(
  t: string,
  preferPosition?: "before" | "after",
): { kind: TxKind; amount: number } | null {
  const matchAfter = () => {
    const m = t.match(/([\d,]{3,})\s*([+-])(?=\s|$|\d{2,4}[/-]|ریال|تومان)/);
    if (!m) return null;
    const val = parseNumeric(m[1]!);
    if (val === null || val <= 0) return null;
    return { kind: (m[2] === "-" ? "expense" : "income") as TxKind, amount: val };
  };

  const matchBefore = () => {
    const m = t.match(/(?:^|\s|:|مبلغ\s*)([+-])\s*([\d,]{3,})(?=\s|$|ریال|تومان)/);
    if (!m) return null;
    const val = parseNumeric(m[2]!);
    if (val === null || val <= 0) return null;
    return { kind: (m[1] === "-" ? "expense" : "income") as TxKind, amount: val };
  };

  if (preferPosition === "before") return matchBefore() ?? matchAfter();
  return matchAfter() ?? matchBefore();
}

/**
 * پارس عمومی و داینامیک پیامک تراکنش بانکی فارسی.
 * اگر `unitOrBank` یک شیء `BankTemplate` دارای `pattern` باشد، ابتدا الگوی یادگرفته‌شده
 * آن بانک اجرا می‌شود و در صورت نیاز به الگوهای عمومی بازگشت (fallback) می‌خورد.
 */
export function parseSms(
  text: string,
  unitOrBank: "IRR" | "IRT" | Pick<BankTemplate, "unit" | "pattern"> = "IRR",
  explicitPattern?: BankPattern,
): ParsedSms {
  const t = normalizeSmsText(text);
  const pattern =
    explicitPattern ?? (typeof unitOrBank === "object" ? unitOrBank.pattern : undefined);
  const configuredUnit: "IRR" | "IRT" =
    typeof unitOrBank === "object" ? unitOrBank.unit : unitOrBank;
  const unitDetected = detectUnitInText(t);
  const effectiveUnit = unitDetected ?? pattern?.unitDetected ?? configuredUnit;
  const factor = effectiveUnit === "IRT" ? 10 : 1;

  if (isOtpOrNonTxSms(t)) {
    return {
      amount: null,
      kind: null,
      balance: null,
      ts: null,
      account: null,
      channel: null,
      unitDetected,
      matchedBy: "none",
    };
  }

  let kind: TxKind | null = null;
  let amount: number | null = null;
  let matchedBy: ParsedSms["matchedBy"] = "none";

  // 1) تلاش با الگوی داینامیک بانک (اگر تعریف شده باشد)
  if (pattern) {
    const expWords = [...(pattern.expenseKeywords ?? []), ...EXPENSE_WORDS];
    const incWords = [...(pattern.incomeKeywords ?? []), ...INCOME_WORDS];

    if (pattern.mode === "signed") {
      const signed = matchSignedAmount(t, pattern.signPosition);
      if (signed) {
        kind = signed.kind;
        amount = signed.amount;
        matchedBy = "pattern";
      }
    }

    if (amount === null && pattern.amountRegex) {
      const re = safeRegex(pattern.amountRegex);
      const m = re ? t.match(re) : null;
      if (m && m[1]) {
        const val = parseNumeric(m[1]);
        if (val !== null && val > 0) {
          amount = val;
          // تعیین نوع تراکنش از روی کلیدواژه‌ها یا علامت
          const lower = t.toLowerCase();
          if (pattern.expenseKeywords?.some((w) => lower.includes(w.toLowerCase()))) kind = "expense";
          else if (pattern.incomeKeywords?.some((w) => lower.includes(w.toLowerCase()))) kind = "income";
          else if (EXPENSE_WORDS.some((w) => lower.includes(w))) kind = "expense";
          else if (INCOME_WORDS.some((w) => lower.includes(w))) kind = "income";
          if (kind) matchedBy = "pattern";
        }
      }
    }

    if (amount === null && (pattern.expenseKeywords?.length || pattern.incomeKeywords?.length)) {
      const kw = matchKeywordAmount(t, expWords, incWords);
      if (kw) {
        kind = kw.kind;
        amount = kw.amount;
        matchedBy = "pattern";
      }
    }
  }

  // 2) الگوی کلیدواژه‌ای عمومی
  if (amount === null || kind === null) {
    const kw = matchKeywordAmount(t, EXPENSE_WORDS, INCOME_WORDS);
    if (kw) {
      kind = kw.kind;
      amount = kw.amount;
      matchedBy = "keyword";
    }
  }

  // 3) الگوی فشرده با علامت + یا -
  if (amount === null || kind === null) {
    const signed = matchSignedAmount(t);
    if (signed) {
      kind = signed.kind;
      amount = signed.amount;
      matchedBy = "signed";
    }
  }

  // مانده حساب
  let balance: number | null = null;
  if (pattern?.balanceRegex) {
    const re = safeRegex(pattern.balanceRegex);
    const m = re ? t.match(re) : null;
    if (m && m[1]) balance = parseNumeric(m[1]);
  }
  if (balance === null) {
    const balRe = new RegExp(`(?:${BALANCE_LABELS.map(escapeRegex).join("|")})\\s*[:：\\-]?\\s*([\\d,]+)`);
    const bal = t.match(balRe);
    if (bal && bal[1]) balance = parseNumeric(bal[1]);
  }

  // تاریخ و ساعت شمسی
  const ts = parseJalaliTimestamp(t, pattern?.dateRegex);

  // شماره حساب / کارت
  let account: string | null = null;
  if (pattern?.accountRegex) {
    const re = safeRegex(pattern.accountRegex);
    const m = re ? t.match(re) : null;
    if (m && m[1]) account = m[1].trim();
  }
  if (!account) {
    const accKw = t.match(/(?:حساب|کارت|سپرده|شبا)\s*[:：]?\s*([0-9*Xx-]{4,})/);
    if (accKw && accKw[1]) account = accKw[1];
    else {
      const bare = t.match(/(?:^|\s)(\d{10,20})(?=\s|$)/);
      if (bare && bare[1]) account = bare[1];
    }
  }

  // کانال تراکنش
  let channel: string | null = null;
  if (pattern?.channelRegex) {
    const re = safeRegex(pattern.channelRegex);
    const m = re ? t.match(re) : null;
    if (m && m[1]) channel = m[1].trim();
  }
  if (!channel) {
    const ch = t.match(
      /(?:از\s*طریق|درگاه|پایانه|فروشگاه|پذیرنده|شرح)\s*[:：]?\s*([^\n\r]+?)(?:\s{2,}|\n|$)/,
    );
    if (ch && ch[1]) channel = ch[1].trim();
  }

  return {
    amount: amount === null ? null : amount * factor,
    kind,
    balance: balance === null ? null : balance * factor,
    ts,
    account,
    channel,
    unitDetected,
    matchedBy,
  };
}

export function detectBank(
  text: string,
  banks: BankTemplate[],
  senderHint?: string,
): BankTemplate | null {
  const hintNorm = senderHint ? normalizeSmsText(senderHint).toLowerCase().trim() : "";
  if (hintNorm) {
    const bySender = banks.find((b) => {
      if (b.sender && normalizeSmsText(b.sender).toLowerCase() === hintNorm) return true;
      if (b.aliases?.some((a) => normalizeSmsText(a).toLowerCase() === hintNorm)) return true;
      return false;
    });
    if (bySender) return bySender;

    const byPartialSender = banks.find((b) => {
      const bs = normalizeSmsText(b.sender).toLowerCase();
      if (bs && (hintNorm.includes(bs) || bs.includes(hintNorm))) return true;
      return b.aliases?.some((a) => {
        const al = normalizeSmsText(a).toLowerCase();
        return al && (hintNorm.includes(al) || al.includes(hintNorm));
      });
    });
    if (byPartialSender) return byPartialSender;
  }

  const t = normalizeSmsText(text).toLowerCase();
  return (
    banks.find((b) => b.sender && t.includes(normalizeSmsText(b.sender).toLowerCase())) ??
    banks.find((b) =>
      b.aliases?.some((a) => a && t.includes(normalizeSmsText(a).toLowerCase())),
    ) ??
    banks.find((b) => b.name && t.includes(normalizeSmsText(b.name).toLowerCase())) ??
    null
  );
}

export function smsHash(text: string) {
  const s = normalizeSmsText(text).replace(/\s+/g, " ").trim();
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `h${h.toString(36)}_${s.length}`;
}

export const BUILTIN_BANKS: Omit<BankTemplate, "id" | "createdAt">[] = [
  {
    name: "بانک تجارت",
    sender: "TejaratBank",
    unit: "IRR",
    pattern: {
      mode: "keyword",
      expenseKeywords: ["برداشت", "خرید", "انتقال از"],
      incomeKeywords: ["واریز", "عودت"],
      balanceRegex: "مانده\\s*[:：]?\\s*([\\d,]+)",
      accountRegex: "(?:حساب|کارت)\\s*[:：]?\\s*([\\d*-]{6,})",
      channelRegex: "از\\s*طریق\\s*[:：]?\\s*([^\\n\\r]+?)(?:\\s{2,}|\\n|$)",
      unitDetected: "IRR",
      confidence: 0.95,
    },
  },
  {
    name: "قرض‌الحسنه مهر ایران",
    sender: "B.QMEHRIRAN",
    unit: "IRR",
    pattern: {
      mode: "signed",
      signPosition: "after",
      balanceRegex: "مانده\\s*[:：]?\\s*([\\d,]+)",
      accountRegex: "(?:^|\\s)(\\d{10,20})(?=\\s)",
      unitDetected: "IRR",
      confidence: 0.95,
    },
  },
];
