import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { AccountTabs } from "@/components/AccountTabs";
import { DEFAULT_MIN_AMOUNT_RIAL, useStore } from "@/lib/store";
import { accountKey, computeAccountBalances, computeBalanceTrend } from "@/lib/balances";
import { formatAmount, shortAmount, toPersianDigits, unitLabel } from "@/lib/money";
import {
  currentJalaliMonthKey,
  formatJalali,
  jalaliMonthLabel,
  jalaliMonthRange,
  shiftMonthKey,
} from "@/lib/jalali";

export const Route = createFileRoute("/charts")({
  head: () => ({
    meta: [
      { title: "نمودارها — خرجینه" },
      {
        name: "description",
        content: "سهم هر دسته از خرج ماه، بودجه در برابر خرج، مقایسه ماه‌ها و روند مانده به تفکیک حساب.",
      },
      { property: "og:title", content: "نمودارها — خرجینه" },
      { property: "og:description", content: "ببین بیشتر خرجت در هر حساب برای چه چیزی بوده است." },
    ],
  }),
  component: ChartsPage,
});

function ChartsPage() {
  const { data } = useStore();
  const unit = data.settings.displayUnit;
  const minAmount = data.settings.minAmountRial ?? DEFAULT_MIN_AMOUNT_RIAL;

  const [month, setMonth] = useState(currentJalaliMonthKey());
  const [selectedAccount, setSelectedAccount] = useState("all");

  const accounts = useMemo(() => computeAccountBalances(data.transactions), [data.transactions]);

  const scopedTransactions = useMemo(() => {
    return data.transactions.filter((t) => {
      if (t.source !== "manual" && t.amount < minAmount) return false;
      if (selectedAccount !== "all" && accountKey(t) !== selectedAccount) return false;
      return true;
    });
  }, [data.transactions, selectedAccount, minAmount]);

  const monthTx = useMemo(() => {
    const { start, end } = jalaliMonthRange(month);
    return scopedTransactions.filter((t) => t.ts >= start && t.ts < end);
  }, [scopedTransactions, month]);

  const monthExpense = useMemo(
    () => monthTx.filter((t) => t.kind === "expense").reduce((s, t) => s + t.amount, 0),
    [monthTx],
  );
  const monthIncome = useMemo(
    () => monthTx.filter((t) => t.kind === "income").reduce((s, t) => s + t.amount, 0),
    [monthTx],
  );
  const monthNet = monthIncome - monthExpense;

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of monthTx) {
      if (t.kind !== "expense") continue;
      const key = t.categoryId ?? "none";
      map.set(key, (map.get(key) ?? 0) + t.amount);
    }
    return [...map.entries()]
      .map(([id, value]) => {
        const c = data.categories.find((x) => x.id === id);
        return {
          id,
          name: c?.name ?? "بدون دسته",
          color: c?.color ?? "#64748b",
          value,
          budget: c?.budget,
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [monthTx, data.categories]);

  const budgetedCategories = useMemo(() => {
    return data.categories
      .filter((c) => typeof c.budget === "number" && c.budget > 0 && c.kind !== "income")
      .map((c) => {
        const spent = monthTx
          .filter((t) => t.kind === "expense" && t.categoryId === c.id)
          .reduce((s, t) => s + t.amount, 0);
        const pct = Math.round((spent / c.budget!) * 100);
        return { ...c, spent, pct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [data.categories, monthTx]);

  const monthly = useMemo(() => {
    const keys: string[] = [];
    for (let i = 5; i >= 0; i -= 1) keys.push(shiftMonthKey(month, -i));
    return keys.map((k) => {
      const { start, end } = jalaliMonthRange(k);
      const inRange = scopedTransactions.filter((t) => t.ts >= start && t.ts < end);
      return {
        key: k,
        label: jalaliMonthLabel(k).split(" ")[0] ?? k,
        expense: inRange.filter((t) => t.kind === "expense").reduce((s, t) => s + t.amount, 0),
        income: inRange.filter((t) => t.kind === "income").reduce((s, t) => s + t.amount, 0),
      };
    });
  }, [scopedTransactions, month]);

  const balanceTrend = useMemo(
    () =>
      computeBalanceTrend(data.transactions, selectedAccount, 40).map((b) => ({
        ...b,
        label: formatJalali(b.ts).slice(5),
      })),
    [data.transactions, selectedAccount],
  );

  const activeAccount = useMemo(
    () =>
      selectedAccount === "all"
        ? null
        : (accounts.find((a) => a.key === selectedAccount) ?? null),
    [accounts, selectedAccount],
  );

  const display = (v: number) => (unit === "IRT" ? v / 10 : v);
  const uLabel = unitLabel(unit);

  return (
    <div className="w-full min-w-0 space-y-5 overflow-x-clip pb-6">
      <PageHeader
        title="نمودارها"
        subtitle={activeAccount ? activeAccount.bankName : "گزارش مالی همه حساب‌ها"}
      />

      {accounts.length > 0 ? (
        <AccountTabs
          accounts={accounts}
          selected={selectedAccount}
          onSelect={setSelectedAccount}
        />
      ) : null}

      <div className="mx-4 flex items-center justify-between rounded-2xl border border-border bg-card px-2 py-1.5">
        <button
          type="button"
          aria-label="ماه بعد"
          className="p-2"
          onClick={() => setMonth(shiftMonthKey(month, 1))}
        >
          <ChevronRight className="size-4" />
        </button>
        <span className="text-sm font-bold">{jalaliMonthLabel(month)}</span>
        <button
          type="button"
          aria-label="ماه قبل"
          className="p-2"
          onClick={() => setMonth(shiftMonthKey(month, -1))}
        >
          <ChevronLeft className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 px-4">
        <div className="min-w-0 rounded-2xl border border-border bg-card p-3 text-center">
          <div className="text-[10px] text-muted-foreground">خرج</div>
          <div className="num mt-1 truncate text-xs font-extrabold">
            {shortAmount(monthExpense, unit)}
          </div>
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-3 text-center">
          <div className="text-[10px] text-muted-foreground">واریز</div>
          <div className="num mt-1 truncate text-xs font-extrabold text-success">
            {shortAmount(monthIncome, unit)}
          </div>
        </div>
        <div className="min-w-0 rounded-2xl border border-border bg-card p-3 text-center">
          <div className="text-[10px] text-muted-foreground">تراز</div>
          <div
            className={`num mt-1 truncate text-xs font-extrabold ${
              monthNet >= 0 ? "text-success" : "text-destructive"
            }`}
          >
            {monthNet >= 0 ? "+" : "−"} {shortAmount(Math.abs(monthNet), unit)}
          </div>
        </div>
      </div>

      <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">سهم دسته‌ها از خرج</h2>
        {monthExpense === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            این ماه خرجی در این حساب ثبت نشده است.
          </p>
        ) : (
          <>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byCategory}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {byCategory.map((c) => (
                      <Cell key={c.id} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => formatAmount(v, unit)}
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      direction: "rtl",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2">
              {byCategory.slice(0, 7).map((c) => (
                <li key={c.id} className="flex items-center gap-2 text-xs">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="flex-1 truncate">{c.name}</span>
                  <span className="num shrink-0 text-muted-foreground">
                    {toPersianDigits(Math.round((c.value / monthExpense) * 100))}٪
                  </span>
                  <span className="num shrink-0 font-semibold">{shortAmount(c.value, unit)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {budgetedCategories.length > 0 ? (
        <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-bold">مصرف بودجه دسته‌ها</h2>
          <ul className="space-y-3">
            {budgetedCategories.map((c) => (
              <li key={c.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium">{c.name}</span>
                  <span
                    className={`num shrink-0 ${
                      c.pct > 100 ? "font-bold text-destructive" : "text-muted-foreground"
                    }`}
                  >
                    {shortAmount(c.spent, unit)} / {shortAmount(c.budget!, unit)} (
                    {toPersianDigits(c.pct)}٪)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, c.pct)}%`,
                      backgroundColor: c.pct > 100 ? "var(--destructive)" : c.color,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">مقایسه ۶ ماه اخیر</h2>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthly.map((m) => ({
                ...m,
                e: display(m.expense),
                i: display(m.income),
              }))}
            >
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis hide />
              <Tooltip
                formatter={(v: number) =>
                  `${toPersianDigits(Math.round(v).toLocaleString("en-US"))} ${uLabel}`
                }
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  direction: "rtl",
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="e" name="خرج" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="i" name="واریز" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {accounts.length > 0 ? (
        <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-bold">
            {activeAccount ? `روند مانده ${activeAccount.bankName}` : "روند مانده حساب‌ها"}
          </h2>
          {balanceTrend.length > 1 ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={balanceTrend.map((b) => ({ ...b, v: display(b.balance) }))}>
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis hide domain={["auto", "auto"]} />
                  <Tooltip
                    formatter={(v: number) =>
                      `${toPersianDigits(Math.round(v).toLocaleString("en-US"))} ${uLabel}`
                    }
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      direction: "rtl",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="v"
                    name="مانده"
                    stroke="var(--chart-5)"
                    strokeWidth={2.5}
                    dot={{ r: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-4 text-center text-xs text-muted-foreground">
              برای رسم نمودار روند، حداقل ۲ تراکنش دارای مانده حساب لازم است.
            </p>
          )}
        </section>
      ) : null}
    </div>
  );
}
