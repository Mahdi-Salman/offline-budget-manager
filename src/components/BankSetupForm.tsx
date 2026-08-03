import { useState } from "react";
import { toast } from "sonner";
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
import { parseSms } from "@/lib/sms-parser";
import { formatAmount } from "@/lib/money";
import { formatJalaliDateTime } from "@/lib/jalali";
import { useStore } from "@/lib/store";

/**
 * افزودن بانک با یک پیامک نمونه: اپ نمونه را پارس می‌کند و
 * نتیجه را برای تایید کاربر نشان می‌دهد.
 */
export function BankSetupForm({ onDone }: { onDone?: () => void }) {
  const { addBank } = useStore();
  const [name, setName] = useState("");
  const [sender, setSender] = useState("");
  const [unit, setUnit] = useState<"IRR" | "IRT">("IRR");
  const [sample, setSample] = useState("");

  const parsed = sample.trim() ? parseSms(sample, unit) : null;
  const ok = parsed && parsed.amount !== null && parsed.kind !== null;

  const submit = () => {
    if (!name.trim() || !sender.trim()) {
      toast.error("نام بانک و نام فرستنده پیامک را وارد کن");
      return;
    }
    addBank({ name: name.trim(), sender: sender.trim(), unit, sample: sample.trim() || undefined });
    toast.success(`${name.trim()} اضافه شد`);
    setName("");
    setSender("");
    setSample("");
    onDone?.();
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="bname">نام بانک</Label>
          <Input
            id="bname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="بانک ملت"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bsender">فرستنده پیامک</Label>
          <Input
            id="bsender"
            dir="ltr"
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            placeholder="BankMellat"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>واحد مبلغ داخل پیامک</Label>
        <Select value={unit} onValueChange={(v) => setUnit(v as "IRR" | "IRT")}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="IRR">ریال</SelectItem>
            <SelectItem value="IRT">تومان</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bsample">یک پیامک نمونه تراکنش</Label>
        <Textarea
          id="bsample"
          rows={5}
          dir="auto"
          value={sample}
          onChange={(e) => setSample(e.target.value)}
          placeholder="متن یکی از پیامک‌های واریز یا برداشت این بانک"
        />
      </div>

      {parsed ? (
        <div className="rounded-xl border border-border bg-secondary/40 p-3 text-xs">
          {ok ? (
            <ul className="space-y-1">
              <li>
                نوع: <b>{parsed.kind === "expense" ? "برداشت" : "واریز"}</b>
              </li>
              <li className="num">
                مبلغ: <b>{formatAmount(parsed.amount!, unit)}</b>
              </li>
              {parsed.balance ? (
                <li className="num">مانده: {formatAmount(parsed.balance, unit)}</li>
              ) : null}
              {parsed.ts ? <li className="num">تاریخ: {formatJalaliDateTime(parsed.ts)}</li> : null}
              {parsed.account ? <li className="num">حساب: {parsed.account}</li> : null}
            </ul>
          ) : (
            <p className="text-destructive">
              از این نمونه مبلغ یا نوع تراکنش خوانده نشد. یک پیامک واریز یا برداشت واقعی بچسبان.
            </p>
          )}
        </div>
      ) : null}

      <Button className="w-full" onClick={submit}>
        افزودن بانک
      </Button>
    </div>
  );
}
