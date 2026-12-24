import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Plus, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { learnBankPattern } from "@/lib/pattern-learner";
import { formatAmount, toPersianDigits } from "@/lib/money";
import { formatJalaliDateTime } from "@/lib/jalali";
import { useStore } from "@/lib/store";

/**
 * افزودن بانک با ساخت خودکار و داینامیک الگو از روی ۱ یا ۲ پیامک نمونه.
 */
export function BankSetupForm({ onDone }: { onDone?: () => void }) {
  const { addBank } = useStore();
  const [name, setName] = useState("");
  const [sender, setSender] = useState("");
  const [unitOverride, setUnitOverride] = useState<"auto" | "IRR" | "IRT">("auto");
  const [sample1, setSample1] = useState("");
  const [sample2, setSample2] = useState("");
  const [showSample2, setShowSample2] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [extraExpenseKw, setExtraExpenseKw] = useState("");
  const [extraIncomeKw, setExtraIncomeKw] = useState("");

  const samples = useMemo(
    () => [sample1, showSample2 ? sample2 : ""].map((s) => s.trim()).filter(Boolean),
    [sample1, sample2, showSample2],
  );

  const learned = useMemo(() => {
    if (samples.length === 0) return null;
    return learnBankPattern(samples, {
      senderHint: sender.trim() || undefined,
      unitHint: unitOverride === "auto" ? undefined : unitOverride,
    });
  }, [samples, sender, unitOverride]);

  const effectiveName = name.trim() || learned?.suggestedName || "";
  const effectiveSender = sender.trim() || learned?.suggestedSender || "";
  const effectiveUnit: "IRR" | "IRT" =
    unitOverride === "auto" ? (learned?.unit ?? "IRR") : unitOverride;

  const submit = () => {
    if (!effectiveName || !effectiveSender) {
      toast.error("نام بانک و نام یا شماره فرستنده پیامک را وارد کن");
      return;
    }

    const extraExp = extraExpenseKw
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const extraInc = extraIncomeKw
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const pattern = learned?.pattern
      ? {
          ...learned.pattern,
          expenseKeywords:
            extraExp.length > 0 || learned.pattern.expenseKeywords
              ? [...new Set([...(learned.pattern.expenseKeywords ?? []), ...extraExp])]
              : undefined,
          incomeKeywords:
            extraInc.length > 0 || learned.pattern.incomeKeywords
              ? [...new Set([...(learned.pattern.incomeKeywords ?? []), ...extraInc])]
              : undefined,
        }
      : undefined;

    addBank({
      name: effectiveName,
      sender: effectiveSender,
      unit: effectiveUnit,
      sample: samples[0],
      samples: samples.length > 0 ? samples : undefined,
      pattern,
    });

    toast.success(`${effectiveName} با الگوی داینامیک اضافه شد`);
    setName("");
    setSender("");
    setUnitOverride("auto");
    setSample1("");
    setSample2("");
    setShowSample2(false);
    setExtraExpenseKw("");
    setExtraIncomeKw("");
    onDone?.();
  };

  const modeLabel =
    learned?.pattern.mode === "signed"
      ? "علامت‌دار (+/−)"
      : learned?.pattern.mode === "custom"
        ? "الگوی سفارشی"
        : "کلیدواژه‌ای";

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="bname">نام بانک</Label>
          <Input
            id="bname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={learned?.suggestedName || "مثلاً بانک ملت"}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bsender">فرستنده پیامک</Label>
          <Input
            id="bsender"
            dir="ltr"
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            placeholder={learned?.suggestedSender || "BankMellat"}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>واحد مبلغ داخل پیامک</Label>
        <Select
          value={unitOverride}
          onValueChange={(v) => setUnitOverride(v as "auto" | "IRR" | "IRT")}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">
              تشخیص خودکار{" "}
              {learned ? `(${learned.unit === "IRT" ? "تومان" : "ریال"})` : ""}
            </SelectItem>
            <SelectItem value="IRR">ریال</SelectItem>
            <SelectItem value="IRT">تومان</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="bsample1">پیامک نمونه ۱ (واریز یا برداشت)</Label>
          {!showSample2 ? (
            <button
              type="button"
              onClick={() => setShowSample2(true)}
              className="flex items-center gap-1 text-[11px] font-medium text-primary"
            >
              <Plus className="size-3.5" />
              افزودن نمونه ۲
            </button>
          ) : null}
        </div>
        <Textarea
          id="bsample1"
          rows={4}
          dir="auto"
          value={sample1}
          onChange={(e) => setSample1(e.target.value)}
          placeholder="متن واقعی یکی از پیامک‌های واریز یا برداشت این بانک را اینجا بچسبان"
        />
      </div>

      {showSample2 ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="bsample2">پیامک نمونه ۲ (برای دقت بیشتر)</Label>
            <button
              type="button"
              onClick={() => {
                setShowSample2(false);
                setSample2("");
              }}
              className="flex items-center gap-1 text-[11px] text-muted-foreground"
            >
              <X className="size-3.5" />
              حذف
            </button>
          </div>
          <Textarea
            id="bsample2"
            rows={4}
            dir="auto"
            value={sample2}
            onChange={(e) => setSample2(e.target.value)}
            placeholder="یک پیامک دیگر (مثلاً اگر اولی برداشت بود، دومی واریز باشد)"
          />
        </div>
      ) : null}

      {learned ? (
        <div className="space-y-2.5 rounded-xl border border-border bg-secondary/40 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-bold text-primary">
              <Sparkles className="size-3.5" />
              الگوی ساخته‌شده: {modeLabel}
            </span>
            <span className="num rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
              اطمینان {toPersianDigits(Math.round(learned.confidence * 100))}٪
            </span>
          </div>

          <div className="space-y-2">
            {learned.previews.map((p, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-border/70 bg-card p-2.5"
              >
                <div className="mb-1 flex items-center gap-1.5 font-semibold">
                  {p.ok ? (
                    <CheckCircle2 className="size-3.5 text-success" />
                  ) : (
                    <AlertCircle className="size-3.5 text-destructive" />
                  )}
                  <span>نمونه {toPersianDigits(idx + 1)}</span>
                </div>
                {p.ok ? (
                  <ul className="space-y-0.5 text-[11px]">
                    <li>
                      نوع: <b>{p.parsed.kind === "expense" ? "برداشت" : "واریز"}</b>
                    </li>
                    <li className="num">
                      مبلغ: <b>{formatAmount(p.parsed.amount!, effectiveUnit)}</b>
                    </li>
                    {p.parsed.balance !== null ? (
                      <li className="num">
                        مانده: {formatAmount(p.parsed.balance, effectiveUnit)}
                      </li>
                    ) : null}
                    {p.parsed.ts ? (
                      <li className="num">تاریخ: {formatJalaliDateTime(p.parsed.ts)}</li>
                    ) : null}
                    {p.parsed.account ? <li className="num">حساب: {p.parsed.account}</li> : null}
                    {p.parsed.channel ? <li>کانال: {p.parsed.channel}</li> : null}
                  </ul>
                ) : (
                  <p className="text-[11px] text-destructive">
                    مبلغ یا نوع تراکنش از این پیامک خوانده نشد.
                  </p>
                )}
              </div>
            ))}
          </div>

          {learned.warnings.length > 0 ? (
            <ul className="space-y-0.5 text-[11px] text-muted-foreground">
              {learned.warnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-xl border border-border/70 px-3 py-2">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between text-xs text-muted-foreground"
        >
          <span>تنظیمات پیشرفته کلیدواژه‌ها (اختیاری)</span>
          {showAdvanced ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>
        {showAdvanced ? (
          <div className="mt-2.5 space-y-2">
            <div className="space-y-1">
              <Label htmlFor="kw-exp" className="text-[11px]">
                کلیدواژه‌های اضافی برداشت (با کاما جدا کن)
              </Label>
              <Input
                id="kw-exp"
                value={extraExpenseKw}
                onChange={(e) => setExtraExpenseKw(e.target.value)}
                placeholder="مثلاً خرید اینترنتی، برداشت نقدی"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="kw-inc" className="text-[11px]">
                کلیدواژه‌های اضافی واریز (با کاما جدا کن)
              </Label>
              <Input
                id="kw-inc"
                value={extraIncomeKw}
                onChange={(e) => setExtraIncomeKw(e.target.value)}
                placeholder="مثلاً سود، حقوق، انتقال دریافتی"
              />
            </div>
          </div>
        ) : null}
      </div>

      <Button className="w-full" onClick={submit}>
        ذخیره بانک و الگو
      </Button>
    </div>
  );
}
