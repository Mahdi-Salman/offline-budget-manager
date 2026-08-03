import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Download, RotateCcw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/PageHeader";
import { BankSetupForm } from "@/components/BankSetupForm";
import { useStore } from "@/lib/store";
import type { AppData } from "@/lib/types";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "تنظیمات — خرجینه" },
      {
        name: "description",
        content: "واحد نمایش مبلغ، مدیریت بانک‌ها و پشتیبان‌گیری از داده‌های روی گوشی.",
      },
      { property: "og:title", content: "تنظیمات — خرجینه" },
      { property: "og:description", content: "بانک‌ها، واحد پول و پشتیبان‌گیری داده‌ها." },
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
          <h2 className="text-sm font-bold">بانک‌ها</h2>
          <p className="text-xs text-muted-foreground">
            فقط پیامک این فرستنده‌ها خوانده و تبدیل به تراکنش می‌شود.
          </p>
        </div>
        <ul className="space-y-2">
          {data.banks.map((b) => (
            <li
              key={b.id}
              className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm"
            >
              <span>
                {b.name}
                <span dir="ltr" className="ms-2 text-xs text-muted-foreground">
                  {b.sender}
                </span>
              </span>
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
