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
import { formatAmount, unitLabel } from "@/lib/money";
import { currentJalaliMonthKey, jalaliMonthRange } from "@/lib/jalali";
import type { Category } from "@/lib/types";

export const Route = createFileRoute("/categories")({
  head: () => ({
    meta: [
      { title: "دسته‌بندی‌ها — خرجینه" },
      {
        name: "description",
        content: "ساخت و ویرایش دسته‌های خرج، انتخاب رنگ و آیکون و تعیین سقف ماهانه.",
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

function CategoryDialog({
  category,
  trigger,
}: {
  category?: Category | undefined;
  trigger: React.ReactNode;
}) {
  const { addCategory, updateCategory, data } = useStore();
  const unit = data.settings.displayUnit;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(category?.name ?? "");
  const [color, setColor] = useState(category?.color ?? COLORS[0]!);
  const [icon, setIcon] = useState(category?.icon ?? "Shapes");
  const [budget, setBudget] = useState(
    category?.budget ? String(unit === "IRT" ? category.budget / 10 : category.budget) : "",
  );

  const save = () => {
    if (!name.trim()) return;
    const raw = Number(budget.replace(/[^\d]/g, ""));
    const budgetRial = raw > 0 ? (unit === "IRT" ? raw * 10 : raw) : undefined;
    if (category) {
      updateCategory(category.id, { name: name.trim(), color, icon, budget: budgetRial });
    } else {
      addCategory({ name: name.trim(), color, icon, kind: "expense", budget: budgetRial });
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{category ? "ویرایش دسته" : "دسته جدید"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>نام دسته</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً کافه" />
          </div>
          <div className="space-y-1.5">
            <Label>سقف ماهانه ({unitLabel(unit)}) — اختیاری</Label>
            <Input
              value={budget}
              inputMode="numeric"
              onChange={(e) => setBudget(e.target.value)}
              placeholder="۰ یعنی بدون سقف"
            />
          </div>
          <div className="space-y-1.5">
            <Label>رنگ</Label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`رنگ ${c}`}
                  onClick={() => setColor(c)}
                  className={`size-7 rounded-full border-2 ${color === c ? "border-foreground" : "border-transparent"}`}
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
          <Button onClick={save} className="w-full">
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

  const spent = useMemo(() => {
    const { start, end } = jalaliMonthRange(currentJalaliMonthKey());
    const map = new Map<string, number>();
    for (const t of data.transactions) {
      if (t.kind !== "expense" || !t.categoryId || t.ts < start || t.ts >= end) continue;
      map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
    }
    return map;
  }, [data.transactions]);

  return (
    <div className="space-y-4 pb-4">
      <PageHeader
        title="دسته‌بندی‌ها"
        subtitle={`${data.categories.length} دسته`}
        action={
          <CategoryDialog
            trigger={
              <Button size="icon" className="rounded-full">
                <Plus className="size-5" />
              </Button>
            }
          />
        }
      />

      <ul className="space-y-2 px-4">
        {data.categories.map((c) => {
          const Icon = categoryIcon(c.icon);
          const used = spent.get(c.id) ?? 0;
          const pct = c.budget ? Math.min(100, Math.round((used / c.budget) * 100)) : 0;
          return (
            <li key={c.id} className="rounded-2xl border border-border bg-card p-3">
              <div className="flex items-center gap-3">
                <span
                  className="flex size-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${c.color}22`, color: c.color }}
                >
                  <Icon className="size-4" />
                </span>
                <div className="flex-1">
                  <CategoryDialog
                    category={c}
                    trigger={
                      <button type="button" className="text-sm font-semibold">
                        {c.name}
                      </button>
                    }
                  />
                  <div className="num text-xs text-muted-foreground">
                    {formatAmount(used, unit)} این ماه
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`حذف ${c.name}`}
                  onClick={() => deleteCategory(c.id)}
                  className="rounded-full p-2 text-muted-foreground"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              {c.budget ? (
                <div className="mt-2 space-y-1">
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: used > c.budget ? "var(--destructive)" : c.color,
                      }}
                    />
                  </div>
                  <div className="num text-[10px] text-muted-foreground">
                    سقف: {formatAmount(c.budget, unit)}
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
