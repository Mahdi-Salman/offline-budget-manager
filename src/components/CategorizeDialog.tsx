import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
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
import { formatAmount, toPersianDigits } from "@/lib/money";
import { formatJalaliDateTime } from "@/lib/jalali";
import { useStore } from "@/lib/store";
import { suggestCategory } from "@/lib/import";
import type { Transaction } from "@/lib/types";

interface CategorizeDialogProps {
  /** حالت تک‌تراکنش */
  tx?: Transaction | null | undefined;
  /** حالت صف (ویزارد تعاملی برای چند تراکنش پشت سر هم) */
  queue?: Transaction[] | undefined;
  queueIndex?: number | undefined;
  onNext?: (() => void) | undefined;
  onOpenChange: (open: boolean) => void;
}

export function CategorizeDialog({
  tx: singleTx = null,
  queue,
  queueIndex = 0,
  onNext,
  onOpenChange,
}: CategorizeDialogProps) {
  const { data, updateTransaction } = useStore();
  const unit = data.settings.displayUnit;

  const isQueue = Array.isArray(queue) && queue.length > 0;
  const tx = isQueue ? (queue[queueIndex] ?? null) : singleTx;
  const remaining = isQueue ? queue.length - queueIndex : 0;

  const suggested = useMemo(
    () =>
      tx
        ? suggestCategory(data.transactions, tx.amount, tx.channel, tx.kind, tx.bankName)
        : undefined,
    [tx, data.transactions],
  );

  const [selected, setSelected] = useState<string | undefined>();
  const [note, setNote] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [lastTxId, setLastTxId] = useState<string | null>(null);

  if (tx && tx.id !== lastTxId) {
    setLastTxId(tx.id);
    setSelected(tx.categoryId ?? suggested);
    setNote(tx.note ?? "");
    setShowRaw(false);
  } else if (!tx && lastTxId !== null) {
    setLastTxId(null);
  }

  const categories = useMemo(
    () => data.categories.filter((c) => c.kind === "both" || !tx || c.kind === tx.kind),
    [data.categories, tx],
  );

  const noteSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const t of data.transactions) {
      if (t.note && (!selected || t.categoryId === selected)) set.add(t.note);
    }
    return [...set].slice(0, 10);
  }, [data.transactions, selected]);

  const titleText = useMemo(() => {
    if (!tx) return "این تراکنش برای چه بود؟";
    const amt = formatAmount(tx.amount, unit);
    return tx.kind === "income"
      ? `این ${amt} که اومد حسابت برای چی بود؟`
      : `این ${amt} که خرج کردی برای کدوم دسته بود؟`;
  }, [tx, unit]);

  const advanceOrClose = () => {
    if (isQueue && queueIndex + 1 < queue.length && onNext) {
      onNext();
    } else {
      onOpenChange(false);
    }
  };

  const save = () => {
    if (!tx) return;
    updateTransaction(tx.id, { categoryId: selected, note: note.trim() || undefined });
    advanceOrClose();
  };

  return (
    <Dialog open={tx !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-right">
          {isQueue ? (
            <div className="mb-1 flex items-center justify-between text-[11px] text-primary">
              <span className="font-semibold">
                پرسش {toPersianDigits(queueIndex + 1)} از {toPersianDigits(queue.length)}
              </span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5">
                {toPersianDigits(remaining)} مورد باقی مانده
              </span>
            </div>
          ) : null}
          <DialogTitle className="leading-relaxed">{titleText}</DialogTitle>
          <DialogDescription>
            {tx ? (
              <span className="num block space-y-0.5">
                <span>
                  {tx.bankName || "بانک نامشخص"} · {formatJalaliDateTime(tx.ts)}
                </span>
                {tx.balance !== undefined ? (
                  <span className="block text-[11px]">
                    مانده پس از تراکنش: <b>{formatAmount(tx.balance, unit)}</b>
                  </span>
                ) : null}
              </span>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        {tx?.raw ? (
          <div className="rounded-xl border border-border bg-secondary/30 px-3 py-2">
            <button
              type="button"
              onClick={() => setShowRaw((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] text-muted-foreground"
            >
              <span>متن پیامک اصلی</span>
              {showRaw ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            </button>
            {showRaw ? (
              <p dir="auto" className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed">
                {tx.raw}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="grid max-h-60 grid-cols-4 gap-2 overflow-y-auto py-1">
          {categories.map((c) => {
            const Icon = categoryIcon(c.icon);
            const active = selected === c.id;
            const isSuggested = suggested === c.id && !tx?.categoryId;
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
                <span className="truncate">{c.name}</span>
                {active ? (
                  <Check className="absolute top-1 left-1 size-3 text-primary" />
                ) : isSuggested ? (
                  <Sparkles className="absolute top-1 left-1 size-3 text-primary" />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <Label htmlFor="note">توضیحات (دقیقاً برای چی بود؟)</Label>
          <Input
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && selected) save();
            }}
            placeholder={
              tx?.kind === "income"
                ? "مثلاً حقوق، تسویه رفیق، فروش وسایل"
                : "مثلاً کباب رستوران، شارژ باشگاه، قسط وام"
            }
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
            {isQueue && queueIndex + 1 < queue.length ? "ذخیره و بعدی" : "ذخیره"}
          </Button>
          {isQueue && queueIndex + 1 < queue.length ? (
            <Button variant="secondary" onClick={advanceOrClose}>
              رد کردن
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            بعداً
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
