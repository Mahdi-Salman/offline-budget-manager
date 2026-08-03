import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { useStore } from "@/lib/store";
import { formatAmount, shortAmount, toPersianDigits } from "@/lib/money";
import {
  currentJalaliMonthKey,
  jalaliMonthKey,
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
        content: "سهم هر دسته از خرج ماه، مقایسه ماه‌ها و روند مانده حساب.",
      },
      { property: "og:title", content: "نمودارها — خرجینه" },
      { property: "og:description", content: "ببین بیشتر خرجت برای چه چیزی بوده است." },
    ],
  }),
  component: ChartsPage,
});

function ChartsPage() {
  const { data } = useStore();
  const unit = data.settings.displayUnit;
  const [month, setMonth] = useState(currentJalaliMonthKey());

  const monthTx = useMemo(() => {
    const { start, end } = jalaliMonthRange(month);
    return data.transactions.filter((t) => t.ts >= start && t.ts < end);
  }, [data.transactions, month]);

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
        return { id, name: c?.name ?? "بدون دسته", color: c?.color ?? "#64748b", value };
      })
      .sort((a, b) => b.value - a.value);
  }, [monthTx, data.categories]);

  const totalExpense = byCategory.reduce((s, c) => s + c.value, 0);

  const monthly = useMemo(() => {
    const keys: string[] = [];
    for (let i = 5; i >= 0; i -= 1) keys.push(shiftMonthKey(month, -i));
    return keys.map((k) => {
      const { start, end } = jalaliMonthRange(k);
      const inRange = data.transactions.filter((t) => t.ts >= start && t.ts < end);
      return {
        key: k,
        label: jalaliMonthLabel(k).split(" ")[0] ?? k,
        expense: inRange.filter((t) => t.kind === "expense").reduce((s, t) => s + t.amount, 0),
        income: inRange.filter((t) => t.kind === "income").reduce((s, t) => s + t.amount, 0),
      };
    });
  }, [data.transactions, month]);

  const balanceTrend = useMemo(
    () =>
      [...data.transactions]
        .filter((t) => t.balance !== undefined)
        .sort((a, b) => a.ts - b.ts)
        .slice(-30)
        .map((t) => ({ ts: t.ts, balance: t.balance ?? 0, label: jalaliMonthKey(t.ts) })),
    [data.transactions],
  );

  const display = (v: number) => (unit === "IRT" ? v / 10 : v);

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title="نمودارها" subtitle="خرج‌هایت را ببین" />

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

      <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">سهم دسته‌ها از خرج</h2>
        {totalExpense === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            این ماه خرجی ثبت نشده است.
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
              {byCategory.slice(0, 5).map((c) => (
                <li key={c.id} className="flex items-center gap-2 text-xs">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="flex-1">{c.name}</span>
                  <span className="num text-muted-foreground">
                    {toPersianDigits(Math.round((c.value / totalExpense) * 100))}٪
                  </span>
                  <span className="num font-semibold">{shortAmount(c.value, unit)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">مقایسه ۶ ماه اخیر</h2>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly.map((m) => ({ ...m, e: display(m.expense), i: display(m.income) }))}>
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(v: number) => toPersianDigits(Math.round(v).toLocaleString("en-US"))}
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: 12,
                  direction: "rtl",
                }}
              />
              <Bar dataKey="e" name="خرج" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
              <Bar dataKey="i" name="واریز" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {balanceTrend.length > 1 ? (
        <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-bold">روند مانده حساب</h2>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={balanceTrend.map((b) => ({ ...b, v: display(b.balance) }))}>
                <Tooltip
                  formatter={(v: number) => toPersianDigits(Math.round(v).toLocaleString("en-US"))}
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
                  stroke="var(--chart-5)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      ) : null}
    </div>
  );
}
