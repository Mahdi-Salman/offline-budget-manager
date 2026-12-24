import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { AccountTabs } from "@/components/AccountTabs";
import { TransactionRow } from "@/components/TransactionRow";
import { CategorizeDialog } from "@/components/CategorizeDialog";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { DEFAULT_MIN_AMOUNT_RIAL, useStore } from "@/lib/store";
import { accountKey, computeAccountBalances } from "@/lib/balances";
import { formatAmount, toPersianDigits } from "@/lib/money";
import { formatJalaliLong, jalaliMonthKey, jalaliMonthLabel } from "@/lib/jalali";
import type { Transaction } from "@/lib/types";

export const Route = createFileRoute("/transactions")({
  head: () => ({
    meta: [
      { title: "تراکنش‌ها — خرجینه" },
      {
        name: "description",
        content: "همه واریز و برداشت‌ها به تفکیک هر بانک و کارت با فیلتر ماه، دسته و جستجو.",
      },
      { property: "og:title", content: "تراکنش‌ها — خرجینه" },
      { property: "og:description", content: "لیست کامل تراکنش‌های بانکی با فیلتر و جستجو." },
    ],
  }),
  component: TransactionsPage,
});

function TransactionsPage() {
  const { data, deleteTransaction } = useStore();
  const unit = data.settings.displayUnit;
  const minAmount = data.settings.minAmountRial ?? DEFAULT_MIN_AMOUNT_RIAL;

  const [active, setActive] = useState<Transaction | null>(null);
  const [selectedAccount, setSelectedAccount] = useState("all");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [kind, setKind] = useState("all");
  const [month, setMonth] = useState("all");

  const balances = useMemo(() => computeAccountBalances(data.transactions), [data.transactions]);
  const activeAccount = useMemo(
    () =>
      selectedAccount === "all"
        ? null
        : (balances.find((b) => b.key === selectedAccount) ?? null),
    [balances, selectedAccount],
  );

  // نادیده گرفتن تراکنش‌های پیامکی زیر ۱۰,۰۰۰ تومان (۱۰۰,۰۰۰ ریال)
  const eligible = useMemo(
    () => data.transactions.filter((t) => t.source === "manual" || t.amount >= minAmount),
    [data.transactions, minAmount],
  );

  const months = useMemo(() => {
    const set = new Set(eligible.map((t) => jalaliMonthKey(t.ts)));
    return [...set].sort().reverse();
  }, [eligible]);

  const list = useMemo(() => {
    return eligible
      .filter((t) => {
        if (selectedAccount !== "all" && accountKey(t) !== selectedAccount) return false;
        if (kind !== "all" && t.kind !== kind) return false;
        if (cat === "none" ? Boolean(t.categoryId) : cat !== "all" && t.categoryId !== cat)
          return false;
        if (month !== "all" && jalaliMonthKey(t.ts) !== month) return false;
        if (query) {
          const q = query.trim();
          const hay = `${t.note ?? ""} ${t.bankName ?? ""} ${t.raw ?? ""} ${t.amount}`;
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.ts - a.ts);
  }, [eligible, selectedAccount, kind, cat, month, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of list) {
      const key = formatJalaliLong(t.ts);
      map.set(key, [...(map.get(key) ?? []), t]);
    }
    return [...map.entries()];
  }, [list]);

  return (
    <div className="w-full min-w-0 space-y-4 overflow-x-clip pb-6">
      <PageHeader
        title="تراکنش‌ها"
        subtitle={`${toPersianDigits(list.length)} مورد (بالای ۱۰ هزار تومان)`}
        action={
          <AddTransactionDialog
            trigger={
              <Button size="icon" className="rounded-full">
                <Plus className="size-5" />
              </Button>
            }
            onCreated={setActive}
          />
        }
      />

      {balances.length > 0 ? (
        <AccountTabs
          accounts={balances}
          selected={selectedAccount}
          onSelect={setSelectedAccount}
        />
      ) : null}

      {activeAccount ? (
        <div className="mx-4 flex items-center justify-between gap-2 rounded-2xl border border-primary/25 bg-primary/5 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Wallet className="size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">{activeAccount.bankName}</div>
              {activeAccount.account ? (
                <div dir="ltr" className="num truncate text-[10px] text-muted-foreground">
                  {activeAccount.account}
                </div>
              ) : null}
            </div>
          </div>
          <div className="num shrink-0 text-sm font-extrabold">
            {formatAmount(activeAccount.balance, unit)}
          </div>
        </div>
      ) : null}

      <div className="w-full min-w-0 space-y-2 px-4">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجو در یادداشت، بانک یا متن پیامک"
          className="w-full"
        />
        <div className="grid grid-cols-3 gap-2">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-full min-w-0 text-xs">
              <SelectValue placeholder="ماه" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه ماه‌ها</SelectItem>
              {months.map((m) => (
                <SelectItem key={m} value={m}>
                  {jalaliMonthLabel(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={cat} onValueChange={setCat}>
            <SelectTrigger className="w-full min-w-0 text-xs">
              <SelectValue placeholder="دسته" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه دسته‌ها</SelectItem>
              <SelectItem value="none">بدون دسته</SelectItem>
              {data.categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger className="w-full min-w-0 text-xs">
              <SelectValue placeholder="نوع" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه</SelectItem>
              <SelectItem value="expense">برداشت</SelectItem>
              <SelectItem value="income">واریز</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="w-full min-w-0 space-y-4 px-4">
        {grouped.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            تراکنشی در این فیلتر پیدا نشد.
          </p>
        ) : (
          grouped.map(([day, items]) => (
            <section key={day} className="w-full min-w-0 space-y-2">
              <h2 className="text-xs font-semibold text-muted-foreground">{day}</h2>
              <div className="space-y-2">
                {items.map((t) => (
                  <TransactionRow
                    key={t.id}
                    tx={t}
                    onClick={setActive}
                    onDelete={(tx) => deleteTransaction(tx.id)}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </div>

      <CategorizeDialog tx={active} onOpenChange={(o) => !o && setActive(null)} />
    </div>
  );
}
