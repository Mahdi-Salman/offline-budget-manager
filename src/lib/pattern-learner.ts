import {
  detectUnitInText,
  escapeRegex,
  EXPENSE_WORDS,
  INCOME_WORDS,
  normalizeSmsText,
  parseSms,
} from "./sms-parser.ts";
import type { ParsedSms } from "./sms-parser.ts";
import type { BankPattern } from "./types.ts";

export interface PatternPreview {
  sample: string;
  parsed: ParsedSms;
  ok: boolean;
}

export interface LearnedPatternResult {
  pattern: BankPattern;
  unit: "IRR" | "IRT";
  suggestedName?: string | undefined;
  suggestedSender?: string | undefined;
  previews: PatternPreview[];
  confidence: number; // 0..1
  warnings: string[];
}

const KNOWN_BANKS: { name: string; keywords: string[]; sender?: string }[] = [
  { name: "بانک ملت", keywords: ["ملت", "mellat"], sender: "BankMellat" },
  { name: "بانک ملی", keywords: ["ملی ایران", "بانک ملی", "bmi", "melli"], sender: "BANK MELLI" },
  { name: "بانک صادرات", keywords: ["صادرات", "saderat", "bsi"], sender: "Saderat" },
  { name: "بانک سپه", keywords: ["سپه", "sepah"], sender: "BankSepah" },
  { name: "بانک پاسارگاد", keywords: ["پاسارگاد", "pasargad", "bpi"], sender: "Pasargad" },
  { name: "بانک سامان", keywords: ["سامان", "saman", "sb24"], sender: "SamanBank" },
  { name: "بانک پارسیان", keywords: ["پارسیان", "parsian"], sender: "Parsian" },
  { name: "بانک اقتصاد نوین", keywords: ["اقتصاد نوین", "enbank"], sender: "ENBANK" },
  { name: "بانک کشاورزی", keywords: ["کشاورزی", "bki"], sender: "BankKeshavarzi" },
  { name: "بانک مسکن", keywords: ["مسکن", "maskan"], sender: "Maskan" },
  { name: "بانک رفاه", keywords: ["رفاه", "refah"], sender: "RefahBank" },
  { name: "بانک شهر", keywords: ["بانک شهر", "shahr"], sender: "ShahrBank" },
  { name: "بانک سینا", keywords: ["سینا", "sina"], sender: "SinaBank" },
  { name: "بانک دی", keywords: ["بانک دی", "day"], sender: "DayBank" },
  { name: "بلوبانک", keywords: ["بلوبانک", "بلو بانک", "blubank", "blu"], sender: "BluBank" },
  { name: "بانک آینده", keywords: ["آینده", "ayandeh"], sender: "Ayandeh" },
  { name: "بانک رسالت", keywords: ["رسالت", "resalat"], sender: "RQBANK" },
  { name: "بانک تجارت", keywords: ["تجارت", "tejarat"], sender: "TejaratBank" },
  { name: "قرض‌الحسنه مهر ایران", keywords: ["مهر ایران", "qmehr", "mehreiran"], sender: "B.QMEHRIRAN" },
  { name: "بانک گردشگری", keywords: ["گردشگری", "tourism"], sender: "TourismBank" },
  { name: "بانک کارآفرین", keywords: ["کارآفرین", "karafarin"], sender: "Karafarin" },
  { name: "بانک سرمایه", keywords: ["سرمایه", "sarmayeh"], sender: "Sarmayeh" },
  { name: "پست بانک", keywords: ["پست بانک", "postbank"], sender: "PostBank" },
  { name: "بانک خاورمیانه", keywords: ["خاورمیانه", "middleeast"], sender: "MEBank" },
];

const BALANCE_CANDIDATES = [
  "مانده قابل برداشت",
  "مانده حساب",
  "موجودی قابل برداشت",
  "موجودی حساب",
  "باقیمانده",
  "مانده",
  "موجودی",
];

const ACCOUNT_CANDIDATES = ["شماره حساب", "شماره کارت", "سپرده", "حساب", "کارت", "شبا"];

const CHANNEL_CANDIDATES = ["از طریق", "درگاه", "پایانه", "فروشگاه", "پذیرنده", "شرح"];

function detectBankIdentity(samples: string[], senderHint?: string) {
  const joined = normalizeSmsText(samples.join("\n")).toLowerCase();

  // ۱) تطبیق با نام‌های شناخته‌شده بانک‌ها
  for (const bank of KNOWN_BANKS) {
    if (bank.keywords.some((kw) => joined.includes(kw.toLowerCase()))) {
      return { name: bank.name, sender: senderHint?.trim() || bank.sender };
    }
  }

  // ۲) استخراج از الگوی *بانک ...* یا خط اول پیامک
  for (const s of samples) {
    const starred = s.match(/\*([^*\n]{2,30})\*/);
    if (starred && starred[1] && /بانک|bank|بلو|مهر|رسالت/i.test(starred[1])) {
      return { name: starred[1].trim(), sender: senderHint?.trim() };
    }
  }

  return { name: undefined, sender: senderHint?.trim() };
}

function learnKeywords(samples: string[]) {
  const expenseFound = new Set<string>();
  const incomeFound = new Set<string>();

  for (const raw of samples) {
    const t = normalizeSmsText(raw);

    for (const w of EXPENSE_WORDS) {
      const re = new RegExp(`${escapeRegex(w)}\\s*[:：\\-=]?\\s*(?:مبلغ\\s*[:：]?\\s*)?[\\d,]+`);
      if (re.test(t)) expenseFound.add(w);
    }

    for (const w of INCOME_WORDS) {
      const re = new RegExp(`${escapeRegex(w)}\\s*[:：\\-=]?\\s*(?:مبلغ\\s*[:：]?\\s*)?[\\d,]+`);
      if (re.test(t)) incomeFound.add(w);
    }
  }

  return {
    expenseKeywords: [...expenseFound],
    incomeKeywords: [...incomeFound],
  };
}

function detectSignedMode(samples: string[]): { found: boolean; position?: "before" | "after" } {
  for (const raw of samples) {
    const t = normalizeSmsText(raw);
    if (/[\d,]{3,}\s*[+-](?=\s|$|\d{2,4}[/-]|ریال|تومان)/.test(t)) {
      return { found: true, position: "after" };
    }
    if (/(?:^|\s|:|مبلغ\s*)[+-]\s*[\d,]{3,}(?=\s|$|ریال|تومان)/.test(t)) {
      return { found: true, position: "before" };
    }
  }
  return { found: false };
}

function learnLabeledRegex(samples: string[], labels: string[], valuePattern: string): string | undefined {
  for (const raw of samples) {
    const t = normalizeSmsText(raw);
    for (const label of labels) {
      const re = new RegExp(`${escapeRegex(label)}\\s*[:：\\-]?\\s*${valuePattern}`);
      if (re.test(t)) {
        return `${escapeRegex(label)}\\s*[:：\\-]?\\s*(${valuePattern})`;
      }
    }
  }
  return undefined;
}

function learnAccountRegex(samples: string[]): string | undefined {
  const labeled = learnLabeledRegex(samples, ACCOUNT_CANDIDATES, "[0-9*Xx-]{4,}");
  if (labeled) return labeled;
  for (const raw of samples) {
    const t = normalizeSmsText(raw);
    if (/(?:^|\s)\d{10,20}(?=\s|$)/.test(t)) {
      return "(?:^|\\s)(\\d{10,20})(?=\\s|$)";
    }
  }
  return undefined;
}

function learnCustomAmountRegex(samples: string[]): string | undefined {
  // اگر حالت معمول جواب نداد، برچسبی که بلافاصله قبل از مبلغ آمده است را یاد می‌گیرد
  for (const raw of samples) {
    const t = normalizeSmsText(raw);
    const m = t.match(/([آ-یa-zA-Z\s]{2,18})\s*[:：]\s*([\d,]{3,})/);
    if (m && m[1] && !/مانده|موجودی|حساب|کارت|سپرده|شبا|تاریخ|ساعت|کد|رمز/.test(m[1])) {
      const label = m[1].trim();
      return `${escapeRegex(label)}\\s*[:：]\\s*([\\d,]+)`;
    }
  }
  return undefined;
}

/**
 * تحلیل ۱ یا ۲ (یا چند) پیامک نمونه و ساخت خودکار و داینامیک الگوی استخراج بانک.
 */
export function learnBankPattern(
  rawSamples: string[],
  options?: { senderHint?: string | undefined; unitHint?: "IRR" | "IRT" | undefined },
): LearnedPatternResult {
  const samples = rawSamples.map((s) => s.trim()).filter(Boolean);
  const warnings: string[] = [];

  if (samples.length === 0) {
    return {
      pattern: { mode: "keyword", learnedFromCount: 0, confidence: 0 },
      unit: options?.unitHint ?? "IRR",
      previews: [],
      confidence: 0,
      warnings: ["حداقل یک پیامک نمونه وارد کن."],
    };
  }

  // تشخیص واحد پول
  let unitDetected: "IRR" | "IRT" | undefined;
  for (const s of samples) {
    const u = detectUnitInText(s);
    if (u) {
      unitDetected = u;
      break;
    }
  }
  const unit = options?.unitHint ?? unitDetected ?? "IRR";

  const identity = detectBankIdentity(samples, options?.senderHint);
  const { expenseKeywords, incomeKeywords } = learnKeywords(samples);
  const signedInfo = detectSignedMode(samples);

  const balanceRegex = learnLabeledRegex(samples, BALANCE_CANDIDATES, "[\\d,]+");
  const accountRegex = learnAccountRegex(samples);
  const channelRegex = learnLabeledRegex(
    samples,
    CHANNEL_CANDIDATES,
    "[^\\n\\r]+?(?=\\s{2,}|\\n|$)",
  );

  // تعیین mode
  let mode: BankPattern["mode"] = "keyword";
  let amountRegex: string | undefined;
  if (signedInfo.found && expenseKeywords.length === 0 && incomeKeywords.length === 0) {
    mode = "signed";
  } else if (expenseKeywords.length === 0 && incomeKeywords.length === 0) {
    amountRegex = learnCustomAmountRegex(samples);
    mode = amountRegex ? "custom" : "keyword";
  }

  const pattern: BankPattern = {
    mode,
    expenseKeywords: expenseKeywords.length > 0 ? expenseKeywords : undefined,
    incomeKeywords: incomeKeywords.length > 0 ? incomeKeywords : undefined,
    amountRegex,
    balanceRegex,
    accountRegex,
    channelRegex,
    signPosition: signedInfo.position,
    unitDetected,
    learnedFromCount: samples.length,
  };

  // آزمایش الگوی ساخته شده روی همه نمونه‌ها
  const previews: PatternPreview[] = samples.map((sample) => {
    const parsed = parseSms(sample, { unit, pattern });
    return {
      sample,
      parsed,
      ok: parsed.amount !== null && parsed.kind !== null,
    };
  });

  const okCount = previews.filter((p) => p.ok).length;
  const hasBalance = previews.some((p) => p.parsed.balance !== null);
  const hasDate = previews.some((p) => p.parsed.ts !== null);
  const hasAccount = previews.some((p) => p.parsed.account !== null);

  let confidence = 0;
  if (okCount === samples.length) confidence += 0.6;
  else if (okCount > 0) confidence += 0.35;
  if (hasBalance) confidence += 0.15;
  if (hasDate) confidence += 0.15;
  if (hasAccount) confidence += 0.1;
  confidence = Math.min(1, Number(confidence.toFixed(2)));
  pattern.confidence = confidence;

  if (okCount === 0) {
    warnings.push("مبلغ یا نوع تراکنش (واریز/برداشت) از نمونه‌ها تشخیص داده نشد.");
  } else if (okCount < samples.length) {
    warnings.push("یکی از پیامک‌های نمونه به‌طور کامل پارس نشد.");
  }
  if (!unitDetected && !options?.unitHint) {
    warnings.push("واحد پول (ریال/تومان) داخل متن نبود؛ به‌صورت پیش‌فرض ریال انتخاب شد.");
  }
  if (!hasBalance) {
    warnings.push("مانده حساب در این نمونه پیدا نشد (اگر پیامک دیگری با مانده داری اضافه کن).");
  }
  if (!hasDate) {
    warnings.push("تاریخ شمسی در نمونه پیدا نشد؛ در این صورت زمان دریافت پیامک ثبت می‌شود.");
  }
  if (samples.length === 1) {
    warnings.push("برای دقت بالاتر، می‌توانی یک نمونه واریز و یک نمونه برداشت (۲ پیامک) اضافه کنی.");
  }

  return {
    pattern,
    unit,
    suggestedName: identity.name,
    suggestedSender: identity.sender,
    previews,
    confidence,
    warnings,
  };
}
