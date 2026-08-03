import { ChevronLeft } from "lucide-react";
import { categoryIcon } from "@/lib/icons";
import { formatJalali } from "@/lib/jalali";
import { formatAmount } from "@/lib/money";
import { useStore } from "@/lib/store";
import type { Transaction } from "@/lib/types";

export function TransactionRow({
  tx,
  onClick,
}: {
  tx: Transaction;
  onClick?: (tx: Transaction) => void;
}) {
  const { data } = useStore();
  const unit = data.settings.displayUnit;
  const cat = data.categories.find((c) => c.id === tx.categoryId);
  const Icon = categoryIcon(cat?.icon);
  const income = tx.kind === "income";

  return (
    <button
      type="button"
      onClick={() => onClick?.(tx)}
      className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-right transition active:scale-[0.99]"
    >
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-full"
        style={{
          backgroundColor: `${cat?.color ?? "#94a3b8"}22`,
          color: cat?.color ?? "#94a3b8",
        }}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {tx.note || cat?.name || "بدون دسته"}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {tx.bankName} · {formatJalali(tx.ts)}
          {cat && tx.note ? ` · ${cat.name}` : ""}
        </span>
      </span>
      <span className="shrink-0 text-left">
        <span
          className={`num block text-sm font-bold ${income ? "text-success" : "text-foreground"}`}
        >
          {income ? "+" : "−"} {formatAmount(tx.amount, unit, false)}
        </span>
        {!cat ? (
          <span className="text-[10px] text-primary">دسته‌بندی نشده</span>
        ) : (
          <span className="text-[10px] text-muted-foreground">
            {unit === "IRT" ? "تومان" : "ریال"}
          </span>
        )}
      </span>
      <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
