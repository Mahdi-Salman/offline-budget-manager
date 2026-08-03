import { jalaaliToDate } from "./jalali";
import { toEnglishDigits } from "./money";
import type { BankTemplate, TxKind } from "./types";

export interface ParsedSms {
  amount: number | null; // ریال
  kind: TxKind | null;
  balance: number | null;
  ts: number | null;
  account: string | null;
  channel: string | null;
}

const EXPENSE_WORDS = ["برداشت", "خرید", "کسر", "پرداخت", "انتقال از", "بدهکار", "کاهش"];
const INCOME_WORDS = ["واریز", "دریافت", "بستانکار", "افزایش", "عودت"];

function num(raw: string) {
  const n = Number(toEnglishDigits(raw).replace(/[,٬\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function normalize(text: string) {
  return toEnglishDigits(text).replace(/ي/g, "ی").replace(/ك/g, "ک");
}

/**
 * پارس عمومی پیامک تراکنش بانکی فارسی.
 * دو الگوی رایج پشتیبانی می‌شود:
 *  1) کلیدواژه‌ای:  «برداشت: 10,009,000 ریال ... مانده: ... 1405/05/02  20:01»
 *  2) فشرده:        «0177019256340  6,000,450- 1405/5/11-21:40 مانده:1,574,725,305»
 */
export function parseSms(text: string, unit: "IRR" | "IRT" = "IRR"): ParsedSms {
  const t = normalize(text);
  const factor = unit === "IRT" ? 10 : 1;

  let kind: TxKind | null = null;
  let amount: number | null = null;

  // 1) الگوی کلیدواژه‌ای
  const kwExpense = t.match(new RegExp(`(?:${EXPENSE_WORDS.join("|")})\\s*:?\\s*([\\d,٬]+)`));
  const kwIncome = t.match(new RegExp(`(?:${INCOME_WORDS.join("|")})\\s*:?\\s*([\\d,٬]+)`));
  if (kwExpense) {
    kind = "expense";
    amount = num(kwExpense[1]!);
  } else if (kwIncome) {
    kind = "income";
    amount = num(kwIncome[1]!);
  }

  // 2) الگوی فشرده با علامت + یا - بعد از مبلغ
  if (amount === null) {
    const signed = t.match(/([\d,٬]{4,})\s*([+-])(?=\s|$|\d{2,4}\/)/);
    if (signed) {
      amount = num(signed[1]!);
      kind = signed[2] === "-" ? "expense" : "income";
    }
  }

  // مانده
  let balance: number | null = null;
  const bal = t.match(/مانده\s*:?\s*([\d,٬]+)/);
  if (bal) balance = num(bal[1]!);

  // تاریخ و ساعت شمسی
  let ts: number | null = null;
  const dt = t.match(/(1[34]\d{2})\/(\d{1,2})\/(\d{1,2})[\s-]*(\d{1,2}):(\d{2})?/);
  if (dt) {
    ts = jalaaliToDate(
      Number(dt[1]),
      Number(dt[2]),
      Number(dt[3]),
      Number(dt[4] ?? 0),
      Number(dt[5] ?? 0),
    ).getTime();
  } else {
    const dOnly = t.match(/(1[34]\d{2})\/(\d{1,2})\/(\d{1,2})/);
    if (dOnly) {
      ts = jalaaliToDate(Number(dOnly[1]), Number(dOnly[2]), Number(dOnly[3])).getTime();
    }
  }

  // شماره حساب / کارت
  let account: string | null = null;
  const accKw = t.match(/(?:حساب|کارت|سپرده)\s*:?\s*([\d*-]{6,})/);
  if (accKw) account = accKw[1]!;
  else {
    const bare = t.match(/(?:^|\s)(\d{10,20})(?=\s)/);
    if (bare) account = bare[1]!;
  }

  // کانال تراکنش
  let channel: string | null = null;
  const ch = t.match(/از\s*طریق\s*:?\s*([^\n\r]+?)(?:\s{2,}|\n|$)/);
  if (ch) channel = ch[1]!.trim();

  return {
    amount: amount === null ? null : amount * factor,
    kind,
    balance: balance === null ? null : balance * factor,
    ts,
    account,
    channel,
  };
}

export function detectBank(text: string, banks: BankTemplate[]) {
  const t = normalize(text).toLowerCase();
  return (
    banks.find((b) => b.sender && t.includes(b.sender.toLowerCase())) ??
    banks.find((b) => b.name && t.includes(normalize(b.name).toLowerCase())) ??
    null
  );
}

export function smsHash(text: string) {
  const s = normalize(text).replace(/\s+/g, " ").trim();
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `h${h.toString(36)}_${s.length}`;
}

export const BUILTIN_BANKS: Omit<BankTemplate, "id" | "createdAt">[] = [
  { name: "بانک تجارت", sender: "TejaratBank", unit: "IRR" },
  { name: "قرض‌الحسنه مهر ایران", sender: "B.QMEHRIRAN", unit: "IRR" },
];
