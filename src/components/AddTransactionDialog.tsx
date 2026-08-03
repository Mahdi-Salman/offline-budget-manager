import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { useStore } from "@/lib/store";
import { useSmsImport } from "@/lib/import";
import { jalaaliToDate, toJalaali } from "@/lib/jalali";
import { toEnglishDigits } from "@/lib/money";
import type { ReactNode } from "react";
import type { Transaction, TxKind } from "@/lib/types";

function nowJalaliParts() {
  const d = new Date();
  const { jy, jm, jd } = toJalaali(d);
  const p2 = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${jy}/${p2(jm)}/${p2(jd)}`,
    time: `${p2(d.getHours())}:${p2(d.getMinutes())}`,
  };
}

export function AddTransactionDialog({
  trigger,
  onCreated,
}: {
  trigger: ReactNode;
  onCreated: (tx: Transaction) => void;
}) {
  const { data, addTransaction } = useStore();
  const importSms = useSmsImport();
  const [open, setOpen] = useState(false);

  const [smsText, setSmsText] = useState("");

  const parts = nowJalaliParts();
  const [kind, setKind] = useState<TxKind>("expense");
  const [amount, setAmount] = useState("");
  const [bankId, setBankId] = useState<string>(data.banks[0]?.id ?? "none");
  const [date, setDate] = useState(parts.date);
  const [time, setTime] = useState(parts.time);

  const unit = data.settings.displayUnit;

  const handleSms = () => {
    const res = importSms(smsText);
    if (res.status === "added" && res.transaction) {
      setSmsText("");
      setOpen(false);
      onCreated(res.transaction);
      return;
    }
    if (res.status === "duplicate") toast.error("این پیامک قبلاً ثبت شده است");
    else if (res.status === "unknown-bank")
      toast.error("بانک این پیامک شناخته نشد — از تنظیمات بانک را اضافه کن");
    else toast.error("مبلغ یا نوع تراکنش از متن پیامک خوانده نشد");
  };

  const handleManual = () => {
    const raw = Number(toEnglishDigits(amount).replace(/[,\s]/g, ""));
    if (!raw || raw <= 0) {
      toast.error("مبلغ را وارد کن");
      return;
    }
    const [y, m, d] = toEnglishDigits(date).split("/").map(Number);
    const [hh, mi] = toEnglishDigits(time).split(":").map(Number);
    if (!y || !m || !d) {
      toast.error("تاریخ درست نیست (مثلاً ۱۴۰۵/۰۵/۰۲)");
      return;
    }
    const bank = data.banks.find((b) => b.id === bankId);
    const tx = addTransaction({
      ts: jalaaliToDate(y, m, d, hh ?? 0, mi ?? 0).getTime(),
      amount: unit === "IRT" ? raw * 10 : raw,
      kind,
      bankId: bank?.id,
      bankName: bank?.name ?? "دستی",
    });
    setAmount("");
    setOpen(false);
    onCreated(tx);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-right">
          <DialogTitle>تراکنش جدید</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="sms">
          <TabsList className="w-full">
            <TabsTrigger className="flex-1" value="sms">
              از روی پیامک
            </TabsTrigger>
            <TabsTrigger className="flex-1" value="manual">
              دستی
            </TabsTrigger>
          </TabsList>

          <TabsContent value="sms" className="space-y-3 pt-3">
            <Label htmlFor="sms">متن پیامک بانک را بچسبان</Label>
            <Textarea
              id="sms"
              rows={6}
              dir="auto"
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder="*بانک تجارت* حساب: ... برداشت: 10,009,000 ریال ..."
            />
            <Button className="w-full" onClick={handleSms}>
              خواندن و ثبت
            </Button>
          </TabsContent>

          <TabsContent value="manual" className="space-y-3 pt-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>نوع</Label>
                <Select value={kind} onValueChange={(v) => setKind(v as TxKind)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="expense">برداشت</SelectItem>
                    <SelectItem value="income">واریز</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>بانک</Label>
                <Select value={bankId} onValueChange={setBankId}>
                  <SelectTrigger>
                    <SelectValue placeholder="انتخاب" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">دستی</SelectItem>
                    {data.banks.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="amt">مبلغ ({unit === "IRT" ? "تومان" : "ریال"})</Label>
              <Input
                id="amt"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="۲۵۰۰۰۰"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="d">تاریخ</Label>
                <Input id="d" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="t">ساعت</Label>
                <Input id="t" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
            </div>
            <Button className="w-full" onClick={handleManual}>
              ثبت تراکنش
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
