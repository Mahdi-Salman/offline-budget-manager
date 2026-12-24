import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { RefreshCw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  consumePendingSms,
  isNativeSmsAvailable,
  onSmsReceived,
  readInbox,
  requestNotificationPermission,
  requestSmsPermission,
} from "@/lib/sms-bridge";
import { useSmsImport } from "@/lib/import";
import { useStore } from "@/lib/store";
import { toPersianDigits } from "@/lib/money";
import type { Transaction } from "@/lib/types";

/**
 * همگام‌سازی خودکار و دستی پیامک‌های بانکی روی اندروید.
 * - هنگام باز شدن یا برگشتن به اپ، پیامک‌هایی که در پس‌زمینه رسیده‌اند خودکار وارد می‌شوند.
 * - هنگام دریافت پیامک در حالت باز، بلافاصله ثبت و پرسش «برای چی بود؟» باز می‌شود.
 */
export function SmsSyncCard({ onSynced }: { onSynced?: (added: Transaction[]) => void }) {
  const [native, setNative] = useState(false);
  const [busy, setBusy] = useState(false);
  const smsImport = useSmsImport();
  const { ready, updateSettings } = useStore();

  useEffect(() => {
    setNative(isNativeSmsAvailable());
  }, []);

  const drainPending = useCallback(async () => {
    if (!isNativeSmsAvailable()) return;
    const { smsList, openPrompt } = await consumePendingSms();
    if (smsList.length === 0 && !openPrompt) return;

    const { added, existingUncategorized } = smsImport.importBatch(smsList);
    if (added.length > 0) {
      updateSettings({ lastSmsSyncAt: Date.now() });
      toast.info(`${toPersianDigits(added.length)} تراکنش جدید از پیامک ثبت شد`);
    }

    const toPrompt = [...added, ...existingUncategorized];
    if (toPrompt.length > 0) {
      onSynced?.(toPrompt);
    }
  }, [smsImport, updateSettings, onSynced]);

  // درخواست مجوز نوتیفیکیشن + برداشتن پیامک‌های رسیده در پس‌زمینه (فقط پس از بارگذاری localStorage)
  useEffect(() => {
    if (!native || !ready) return;
    void requestNotificationPermission();
    void drainPending();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void drainPending();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [native, ready, drainPending]);

  // گوش دادن زنده وقتی اپ باز است
  useEffect(() => {
    if (!native) return;
    let cleanup: (() => void) | undefined;
    void onSmsReceived((sms) => {
      const res = smsImport.importOne(sms.body, sms.address, sms.date);
      if (res.status === "added" && res.transaction) {
        toast.info("تراکنش جدید ثبت شد — بگو برای چی بود");
        onSynced?.([res.transaction]);
      }
    }).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup?.();
  }, [native, smsImport, onSynced]);

  const sync = async () => {
    setBusy(true);
    try {
      await requestNotificationPermission();
      const granted = await requestSmsPermission();
      if (!granted) {
        toast.error("دسترسی به پیامک داده نشد");
        return;
      }
      const list = await readInbox({ maxCount: 600 });
      const { added, duplicates, belowThreshold } = smsImport.importBatch(list);
      updateSettings({ lastSmsSyncAt: Date.now() });

      if (added.length > 0) {
        const notes: string[] = [];
        if (duplicates > 0) notes.push(`${toPersianDigits(duplicates)} تکراری`);
        if (belowThreshold > 0) notes.push(`${toPersianDigits(belowThreshold)} زیر ۱۰ هزار`);
        toast.success(
          `${toPersianDigits(added.length)} تراکنش جدید خوانده شد${
            notes.length ? ` (${notes.join(" · ")} رد شد)` : ""
          }`,
        );
        onSynced?.(added);
      } else {
        toast.success("تراکنش جدیدی پیدا نشد");
      }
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
          خواندن خودکار پیامک و ارسال نوتیفیکیشن فقط داخل نسخه اندروید کار می‌کند. اینجا می‌توانی متن
          پیامک را بچسبانی یا تراکنش را دستی ثبت کنی.
        </p>
      </div>
    );
  }

  return (
    <Button variant="secondary" className="w-full" onClick={() => void sync()} disabled={busy}>
      <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} />
      خواندن و همگام‌سازی پیامک‌های همه بانک‌ها
    </Button>
  );
}
