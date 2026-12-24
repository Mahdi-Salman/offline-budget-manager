import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, MessageSquareText, Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Onboarding } from "@/components/Onboarding";
import { PageHeader } from "@/components/PageHeader";
import { AccountTabs } from "@/components/AccountTabs";
import { TransactionRow } from "@/components/TransactionRow";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { CategorizeDialog } from "@/components/CategorizeDialog";
import { SmsSyncCard } from "@/components/SmsSyncCard";
import { DEFAULT_MIN_AMOUNT_RIAL, useStore } from "@/lib/store";
import { accountKey, computeAccountBalances, computeTotalBalance } from "@/lib/balances";
import { formatAmount, toPersianDigits } from "@/lib/money";
import {
  currentJalaliMonthKey,
  formatJalaliDateTime,
  jalaliMonthLabel,
  jalaliMonthRange,
} from "@/lib/jalali";
import type { Transaction } from "@/lib/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "خرجینه — خانه" },
      {
        name: "description",
        content: "خلاصه خرج و درآمد این ماه، موجودی حساب‌ها، تراکنش‌های دسته‌بندی‌نشده و ثبت سریع.",
      },
      { property: "og:title", content: "خرجینه — مدیریت خرج از روی پیامک بانک" },
      {
        property: "og:description",
        content: "پیامک بانک را می‌خواند، موجودی را نگه می‌دارد، دسته‌بندی می‌کند و نمودار می‌سازد.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { data, ready } = useStore();
  const [active, setActive] = useState<Transaction | null>(null);
  const [queue, setQueue] = useState<Transaction[] | null>(null);
  const [queueIndex, setQueueIndex] = useState(0);
  const [selectedAccount, setSelectedAccount] = useState("all");
  const unit = data.settings.displayUnit;
  const minAmount = data.settings.minAmountRial ?? DEFAULT_MIN_AMOUNT_RIAL;
  const monthKey = currentJalaliMonthKey();

  const visibleTx = useMemo(
    () => data.transactions.filter((t) => t.source === "manual" || t.amount >= minAmount),
    [data.transactions, minAmount],
  );

  const balances = useMemo(() => computeAccountBalances(data.transactions), [data.transactions]);
  const totalBalance = useMemo(() => computeTotalBalance(balances), [balances]);

  const activeAccount = useMemo(
    () =>
      selectedAccount === "all"
        ? null
        : (balances.find((b) => b.key === selectedAccount) ?? null),
    [balances, selectedAccount],
  );

  const filteredTx = useMemo(
    () =>
      selectedAccount === "all"
        ? visibleTx
        : visibleTx.filter((t) => accountKey(t) === selectedAccount),
    [visibleTx, selectedAccount],
  );

  const stats = useMemo(() => {
    const { start, end } = jalaliMonthRange(monthKey);
    const inMonth = filteredTx.filter((t) => t.ts >= start && t.ts < end);
    const expense = inMonth
      .filter((t) => t.kind === "expense")
      .reduce((s, t) => s + t.amount, 0);
    const income = inMonth.filter((t) => t.kind === "income").reduce((s, t) => s + t.amount, 0);
    return { expense, income, net: income - expense, count: inMonth.length };
  }, [filteredTx, monthKey]);

  const allUncategorized = useMemo(
    () =>
      [...filteredTx]
        .filter((t) => !t.categoryId)
        .sort((a, b) => b.ts - a.ts),
    [filteredTx],
  );

  const recent = useMemo(
    () => [...filteredTx].sort((a, b) => b.ts - a.ts).slice(0, 6),
    [filteredTx],
  );

  const startQueue = (items: Transaction[]) => {
    if (items.length === 0) return;
    setQueue(items);
    setQueueIndex(0);
  };

  if (!ready) return <div className="p-6 text-sm text-muted-foreground">در حال بارگذاری…</div>;
  if (!data.settings.onboarded) return <Onboarding />;

  return (
    <div className="w-full min-w-0 space-y-5 overflow-x-clip pb-6">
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

      {balances.length > 0 ? (
        <AccountTabs
          accounts={balances}
          selected={selectedAccount}
          onSelect={setSelectedAccount}
        />
      ) : null}

      {balances.length > 0 ? (
        <section className="mx-4 rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Wallet className="size-4 text-primary" />
              {activeAccount ? `موجودی ${activeAccount.bankName}` : "مجموع موجودی همه حساب‌ها"}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {activeAccount
                ? formatJalaliDateTime(activeAccount.ts)
                : `${toPersianDigits(balances.length)} حساب`}
            </span>
          </div>
          <div className="num mt-2 text-2xl font-extrabold">
            {formatAmount(activeAccount ? activeAccount.balance : totalBalance, unit)}
          </div>
          {activeAccount?.account ? (
            <div dir="ltr" className="num mt-1 text-xs text-muted-foreground">
              {activeAccount.account}
            </div>
          ) : null}
          {!activeAccount && balances.length > 1 ? (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {balances.map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setSelectedAccount(b.key)}
                  className="min-w-40 shrink-0 rounded-xl border border-border bg-secondary/40 p-2.5 text-right transition active:scale-[0.98]"
                >
                  <div className="truncate text-xs font-medium">{b.bankName}</div>
                  {b.account ? (
                    <div dir="ltr" className="num truncate text-[10px] text-muted-foreground">
                      ••••{b.account.slice(-4)}
                    </div>
                  ) : null}
                  <div className="num mt-1 text-sm font-bold">{formatAmount(b.balance, unit)}</div>
                </button>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 px-4">
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ArrowUpRight className="size-4 shrink-0 text-destructive" />
            <span className="truncate">خرج این ماه</span>
          </div>
          <div className="num mt-2 truncate text-lg font-extrabold">
            {formatAmount(stats.expense, unit, false)}
          </div>
          <div className="text-[10px] text-muted-foreground">
            {unit === "IRT" ? "تومان" : "ریال"}
          </div>
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ArrowDownLeft className="size-4 shrink-0 text-success" />
            <span className="truncate">واریز این ماه</span>
          </div>
          <div className="num mt-2 truncate text-lg font-extrabold text-success">
            {formatAmount(stats.income, unit, false)}
          </div>
          <div className="text-[10px] text-muted-foreground">
            {unit === "IRT" ? "تومان" : "ریال"}
          </div>
        </div>
      </div>

      {stats.count > 0 ? (
        <div className="mx-4 flex items-center justify-between gap-2 rounded-xl bg-secondary/40 px-3.5 py-2 text-xs">
          <span className="truncate text-muted-foreground">تراز این ماه (واریز − خرج)</span>
          <span
            className={`num shrink-0 font-bold ${
              stats.net >= 0 ? "text-success" : "text-destructive"
            }`}
          >
            {stats.net >= 0 ? "+" : "−"} {formatAmount(Math.abs(stats.net), unit)}
          </span>
        </div>
      ) : null}

      <div className="px-4">
        <SmsSyncCard onSynced={(added) => startQueue(added)} />
      </div>

      {allUncategorized.length > 0 ? (
        <section className="space-y-2 px-4">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-primary/30 bg-primary/5 p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <MessageSquareText className="size-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-primary">
                  {toPersianDigits(allUncategorized.length)} تراکنش منتظر توضیح توست
                </div>
                <div className="truncate text-[11px] text-muted-foreground">
                  بگو هر کدام برای چی بوده تا نمودارها دقیق شود
                </div>
              </div>
            </div>
            <Button size="sm" className="shrink-0" onClick={() => startQueue(allUncategorized)}>
              شروع
            </Button>
          </div>
          <div className="space-y-2">
            {allUncategorized.slice(0, 5).map((t) => (
              <TransactionRow key={t.id} tx={t} onClick={setActive} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-2 px-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">
            {activeAccount ? `تراکنش‌های ${activeAccount.bankName}` : "آخرین تراکنش‌ها"}
          </h2>
          <Link to="/transactions" className="text-xs text-primary">
            همه
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            هنوز تراکنشی بالای ۱۰,۰۰۰ تومان ثبت نشده.
          </p>
        ) : (
          <div className="space-y-2">
            {recent.map((t) => (
              <TransactionRow key={t.id} tx={t} onClick={setActive} />
            ))}
          </div>
        )}
      </section>

      <CategorizeDialog
        tx={queue ? null : active}
        queue={queue ?? undefined}
        queueIndex={queueIndex}
        onNext={() => setQueueIndex((i) => i + 1)}
        onOpenChange={(open) => {
          if (!open) {
            setActive(null);
            setQueue(null);
            setQueueIndex(0);
          }
        }}
      />
    </div>
  );
}
