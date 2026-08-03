import { useEffect, useState } from "react";
import { toast } from "sonner";
import { RefreshCw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isNativeSmsAvailable, onSmsReceived, readInbox, requestSmsPermission } from "@/lib/sms-bridge";
import { useSmsImport } from "@/lib/import";

/** فقط داخل APK اندروید فعال است؛ روی وب پیام راهنما نشان می‌دهد. */
export function SmsSyncCard() {
  const [native, setNative] = useState(false);
  const [busy, setBusy] = useState(false);
  const importSms = useSmsImport();

  useEffect(() => {
    setNative(isNativeSmsAvailable());
  }, []);

  useEffect(() => {
    if (!native) return;
    let cleanup: (() => void) | undefined;
    void onSmsReceived((sms) => {
      const res = importSms(sms.body, sms.address);
      if (res.status === "added") toast.info("تراکنش جدید ثبت شد — دسته‌بندی‌اش کن");
    }).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup?.();
  }, [native, importSms]);

  const sync = async () => {
    setBusy(true);
    try {
      const granted = await requestSmsPermission();
      if (!granted) {
        toast.error("دسترسی به پیامک داده نشد");
        return;
      }
      const list = await readInbox();
      let added = 0;
      for (const sms of list) {
        if (importSms(sms.body, sms.address).status === "added") added += 1;
      }
      toast.success(added ? `${added} تراکنش جدید خوانده شد` : "تراکنش جدیدی پیدا نشد");
    } catch {
      toast.error("خواندن پیامک‌ها ناموفق بود");
    } finally {
      setBusy(false);
    }
  };

  if (!native) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border p-3 text-xs text-muted-foreground">
        <Smartphone className="mt-0.5 size-4 shrink-0" />
        <p>
          خواندن خودکار پیامک فقط داخل نسخه اندروید کار می‌کند. اینجا می‌توانی متن پیامک را
          بچسبانی یا تراکنش را دستی ثبت کنی.
        </p>
      </div>
    );
  }

  return (
    <Button variant="secondary" className="w-full" onClick={() => void sync()} disabled={busy}>
      <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} />
      خواندن پیامک‌های بانک
    </Button>
  );
}
