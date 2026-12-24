import { ChevronLeft, Trash2 } from "lucide-react";
import { categoryIcon } from "@/lib/icons";
import { formatJalali } from "@/lib/jalali";
import { formatAmount } from "@/lib/money";
import { useStore } from "@/lib/store";
import type { Transaction } from "@/lib/types";

export function TransactionRow({
  tx,
  onClick,
  onDelete,
}: {
  tx: Transaction;
  onClick?: (tx: Transaction) => void;
  onDelete?: (tx: Transaction) => void;
}) {
  const { data } = useStore();
  const unit = data.settings.displayUnit;
  const cat = data.categories.find((c) => c.id === tx.categoryId);
  const Icon = categoryIcon(cat?.icon);
  const income = tx.kind === "income";

  return (
    <div className="flex w-full min-w-0 items-center gap-2 overflow-hidden rounded-2xl border border-border bg-card p-3 transition">
      <button
        type="button"
        onClick={() => onClick?.(tx)}
        className="flex min-w-0 flex-1 items-center gap-3 text-right active:opacity-80"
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

        <span className="min-w-0 flex-1 overflow-hidden">
          <span className="block truncate text-sm font-semibold">
            {tx.note || cat?.name || "بدون دسته"}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {tx.bankName || "دستی"} · {formatJalali(tx.ts)}
            {cat && tx.note ? ` · ${cat.name}` : ""}
          </span>
        </span>

        <span className="shrink-0 text-left">
          <span
            className={`num block whitespace-nowrap text-sm font-bold ${
              income ? "text-success" : "text-foreground"
            }`}
          >
            {income ? "+" : "−"} {formatAmount(tx.amount, unit, false)}
          </span>
          {!cat ? (
            <span className="block whitespace-nowrap text-[10px] text-primary">
              دسته‌بندی نشده
            </span>
          ) : (
            <span className="block whitespace-nowrap text-[10px] text-muted-foreground">
              {unit === "IRT" ? "تومان" : "ریال"}
            </span>
          )}
        </span>

        {!onDelete ? <ChevronLeft className="size-4 shrink-0 text-muted-foreground" /> : null}
      </button>

      {onDelete ? (
        <button
          type="button"
          aria-label="حذف تراکنش"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(tx);
          }}
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive active:scale-95"
        >
          <Trash2 className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
