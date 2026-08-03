import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { categoryIcon } from "@/lib/icons";
import { formatAmount } from "@/lib/money";
import { formatJalaliDateTime } from "@/lib/jalali";
import { useStore } from "@/lib/store";
import { suggestCategory } from "@/lib/import";
import type { Transaction } from "@/lib/types";

export function CategorizeDialog({
  tx,
  onOpenChange,
}: {
  tx: Transaction | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data, updateTransaction } = useStore();
  const unit = data.settings.displayUnit;

  const suggested = useMemo(
    () => (tx ? suggestCategory(data.transactions, tx.amount, tx.channel) : undefined),
    [tx, data.transactions],
  );

  const [selected, setSelected] = useState<string | undefined>();
  const [note, setNote] = useState("");
  const [lastTxId, setLastTxId] = useState<string | null>(null);

  // همگام‌سازی فرم با تراکنش جاری بدون افکت اضافه
  if (tx && tx.id !== lastTxId) {
    setLastTxId(tx.id);
    setSelected(tx.categoryId ?? suggested);
    setNote(tx.note ?? "");
  }

  const categories = useMemo(
    () =>
      data.categories.filter((c) => c.kind === "both" || !tx || c.kind === tx.kind),
    [data.categories, tx],
  );

  const noteSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const t of data.transactions) {
      if (t.note && (!selected || t.categoryId === selected)) set.add(t.note);
    }
    return [...set].slice(0, 12);
  }, [data.transactions, selected]);

  const save = () => {
    if (!tx) return;
    updateTransaction(tx.id, { categoryId: selected, note: note.trim() || undefined });
    onOpenChange(false);
  };

  return (
    <Dialog open={tx !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-right">
          <DialogTitle>این تراکنش برای چه بود؟</DialogTitle>
          <DialogDescription>
            {tx ? (
              <span className="num">
                {tx.kind === "expense" ? "برداشت " : "واریز "}
                {formatAmount(tx.amount, unit)} — {formatJalaliDateTime(tx.ts)}
              </span>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="grid max-h-64 grid-cols-4 gap-2 overflow-y-auto py-1">
          {categories.map((c) => {
            const Icon = categoryIcon(c.icon);
            const active = selected === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected(c.id)}
                className={`relative flex flex-col items-center gap-1 rounded-xl border p-2 text-[11px] transition ${
                  active ? "border-primary bg-primary/10" : "border-border bg-secondary/40"
                }`}
              >
                <span
                  className="flex size-8 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${c.color}22`, color: c.color }}
                >
                  <Icon className="size-4" />
                </span>
                {c.name}
                {active ? (
                  <Check className="absolute top-1 left-1 size-3 text-primary" />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <Label htmlFor="note">دقیقاً برای چی؟</Label>
          <Input
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="مثلاً کباب رستوران، شارژ باشگاه، قسط وام"
          />
          {noteSuggestions.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {noteSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNote(s)}
                  className="rounded-full bg-secondary px-2.5 py-1 text-[11px] text-secondary-foreground"
                >
                  {s}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex gap-2 pt-2">
          <Button className="flex-1" onClick={save} disabled={!selected}>
            ذخیره
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            بعداً
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
