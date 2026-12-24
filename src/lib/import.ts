import { useCallback } from "react";
import { detectBank, parseSms, smsHash } from "./sms-parser";
import { DEFAULT_MIN_AMOUNT_RIAL, useStore } from "./store";
import type { Transaction } from "./types";

export interface ImportResult {
  status: "added" | "duplicate" | "unparsed" | "unknown-bank" | "below-threshold";
  transaction?: Transaction;
}

export interface BatchImportResult {
  added: Transaction[];
  duplicates: number;
  skipped: number;
  belowThreshold: number;
}

/** یک متن پیامک را پارس و در صورت معتبر بودن ذخیره می‌کند. */
export function useSmsImport() {
  const { data, addTransaction, addTransactionsBatch, hasSms } = useStore();
  const minAmount = data.settings.minAmountRial ?? DEFAULT_MIN_AMOUNT_RIAL;

  const importOne = useCallback(
    (text: string, senderHint?: string, fallbackTs?: number): ImportResult => {
      const clean = text.trim();
      if (!clean) return { status: "unparsed" };

      const bank = detectBank(clean, data.banks, senderHint);
      const parsed = parseSms(clean, bank ?? "IRR");

      if (parsed.amount === null || parsed.kind === null) {
        return { status: bank ? "unparsed" : "unknown-bank" };
      }

      if (parsed.amount < minAmount) {
        return { status: "below-threshold" };
      }

      const hash = smsHash(clean);
      if (hasSms(hash)) return { status: "duplicate" };

      const tx = addTransaction({
        ts: parsed.ts ?? fallbackTs ?? Date.now(),
        amount: parsed.amount,
        kind: parsed.kind,
        bankId: bank?.id,
        bankName: bank?.name ?? senderHint ?? "نامشخص",
        account: parsed.account ?? undefined,
        balance: parsed.balance ?? undefined,
        channel: parsed.channel ?? undefined,
        raw: clean,
        smsHash: hash,
        source: "sms",
      });

      return { status: "added", transaction: tx };
    },
    [data.banks, minAmount, addTransaction, hasSms],
  );

  const importBatch = useCallback(
    (items: { body: string; address?: string; date?: number }[]): BatchImportResult => {
      const seenHashes = new Set<string>(
        data.transactions.map((t) => t.smsHash).filter((h): h is string => Boolean(h)),
      );
      const pending: Omit<Transaction, "id" | "createdAt">[] = [];
      let duplicates = 0;
      let skipped = 0;
      let belowThreshold = 0;

      for (const item of items) {
        const clean = item.body.trim();
        if (!clean) {
          skipped += 1;
          continue;
        }
        const hash = smsHash(clean);
        if (seenHashes.has(hash)) {
          duplicates += 1;
          continue;
        }

        const bank = detectBank(clean, data.banks, item.address);
        const parsed = parseSms(clean, bank ?? "IRR");

        if (parsed.amount === null || parsed.kind === null) {
          skipped += 1;
          continue;
        }

        if (parsed.amount < minAmount) {
          belowThreshold += 1;
          continue;
        }

        seenHashes.add(hash);
        pending.push({
          ts: parsed.ts ?? item.date ?? Date.now(),
          amount: parsed.amount,
          kind: parsed.kind,
          bankId: bank?.id,
          bankName: bank?.name ?? item.address ?? "نامشخص",
          account: parsed.account ?? undefined,
          balance: parsed.balance ?? undefined,
          channel: parsed.channel ?? undefined,
          raw: clean,
          smsHash: hash,
          source: "sms",
        });
      }

      const added = addTransactionsBatch(pending);
      return { added, duplicates, skipped, belowThreshold };
    },
    [data.banks, data.transactions, minAmount, addTransactionsBatch],
  );

  return Object.assign(importOne, { importOne, importBatch });
}

/** دسته پیشنهادی هوشمند بر اساس تراکنش‌های مشابه قبلی */
export function suggestCategory(
  txs: Transaction[],
  amount: number,
  channel?: string,
  kind?: "expense" | "income",
  bankName?: string,
) {
  const scores = new Map<string, number>();

  for (const t of txs) {
    if (!t.categoryId) continue;
    if (kind && t.kind !== kind) continue;

    let score = 0;
    if (channel && t.channel && t.channel === channel) score += 4;
    const diff = Math.abs(t.amount - amount);
    if (diff === 0) score += 3;
    else if (diff < Math.max(amount * 0.02, 1000)) score += 2;
    if (bankName && t.bankName === bankName && score > 0) score += 1;

    if (score > 0) {
      scores.set(t.categoryId, (scores.get(t.categoryId) ?? 0) + score);
    }
  }

  if (scores.size === 0) return undefined;
  return [...scores.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}
