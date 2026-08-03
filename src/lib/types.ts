export type TxKind = "expense" | "income";

export interface BankTemplate {
  id: string;
  /** نام نمایشی بانک */
  name: string;
  /** نام یا شماره فرستنده پیامک، مثل TejaratBank */
  sender: string;
  /** واحد مبلغ داخل پیامک */
  unit: "IRR" | "IRT";
  sample?: string | undefined;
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
  createdAt: number;
}

export interface Settings {
  displayUnit: "IRR" | "IRT";
  onboarded: boolean;
}

export interface AppData {
  version: number;
  banks: BankTemplate[];
  categories: Category[];
  transactions: Transaction[];
  settings: Settings;
}
