/**
 * پل خواندن پیامک و نوتیفیکیشن بومی اندروید.
 * روی وب هیچ دسترسی‌ای وجود ندارد و همه‌چیز به حالت «ورود دستی» برمی‌گردد.
 * داخل APK اندروید (Capacitor) پلاگین SmsInbox صدا زده می‌شود.
 */

export interface RawSms {
  address: string;
  body: string;
  date: number;
}

interface SmsPlugin {
  checkPermissions?: () => Promise<{ sms?: string; notifications?: string }>;
  requestPermissions?: () => Promise<{ sms?: string; notifications?: string }>;
  requestNotificationPermission?: () => Promise<{ granted: boolean }>;
  getSmsList?: (options: {
    filter?: { maxCount?: number; sinceTs?: number };
  }) => Promise<{ smsList: RawSms[] }>;
  consumePendingSms?: () => Promise<{ smsList: RawSms[]; openPrompt: boolean }>;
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

export async function checkSmsPermission(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin?.checkPermissions) return false;
  const res = await plugin.checkPermissions();
  return res.sms === "granted";
}

export async function requestSmsPermission(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin?.requestPermissions) return false;
  const res = await plugin.requestPermissions();
  return res.sms === "granted";
}

export async function requestNotificationPermission(): Promise<boolean> {
  const plugin = getPlugin();
  if (!plugin?.requestNotificationPermission) return true;
  try {
    const res = await plugin.requestNotificationPermission();
    return res.granted;
  } catch {
    return false;
  }
}

export async function readInbox(options?: {
  maxCount?: number;
  sinceTs?: number;
}): Promise<RawSms[]> {
  const plugin = getPlugin();
  if (!plugin?.getSmsList) return [];
  const res = await plugin.getSmsList({
    filter: {
      maxCount: options?.maxCount ?? 300,
      ...(options?.sinceTs ? { sinceTs: options.sinceTs } : {}),
    },
  });
  return res.smsList ?? [];
}

/** پیامک‌هایی که وقتی اپ بسته بود رسیده‌اند و نوتیفیکیشن ساخته‌اند را برمی‌دارد */
export async function consumePendingSms(): Promise<{ smsList: RawSms[]; openPrompt: boolean }> {
  const plugin = getPlugin();
  if (!plugin?.consumePendingSms) return { smsList: [], openPrompt: false };
  try {
    return await plugin.consumePendingSms();
  } catch {
    return { smsList: [], openPrompt: false };
  }
}

export async function onSmsReceived(cb: (sms: RawSms) => void) {
  const plugin = getPlugin();
  if (!plugin?.addListener) return () => {};
  const handle = await plugin.addListener("smsReceived", cb);
  return () => {
    void handle.remove();
  };
}
