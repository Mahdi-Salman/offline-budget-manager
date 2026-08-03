/**
 * پل خواندن پیامک.
 * روی وب هیچ دسترسی‌ای وجود ندارد و همه‌چیز به حالت «ورود دستی» برمی‌گردد.
 * داخل APK اندروید (Capacitor) پلاگین SmsInbox صدا زده می‌شود.
 * راهنمای بیلد: ANDROID.md
 */

export interface RawSms {
  address: string;
  body: string;
  date: number;
}

interface SmsPlugin {
  checkPermissions?: () => Promise<{ sms: string }>;
  requestPermissions?: () => Promise<{ sms: string }>;
  getSmsList?: (options: { filter?: { maxCount?: number } }) => Promise<{ smsList: RawSms[] }>;
  addListener?: (
    event: string,
    cb: (sms: RawSms) => void,
  ) => Promise<{ remove: () => Promise<void> }>;
}

function getPlugin(): SmsPlugin | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, SmsPlugin> } })
    .Capacitor;
  return cap?.Plugins?.["SmsInbox"] ?? cap?.Plugins?.["SmsReader"] ?? null;
}

export function isNativeSmsAvailable() {
  return getPlugin() !== null;
}

export async function requestSmsPermission(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin?.requestPermissions) return false;
  const res = await plugin.requestPermissions();
  return res.sms === "granted";
}

export async function readInbox(maxCount = 300): Promise<RawSms[]> {
  const plugin = getPlugin();
  if (!plugin?.getSmsList) return [];
  const res = await plugin.getSmsList({ filter: { maxCount } });
  return res.smsList ?? [];
}

export async function onSmsReceived(cb: (sms: RawSms) => void) {
  const plugin = getPlugin();
  if (!plugin?.addListener) return () => {};
  const handle = await plugin.addListener("smsReceived", cb);
  return () => {
    void handle.remove();
  };
}
