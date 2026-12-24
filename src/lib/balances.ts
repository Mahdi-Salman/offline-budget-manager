import type { Transaction } from "./types.ts";

export interface AccountBalance {
  key: string;
  bankId?: string | undefined;
  bankName: string;
  account?: string | undefined;
  balance: number; // ریال
  previousBalance?: number | undefined;
  delta?: number | undefined;
  ts: number;
}

export function accountKey(tx: Pick<Transaction, "bankName" | "bankId" | "account">): string {
  const bank = tx.bankId || tx.bankName || "unknown";
  return tx.account ? `${bank}::${tx.account}` : bank;
}

/**
 * آخرین موجودی هر حساب/بانک را از روی تراکنش‌هایی که فیلد `balance` دارند محاسبه می‌کند.
 */
export function computeAccountBalances(transactions: Transaction[]): AccountBalance[] {
  const grouped = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    if (typeof tx.balance !== "number" || !Number.isFinite(tx.balance)) continue;
    const key = accountKey(tx);
    const list = grouped.get(key);
    if (list) list.push(tx);
    else grouped.set(key, [tx]);
  }

  const result: AccountBalance[] = [];
  for (const [key, list] of grouped.entries()) {
    list.sort((a, b) => b.ts - a.ts || b.createdAt - a.createdAt);
    const latest = list[0]!;
    const prev = list[1];
    result.push({
      key,
      bankId: latest.bankId,
      bankName: latest.bankName || "نامشخص",
      account: latest.account,
      balance: latest.balance!,
      previousBalance: prev?.balance,
      delta: prev?.balance !== undefined ? latest.balance! - prev.balance : undefined,
      ts: latest.ts,
    });
  }

  return result.sort((a, b) => b.ts - a.ts);
}

export function computeTotalBalance(accounts: AccountBalance[]): number {
  return accounts.reduce((sum, a) => sum + a.balance, 0);
}

export interface BalanceTrendPoint {
  ts: number;
  balance: number; // ریال
  bankName: string;
  key: string;
}

export function computeBalanceTrend(
  transactions: Transaction[],
  filterKey?: string,
  limit = 40,
): BalanceTrendPoint[] {
  return transactions
    .filter((t) => {
      if (typeof t.balance !== "number" || !Number.isFinite(t.balance)) return false;
      if (filterKey && filterKey !== "all" && accountKey(t) !== filterKey) return false;
      return true;
    })
    .sort((a, b) => a.ts - b.ts || a.createdAt - b.createdAt)
    .slice(-limit)
    .map((t) => ({
      ts: t.ts,
      balance: t.balance!,
      bankName: t.bankName || "نامشخص",
      key: accountKey(t),
    }));
}
