import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Onboarding } from "@/components/Onboarding";
import { PageHeader } from "@/components/PageHeader";
import { TransactionRow } from "@/components/TransactionRow";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { CategorizeDialog } from "@/components/CategorizeDialog";
import { SmsSyncCard } from "@/components/SmsSyncCard";
import { useStore } from "@/lib/store";
import { formatAmount } from "@/lib/money";
import { currentJalaliMonthKey, jalaliMonthLabel, jalaliMonthRange } from "@/lib/jalali";
import type { Transaction } from "@/lib/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "خرجینه — خانه" },
      {
        name: "description",
        content: "خلاصه خرج و درآمد این ماه، تراکنش‌های دسته‌بندی‌نشده و ثبت سریع تراکنش.",
      },
      { property: "og:title", content: "خرجینه — مدیریت خرج از روی پیامک بانک" },
      {
        property: "og:description",
        content: "پیامک بانک را می‌خواند، دسته‌بندی می‌کند و نمودار خرج می‌سازد.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { data, ready } = useStore();
  const [active, setActive] = useState<Transaction | null>(null);
  const unit = data.settings.displayUnit;
  const monthKey = currentJalaliMonthKey();

  const stats = useMemo(() => {
    const { start, end } = jalaliMonthRange(monthKey);
    const inMonth = data.transactions.filter((t) => t.ts >= start && t.ts < end);
    const expense = inMonth
      .filter((t) => t.kind === "expense")
      .reduce((s, t) => s + t.amount, 0);
    const income = inMonth.filter((t) => t.kind === "income").reduce((s, t) => s + t.amount, 0);
    return { expense, income, count: inMonth.length };
  }, [data.transactions, monthKey]);

  const uncategorized = useMemo(
    () => data.transactions.filter((t) => !t.categoryId).slice(0, 6),
    [data.transactions],
  );

  const recent = useMemo(
    () => [...data.transactions].sort((a, b) => b.ts - a.ts).slice(0, 5),
    [data.transactions],
  );

  const balances = useMemo(() => {
    const map = new Map<string, { name: string; balance: number; ts: number }>();
    for (const t of data.transactions) {
      if (t.balance === undefined || !t.bankName) continue;
      const key = t.account ? `${t.bankName}-${t.account}` : t.bankName;
      const prev = map.get(key);
      if (!prev || t.ts > prev.ts) map.set(key, { name: t.bankName, balance: t.balance, ts: t.ts });
    }
    return [...map.values()];
  }, [data.transactions]);

  if (!ready) return <div className="p-6 text-sm text-muted-foreground">در حال بارگذاری…</div>;
  if (!data.settings.onboarded) return <Onboarding />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="خرجینه"
        subtitle={jalaliMonthLabel(monthKey)}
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

      <div className="grid grid-cols-2 gap-3 px-4">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ArrowUpRight className="size-4 text-destructive" />
            خرج این ماه
          </div>
          <div className="num mt-2 text-lg font-extrabold">
            {formatAmount(stats.expense, unit, false)}
          </div>
          <div className="text-[10px] text-muted-foreground">
            {unit === "IRT" ? "تومان" : "ریال"}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ArrowDownLeft className="size-4 text-success" />
            واریز این ماه
          </div>
          <div className="num mt-2 text-lg font-extrabold text-success">
            {formatAmount(stats.income, unit, false)}
          </div>
          <div className="text-[10px] text-muted-foreground">
            {unit === "IRT" ? "تومان" : "ریال"}
          </div>
        </div>
      </div>

      <div className="px-4">
        <SmsSyncCard />
      </div>

      {balances.length > 0 ? (
        <section className="space-y-2 px-4">
          <h2 className="text-sm font-bold">آخرین مانده حساب‌ها</h2>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {balances.map((b) => (
              <div
                key={b.name + b.ts}
                className="min-w-40 shrink-0 rounded-2xl border border-border bg-card p-3"
              >
                <div className="text-xs text-muted-foreground">{b.name}</div>
                <div className="num mt-1 text-sm font-bold">{formatAmount(b.balance, unit)}</div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {uncategorized.length > 0 ? (
        <section className="space-y-2 px-4">
          <h2 className="text-sm font-bold text-primary">
            منتظر دسته‌بندی ({uncategorized.length})
          </h2>
          <div className="space-y-2">
            {uncategorized.map((t) => (
              <TransactionRow key={t.id} tx={t} onClick={setActive} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-2 px-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">آخرین تراکنش‌ها</h2>
          <Link to="/transactions" className="text-xs text-primary">
            همه
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            هنوز تراکنشی ثبت نشده. با دکمه + یک پیامک بانک بچسبان.
          </p>
        ) : (
          <div className="space-y-2">
            {recent.map((t) => (
              <TransactionRow key={t.id} tx={t} onClick={setActive} />
            ))}
          </div>
        )}
      </section>

      <CategorizeDialog tx={active} onOpenChange={(o) => !o && setActive(null)} />
    </div>
  );
}
