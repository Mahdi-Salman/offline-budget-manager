import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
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
import { TransactionRow } from "@/components/TransactionRow";
import { CategorizeDialog } from "@/components/CategorizeDialog";
import { AddTransactionDialog } from "@/components/AddTransactionDialog";
import { useStore } from "@/lib/store";
import { formatJalaliLong, jalaliMonthKey, jalaliMonthLabel } from "@/lib/jalali";
import type { Transaction } from "@/lib/types";

export const Route = createFileRoute("/transactions")({
  head: () => ({
    meta: [
      { title: "تراکنش‌ها — خرجینه" },
      {
        name: "description",
        content: "همه واریز و برداشت‌ها با فیلتر ماه، دسته، بانک و جستجو در متن.",
      },
      { property: "og:title", content: "تراکنش‌ها — خرجینه" },
      { property: "og:description", content: "لیست کامل تراکنش‌های بانکی با فیلتر و جستجو." },
    ],
  }),
  component: TransactionsPage,
});

function TransactionsPage() {
  const { data, deleteTransaction } = useStore();
  const [active, setActive] = useState<Transaction | null>(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [kind, setKind] = useState("all");
  const [month, setMonth] = useState("all");

  const months = useMemo(() => {
    const set = new Set(data.transactions.map((t) => jalaliMonthKey(t.ts)));
    return [...set].sort().reverse();
  }, [data.transactions]);

  const list = useMemo(() => {
    return data.transactions
      .filter((t) => {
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
  }, [data.transactions, kind, cat, month, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of list) {
      const key = formatJalaliLong(t.ts);
      map.set(key, [...(map.get(key) ?? []), t]);
    }
    return [...map.entries()];
  }, [list]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="تراکنش‌ها"
        subtitle={`${list.length} مورد`}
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

      <div className="space-y-2 px-4">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجو در یادداشت، بانک یا متن پیامک"
        />
        <div className="grid grid-cols-3 gap-2">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger>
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
            <SelectTrigger>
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
            <SelectTrigger>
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

      <div className="space-y-4 px-4">
        {grouped.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            چیزی پیدا نشد.
          </p>
        ) : (
          grouped.map(([day, items]) => (
            <section key={day} className="space-y-2">
              <h2 className="text-xs font-semibold text-muted-foreground">{day}</h2>
              {items.map((t) => (
                <div key={t.id} className="flex items-center gap-2">
                  <div className="flex-1">
                    <TransactionRow tx={t} onClick={setActive} />
                  </div>
                  <button
                    type="button"
                    aria-label="حذف تراکنش"
                    onClick={() => deleteTransaction(t.id)}
                    className="rounded-full p-2 text-muted-foreground"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </section>
          ))
        )}
      </div>

      <CategorizeDialog tx={active} onOpenChange={(o) => !o && setActive(null)} />
    </div>
  );
}
