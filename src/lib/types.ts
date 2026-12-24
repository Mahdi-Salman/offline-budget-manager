export type TxKind = "expense" | "income";

export interface BankPattern {
  /** نوع الگوی استخراج مبلغ و نوع تراکنش */
  mode: "keyword" | "signed" | "custom";
  /** کلیدواژه‌های برداشت که از نمونه‌ها یا بانک یاد گرفته شده‌اند */
  expenseKeywords?: string[] | undefined;
  /** کلیدواژه‌های واریز که از نمونه‌ها یا بانک یاد گرفته شده‌اند */
  incomeKeywords?: string[] | undefined;
  /** الگوی regex اختیاری برای مبلغ (گروه ۱ = مبلغ) */
  amountRegex?: string | undefined;
  /** الگوی regex اختیاری برای مانده حساب (گروه ۱ = مانده) */
  balanceRegex?: string | undefined;
  /** الگوی regex اختیاری برای شماره حساب/کارت (گروه ۱ = حساب) */
  accountRegex?: string | undefined;
  /** الگوی regex اختیاری برای تاریخ شمسی */
  dateRegex?: string | undefined;
  /** الگوی regex اختیاری برای کانال تراکنش (گروه ۱ = کانال) */
  channelRegex?: string | undefined;
  /** موقعیت علامت +/- در حالت signed */
  signPosition?: "before" | "after" | undefined;
  /** واحد تشخیص‌داده‌شده از پیامک نمونه */
  unitDetected?: "IRR" | "IRT" | undefined;
  /** تعداد پیامک‌هایی که الگو از آن‌ها ساخته شده */
  learnedFromCount?: number | undefined;
  /** اطمینان الگو (۰ تا ۱) */
  confidence?: number | undefined;
}

export interface BankTemplate {
  id: string;
  /** نام نمایشی بانک */
  name: string;
  /** نام یا شماره فرستنده پیامک، مثل TejaratBank */
  sender: string;
  /** شناسه‌ها یا شماره‌های فرستنده جایگزین */
  aliases?: string[] | undefined;
  /** واحد مبلغ داخل پیامک */
  unit: "IRR" | "IRT";
  sample?: string | undefined;
  samples?: string[] | undefined;
  /** الگوی داینامیک یادگرفته‌شده از ۱ یا ۲ پیامک نمونه */
  pattern?: BankPattern | undefined;
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  kind: TxKind | "both";
  budget?: number | undefined; // ریال، ماهانه
  builtin?: boolean | undefined;
}

export interface Transaction {
  id: string;
  ts: number; // زمان تراکنش (میلادی، میلی‌ثانیه)
  amount: number; // همیشه ریال، مثبت
  kind: TxKind;
  bankId?: string | undefined;
  bankName?: string | undefined;
  account?: string | undefined;
  balance?: number | undefined;
  channel?: string | undefined;
  categoryId?: string | undefined;
  note?: string | undefined;
  raw?: string | undefined;
  smsHash?: string | undefined;
  source?: "sms" | "manual" | undefined;
  createdAt: number;
}

export interface Settings {
  displayUnit: "IRR" | "IRT";
  onboarded: boolean;
  lastSmsSyncAt?: number | undefined;
  /** حداقل مبلغ تراکنش پیامکی به ریال (پیش‌فرض ۱۰۰,۰۰۰ ریال = ۱۰,۰۰۰ تومان) */
  minAmountRial?: number | undefined;
}

export interface AppData {
  version: number;
  banks: BankTemplate[];
  categories: Category[];
  transactions: Transaction[];
  settings: Settings;
}
