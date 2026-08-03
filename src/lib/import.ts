import { useCallback } from "react";
import { detectBank, parseSms, smsHash } from "./sms-parser";
import { useStore } from "./store";
import type { Transaction } from "./types";

export interface ImportResult {
  status: "added" | "duplicate" | "unparsed" | "unknown-bank";
  transaction?: Transaction;
}

/** یک متن پیامک را پارس و در صورت معتبر بودن ذخیره می‌کند. */
export function useSmsImport() {
  const { data, addTransaction, hasSms } = useStore();

  return useCallback(
    (text: string, senderHint?: string): ImportResult => {
      const clean = text.trim();
      if (!clean) return { status: "unparsed" };

      const byHint = senderHint
        ? data.banks.find((b) => b.sender.toLowerCase() === senderHint.toLowerCase())
        : undefined;
      const bank = byHint ?? detectBank(clean, data.banks);


      const parsed = parseSms(clean, bank?.unit ?? "IRR");
      if (parsed.amount === null || parsed.kind === null) {
        return { status: bank ? "unparsed" : "unknown-bank" };
      }

      const hash = smsHash(clean);
      if (hasSms(hash)) return { status: "duplicate" };

      const tx = addTransaction({
        ts: parsed.ts ?? Date.now(),
        amount: parsed.amount,
        kind: parsed.kind,
        bankId: bank?.id,
        bankName: bank?.name ?? senderHint ?? "نامشخص",
        account: parsed.account ?? undefined,
        balance: parsed.balance ?? undefined,
        channel: parsed.channel ?? undefined,
        raw: clean,
        smsHash: hash,
      });

      return { status: "added", transaction: tx };
    },
    [data.banks, addTransaction, hasSms],
  );
}

/** دسته پیشنهادی بر اساس تراکنش‌های مشابه قبلی */
export function suggestCategory(txs: Transaction[], amount: number, channel?: string) {
  const similar = txs.filter(
    (t) =>
      t.categoryId &&
      (Math.abs(t.amount - amount) < Math.max(amount * 0.02, 1000) ||
        (channel && t.channel === channel)),
  );
  if (similar.length === 0) return undefined;
  const counts = new Map<string, number>();
  for (const t of similar) counts.set(t.categoryId!, (counts.get(t.categoryId!) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}
