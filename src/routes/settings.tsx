import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Download, RotateCcw, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/PageHeader";
import { BankSetupForm } from "@/components/BankSetupForm";
import { toPersianDigits } from "@/lib/money";
import { useStore } from "@/lib/store";
import type { AppData } from "@/lib/types";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "تنظیمات — خرجینه" },
      {
        name: "description",
        content: "واحد نمایش مبلغ، مدیریت بانک‌ها و الگوی داینامیک پیامک، پشتیبان‌گیری داده‌ها.",
      },
      { property: "og:title", content: "تنظیمات — خرجینه" },
      { property: "og:description", content: "بانک‌ها، الگوی پیامک، واحد پول و پشتیبان‌گیری." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data, updateSettings, deleteBank, replaceAll, resetAll } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kharjineh-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("فایل پشتیبان ساخته شد");
  };

  const importData = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as AppData;
      if (!parsed || !Array.isArray(parsed.transactions)) throw new Error("bad");
      replaceAll(parsed);
      toast.success("داده‌ها بازیابی شد");
    } catch {
      toast.error("فایل معتبر نیست");
    }
  };

  return (
    <div className="space-y-5 pb-6">
      <PageHeader title="تنظیمات" subtitle="خرجینه" />

      <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
        <Label>واحد نمایش مبالغ</Label>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={data.settings.displayUnit === "IRT" ? "default" : "outline"}
            onClick={() => updateSettings({ displayUnit: "IRT" })}
          >
            تومان
          </Button>
          <Button
            variant={data.settings.displayUnit === "IRR" ? "default" : "outline"}
            onClick={() => updateSettings({ displayUnit: "IRR" })}
          >
            ریال
          </Button>
        </div>
      </section>

      <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
        <div>
          <h2 className="text-sm font-bold">بانک‌ها و الگوهای پیامک</h2>
          <p className="text-xs text-muted-foreground">
            با چسباندن ۱ یا ۲ پیامک نمونه، الگوی هر بانک به‌صورت داینامیک ساخته می‌شود.
          </p>
        </div>
        <ul className="space-y-2">
          {data.banks.map((b) => (
            <li
              key={b.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2.5 text-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-semibold">{b.name}</span>
                  <span dir="ltr" className="truncate text-xs text-muted-foreground">
                    {b.sender}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground">
                    {b.unit === "IRT" ? "تومان" : "ریال"}
                  </span>
                  {b.pattern ? (
                    <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-primary">
                      <Sparkles className="size-2.5" />
                      {b.pattern.mode === "signed" ? "علامت‌دار" : "کلیدواژه‌ای"}
                      {b.pattern.confidence
                        ? ` · ${toPersianDigits(Math.round(b.pattern.confidence * 100))}٪`
                        : ""}
                    </span>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                aria-label={`حذف ${b.name}`}
                className="p-1 text-destructive"
                onClick={() => deleteBank(b.id)}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="border-t border-border pt-3">
          <BankSetupForm />
        </div>
      </section>

      <section className="mx-4 space-y-3 rounded-2xl border border-border bg-card p-4">
        <div>
          <h2 className="text-sm font-bold">پشتیبان‌گیری</h2>
          <p className="text-xs text-muted-foreground">
            همه داده‌ها فقط روی همین گوشی است؛ قبل از پاک کردن اپ خروجی بگیر.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={exportData}>
            <Download className="size-4" />
            خروجی JSON
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" />
            بازیابی
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importData(f);
            e.target.value = "";
          }}
        />
      </section>

      <section className="mx-4 space-y-3 rounded-2xl border border-destructive/40 bg-card p-4">
        <h2 className="text-sm font-bold text-destructive">پاک کردن همه داده‌ها</h2>
        {confirmReset ? (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="destructive"
              onClick={() => {
                resetAll();
                setConfirmReset(false);
                toast.success("همه چیز پاک شد");
              }}
            >
              بله، پاک کن
            </Button>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>
              انصراف
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="size-4" />
            بازنشانی اپ
          </Button>
        )}
      </section>
    </div>
  );
}
