import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/PageHeader";
import { useStore } from "@/lib/store";
import { CATEGORY_ICONS } from "@/lib/categories";
import { categoryIcon } from "@/lib/icons";
import { formatAmount, toPersianDigits, unitLabel } from "@/lib/money";
import { currentJalaliMonthKey, jalaliMonthRange } from "@/lib/jalali";
import type { Category, TxKind } from "@/lib/types";

export const Route = createFileRoute("/categories")({
  head: () => ({
    meta: [
      { title: "دسته‌بندی‌ها — خرجینه" },
      {
        name: "description",
        content: "ساخت و ویرایش دسته‌های برداشت، واریز یا هر دو، با رنگ، آیکون و سقف ماهانه.",
      },
      { property: "og:title", content: "دسته‌بندی‌ها — خرجینه" },
      { property: "og:description", content: "دسته‌های دلخواه خودت را بساز و بودجه تعیین کن." },
    ],
  }),
  component: CategoriesPage,
});

const COLORS = [
  "#f97316",
  "#eab308",
  "#ec4899",
  "#a855f7",
  "#22c55e",
  "#14b8a6",
  "#84cc16",
  "#ef4444",
  "#3b82f6",
  "#0ea5e9",
  "#f43f5e",
  "#64748b",
];

type CategoryKind = TxKind | "both";

const KIND_OPTIONS: { value: CategoryKind; label: string }[] = [
  { value: "expense", label: "برداشت" },
  { value: "income", label: "واریز" },
  { value: "both", label: "هر دو" },
];

function kindBadgeLabel(kind: CategoryKind) {
  if (kind === "income") return "واریز";
  if (kind === "both") return "واریز و برداشت";
  return "برداشت";
}

function kindBadgeClass(kind: CategoryKind) {
  if (kind === "income") return "bg-success/15 text-success";
  if (kind === "both") return "bg-primary/15 text-primary";
  return "bg-destructive/15 text-destructive";
}

function CategoryDialog({
  category,
  defaultKind = "expense",
  trigger,
}: {
  category?: Category | undefined;
  defaultKind?: CategoryKind | undefined;
  trigger: React.ReactNode;
}) {
  const { addCategory, updateCategory, data } = useStore();
  const unit = data.settings.displayUnit;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(category?.name ?? "");
  const [kind, setKind] = useState<CategoryKind>(category?.kind ?? defaultKind);
  const [color, setColor] = useState(category?.color ?? COLORS[0]!);
  const [icon, setIcon] = useState(category?.icon ?? "Shapes");
  const [budget, setBudget] = useState(
    category?.budget ? String(unit === "IRT" ? category.budget / 10 : category.budget) : "",
  );

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setName(category?.name ?? "");
      setKind(category?.kind ?? defaultKind);
      setColor(category?.color ?? COLORS[0]!);
      setIcon(category?.icon ?? "Shapes");
      setBudget(
        category?.budget ? String(unit === "IRT" ? category.budget / 10 : category.budget) : "",
      );
    }
  };

  const save = () => {
    if (!name.trim()) return;
    const raw = Number(budget.replace(/[^\d]/g, ""));
    const budgetRial =
      kind !== "income" && raw > 0 ? (unit === "IRT" ? raw * 10 : raw) : undefined;
    if (category) {
      updateCategory(category.id, { name: name.trim(), kind, color, icon, budget: budgetRial });
    } else {
      addCategory({ name: name.trim(), kind, color, icon, budget: budgetRial });
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader className="text-right">
          <DialogTitle>{category ? "ویرایش دسته" : "دسته جدید"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>نام دسته</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً قرض، وام، کافه"
            />
          </div>

          <div className="space-y-1.5">
            <Label>نوع تراکنش</Label>
            <div className="grid grid-cols-3 gap-2">
              {KIND_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setKind(opt.value)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    kind === opt.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary/40 text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">
              برای دسته‌هایی مثل «قرض» یا «وام» که هم دریافت دارند هم پرداخت، گزینه «هر دو» را
              انتخاب کن.
            </p>
          </div>

          {kind !== "income" ? (
            <div className="space-y-1.5">
              <Label>سقف ماهانه برداشت ({unitLabel(unit)}) — اختیاری</Label>
              <Input
                value={budget}
                inputMode="numeric"
                onChange={(e) => setBudget(e.target.value)}
                placeholder="۰ یعنی بدون سقف"
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label>رنگ</Label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`رنگ ${c}`}
                  onClick={() => setColor(c)}
                  className={`size-7 rounded-full border-2 ${
                    color === c ? "border-foreground" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>آیکون</Label>
            <div className="grid max-h-40 grid-cols-6 gap-2 overflow-y-auto">
              {CATEGORY_ICONS.map((n) => {
                const Icon = categoryIcon(n);
                return (
                  <button
                    key={n}
                    type="button"
                    aria-label={n}
                    onClick={() => setIcon(n)}
                    className={`flex aspect-square items-center justify-center rounded-xl border ${
                      icon === n ? "border-primary bg-primary/10" : "border-border"
                    }`}
                  >
                    <Icon className="size-4" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={save} className="w-full" disabled={!name.trim()}>
            ذخیره
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CategoriesPage() {
  const { data, deleteCategory } = useStore();
  const unit = data.settings.displayUnit;
  const [filter, setFilter] = useState<"all" | CategoryKind>("all");

  const totals = useMemo(() => {
    const { start, end } = jalaliMonthRange(currentJalaliMonthKey());
    const exp = new Map<string, number>();
    const inc = new Map<string, number>();
    for (const t of data.transactions) {
      if (!t.categoryId || t.ts < start || t.ts >= end) continue;
      const target = t.kind === "income" ? inc : exp;
      target.set(t.categoryId, (target.get(t.categoryId) ?? 0) + t.amount);
    }
    return { exp, inc };
  }, [data.transactions]);

  const filtered = useMemo(() => {
    if (filter === "all") return data.categories;
    return data.categories.filter((c) => c.kind === filter);
  }, [data.categories, filter]);

  return (
    <div className="w-full min-w-0 space-y-4 overflow-x-clip pb-6">
      <PageHeader
        title="دسته‌بندی‌ها"
        subtitle={`${toPersianDigits(filtered.length)} دسته`}
        action={
          <CategoryDialog
            defaultKind={filter === "all" ? "expense" : filter}
            trigger={
              <Button size="icon" className="rounded-full">
                <Plus className="size-5" />
              </Button>
            }
          />
        }
      />

      <div className="flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar">
        {[
          { value: "all" as const, label: "همه" },
          { value: "expense" as const, label: "برداشت" },
          { value: "income" as const, label: "واریز" },
          { value: "both" as const, label: "هر دو" },
        ].map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setFilter(tab.value)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              filter === tab.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <ul className="space-y-2 px-4">
        {filtered.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            دسته‌ای با این نوع وجود ندارد. با دکمه + یکی بساز.
          </p>
        ) : (
          filtered.map((c) => {
            const Icon = categoryIcon(c.icon);
            const expUsed = totals.exp.get(c.id) ?? 0;
            const incUsed = totals.inc.get(c.id) ?? 0;
            const pct = c.budget ? Math.min(100, Math.round((expUsed / c.budget) * 100)) : 0;

            return (
              <li key={c.id} className="rounded-2xl border border-border bg-card p-3">
                <div className="flex items-center gap-3">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${c.color}22`, color: c.color }}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CategoryDialog
                        category={c}
                        trigger={
                          <button type="button" className="truncate text-sm font-semibold">
                            {c.name}
                          </button>
                        }
                      />
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${kindBadgeClass(c.kind)}`}
                      >
                        {kindBadgeLabel(c.kind)}
                      </span>
                    </div>
                    <div className="num mt-0.5 truncate text-xs text-muted-foreground">
                      {c.kind === "income"
                        ? `واریز این ماه: ${formatAmount(incUsed, unit)}`
                        : c.kind === "both"
                          ? `واریز: ${formatAmount(incUsed, unit)} · برداشت: ${formatAmount(expUsed, unit)}`
                          : `${formatAmount(expUsed, unit)} این ماه`}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`حذف ${c.name}`}
                    onClick={() => deleteCategory(c.id)}
                    className="shrink-0 rounded-full p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                {c.budget && c.kind !== "income" ? (
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: expUsed > c.budget ? "var(--destructive)" : c.color,
                        }}
                      />
                    </div>
                    <div className="num text-[10px] text-muted-foreground">
                      سقف برداشت: {formatAmount(c.budget, unit)}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
