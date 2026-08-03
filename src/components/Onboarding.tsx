import { useState } from "react";
import { ArrowLeft, Banknote, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BankSetupForm } from "@/components/BankSetupForm";
import { useStore } from "@/lib/store";

export function Onboarding() {
  const { data, updateSettings, deleteBank } = useStore();
  const [step, setStep] = useState(0);

  return (
    <div className="px-4 py-10">
      {step === 0 ? (
        <div className="space-y-6 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-primary/15 text-primary">
            <Wallet className="size-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold">خرجینه</h1>
            <p className="text-sm text-muted-foreground">
              پیامک تراکنش بانکت را می‌خواند، می‌پرسد هر خرج برای چه بوده و نمودار خرج‌هایت را
              می‌سازد.
            </p>
          </div>
          <div className="space-y-2 rounded-2xl border border-border bg-card p-4 text-right text-xs text-muted-foreground">
            <p className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
              همه داده‌ها فقط روی همین گوشی ذخیره می‌شوند. هیچ چیزی جایی ارسال نمی‌شود.
            </p>
            <p className="flex items-start gap-2">
              <Banknote className="mt-0.5 size-4 shrink-0 text-primary" />
              واحد نمایش مبالغ را در تنظیمات می‌توانی بین ریال و تومان عوض کنی.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={data.settings.displayUnit === "IRT" ? "default" : "outline"}
              onClick={() => updateSettings({ displayUnit: "IRT" })}
            >
              نمایش به تومان
            </Button>
            <Button
              variant={data.settings.displayUnit === "IRR" ? "default" : "outline"}
              onClick={() => updateSettings({ displayUnit: "IRR" })}
            >
              نمایش به ریال
            </Button>
          </div>
          <Button className="w-full" onClick={() => setStep(1)}>
            ادامه
            <ArrowLeft className="size-4" />
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold">بانک‌هایت را اضافه کن</h1>
            <p className="text-sm text-muted-foreground">
              نام فرستنده پیامک بانک را بنویس و یک پیامک نمونه بچسبان تا اپ الگویش را یاد بگیرد.
            </p>
          </div>

          {data.banks.length > 0 ? (
            <ul className="space-y-2">
              {data.banks.map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-sm"
                >
                  <span>
                    {b.name}
                    <span dir="ltr" className="ms-2 text-xs text-muted-foreground">
                      {b.sender}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="text-xs text-destructive"
                    onClick={() => deleteBank(b.id)}
                  >
                    حذف
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="rounded-2xl border border-border bg-card p-4">
            <BankSetupForm />
          </div>

          <Button className="w-full" onClick={() => updateSettings({ onboarded: true })}>
            شروع کنیم
          </Button>
        </div>
      )}
    </div>
  );
}
