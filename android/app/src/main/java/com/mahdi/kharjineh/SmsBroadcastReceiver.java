package com.mahdi.kharjineh;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.telephony.SmsMessage;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * گیرنده استاتیک پیامک که حتی وقتی اپلیکیشن بسته است اجرا می‌شود،
 * پیامک‌های تراکنش بانکی بالای ۱۰,۰۰۰ تومان (۱۰۰,۰۰۰ ریال) را تشخیص می‌دهد،
 * در صف محلی ذخیره می‌کند و بلافاصله نوتیفیکیشن «این برای چی بود؟» می‌فرستد.
 */
public class SmsBroadcastReceiver extends BroadcastReceiver {

    public static final String PREFS_NAME = "kharjineh_pending_sms";
    public static final String KEY_QUEUE = "queue";
    public static final String EXTRA_OPEN_CATEGORIZE = "open_categorize";
    private static final String CHANNEL_ID = "kharjineh_tx_alerts";
    private static final long MIN_AMOUNT_RIAL = 100_000L; // ۱۰,۰۰۰ تومان

    private static final Pattern OTP_PATTERN = Pattern.compile(
            "رمز\\s*(?:دوم|پویا|یکبار\\s*مصرف|ورود|تایید)|کد\\s*(?:تایید|ورود|فعال|امنیتی)|\\botp\\b|محرمانه",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern EXPENSE_KW = Pattern.compile(
            "(?:برداشت|خرید اینترنتی|خرید|کسر|پرداخت|انتقال از|بدهکار|کاهش)\\s*[:：\\-=]?\\s*(?:مبلغ\\s*[:：]?\\s*)?([\\d,]+)"
    );
    private static final Pattern INCOME_KW = Pattern.compile(
            "(?:واریز|دریافت|بستانکار|افزایش|عودت|برگشت|انتقال به|سود)\\s*[:：\\-=]?\\s*(?:مبلغ\\s*[:：]?\\s*)?([\\d,]+)"
    );
    private static final Pattern SIGNED_AFTER = Pattern.compile(
            "([\\d,]{3,})\\s*([+-])(?=\\s|$|\\d{2,4}[/-]|ریال|تومان)"
    );
    private static final Pattern SIGNED_BEFORE = Pattern.compile(
            "(?:^|\\s|:|مبلغ\\s*)([+-])\\s*([\\d,]{3,})(?=\\s|$|ریال|تومان)"
    );

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!"android.provider.Telephony.SMS_RECEIVED".equals(intent.getAction())) {
            return;
        }
        Bundle bundle = intent.getExtras();
        if (bundle == null) return;

        Object[] pdus = (Object[]) bundle.get("pdus");
        String format = bundle.getString("format");
        if (pdus == null || pdus.length == 0) return;

        Map<String, StringBuilder> bodies = new LinkedHashMap<>();
        Map<String, Long> timestamps = new LinkedHashMap<>();

        for (Object pdu : pdus) {
            SmsMessage message;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                message = SmsMessage.createFromPdu((byte[]) pdu, format);
            } else {
                message = SmsMessage.createFromPdu((byte[]) pdu);
            }
            if (message == null) continue;

            String sender = message.getOriginatingAddress();
            if (sender == null) sender = "";
            String body = message.getMessageBody();
            if (body == null) body = "";

            StringBuilder sb = bodies.get(sender);
            if (sb == null) {
                sb = new StringBuilder();
                bodies.put(sender, sb);
                timestamps.put(sender, message.getTimestampMillis());
            }
            sb.append(body);
        }

        for (Map.Entry<String, StringBuilder> entry : bodies.entrySet()) {
            String sender = entry.getKey();
            String body = entry.getValue().toString();
            Long ts = timestamps.get(sender);
            handleSms(context, sender, body, ts != null ? ts : System.currentTimeMillis());
        }
    }

    private void handleSms(Context context, String sender, String body, long ts) {
        String normalized = normalize(body);
        if (OTP_PATTERN.matcher(normalized).find()) {
            if (!normalized.contains("مانده") && !normalized.contains("موجودی")) {
                return;
            }
        }

        String kind = null;
        long amount = -1L;

        Matcher exp = EXPENSE_KW.matcher(normalized);
        Matcher inc = INCOME_KW.matcher(normalized);
        boolean hasExp = exp.find();
        boolean hasInc = inc.find();

        if (hasExp && hasInc) {
            if (exp.start() <= inc.start()) {
                kind = "expense";
                amount = parseNum(exp.group(1));
            } else {
                kind = "income";
                amount = parseNum(inc.group(1));
            }
        } else if (hasExp) {
            kind = "expense";
            amount = parseNum(exp.group(1));
        } else if (hasInc) {
            kind = "income";
            amount = parseNum(inc.group(1));
        } else {
            Matcher sa = SIGNED_AFTER.matcher(normalized);
            if (sa.find()) {
                amount = parseNum(sa.group(1));
                kind = "-".equals(sa.group(2)) ? "expense" : "income";
            } else {
                Matcher sb = SIGNED_BEFORE.matcher(normalized);
                if (sb.find()) {
                    kind = "-".equals(sb.group(1)) ? "expense" : "income";
                    amount = parseNum(sb.group(2));
                }
            }
        }

        if (kind == null || amount <= 0) {
            return; // پیامک تراکنش بانکی نیست
        }

        boolean isToman = normalized.contains("تومان") || normalized.contains("تومن");
        long amountRial = isToman ? amount * 10L : amount;

        // نادیده گرفتن تراکنش‌های زیر ۱۰,۰۰۰ تومان (۱۰۰,۰۰۰ ریال)
        if (amountRial < MIN_AMOUNT_RIAL) {
            return;
        }

        savePendingSms(context, sender, body, ts);
        showTransactionNotification(context, sender, kind, amountRial, ts);
    }

    private void savePendingSms(Context context, String sender, String body, long ts) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_QUEUE, "[]");
            JSONArray arr = new JSONArray(raw);

            JSONObject obj = new JSONObject();
            obj.put("address", sender);
            obj.put("body", body);
            obj.put("date", ts);
            arr.put(obj);

            // نگه‌داشتن حداکثر ۵۰ پیامک در صف
            if (arr.length() > 50) {
                JSONArray trimmed = new JSONArray();
                for (int i = arr.length() - 50; i < arr.length(); i++) {
                    trimmed.put(arr.get(i));
                }
                arr = trimmed;
            }

            prefs.edit().putString(KEY_QUEUE, arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    private void showTransactionNotification(
            Context context,
            String sender,
            String kind,
            long amountRial,
            long ts
    ) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "تراکنش‌های بانکی",
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("اعلان هوشمند برای دسته‌بندی پیامک‌های واریز و برداشت");
            channel.enableVibration(true);
            nm.createNotificationChannel(channel);
        }

        long toman = amountRial / 10L;
        String formattedToman = NumberFormat.getNumberInstance(Locale.US).format(toman);
        formattedToman = toPersianDigits(formattedToman);

        String title = "income".equals(kind)
                ? "این " + formattedToman + " تومنی که اومد حسابت برای چی بود؟"
                : "این " + formattedToman + " تومنی که خرج کردی برای چی بود؟";

        String text = "فرستنده: " + (sender.isEmpty() ? "بانک" : sender) + " — بزن تا دسته‌بندی کنی";

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra(EXTRA_OPEN_CATEGORIZE, true);

        int notifId = (int) (ts % 1_000_000_000L);
        PendingIntent pi = PendingIntent.getActivity(
                context,
                notifId,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pi);

        try {
            nm.notify(notifId, builder.build());
        } catch (SecurityException ignored) {
            // مجوز POST_NOTIFICATIONS هنوز داده نشده است
        }
    }

    private static String normalize(String input) {
        if (input == null) return "";
        StringBuilder sb = new StringBuilder(input.length());
        for (int i = 0; i < input.length(); i++) {
            char ch = input.charAt(i);
            if (ch >= '۰' && ch <= '۹') sb.append((char) ('0' + (ch - '۰')));
            else if (ch >= '٠' && ch <= '٩') sb.append((char) ('0' + (ch - '٠')));
            else if (ch == 'ي') sb.append('ی');
            else if (ch == 'ك') sb.append('ک');
            else if (ch == '٬') sb.append(',');
            else if (ch == '\u200c') sb.append(' ');
            else sb.append(ch);
        }
        return sb.toString();
    }

    private static String toPersianDigits(String input) {
        String fa = "۰۱۲۳۴۵۶۷۸۹";
        StringBuilder sb = new StringBuilder(input.length());
        for (int i = 0; i < input.length(); i++) {
            char ch = input.charAt(i);
            if (ch >= '0' && ch <= '9') sb.append(fa.charAt(ch - '0'));
            else sb.append(ch);
        }
        return sb.toString();
    }

    private static long parseNum(String raw) {
        if (raw == null) return -1L;
        try {
            return Long.parseLong(raw.replace(",", "").replace(" ", "").trim());
        } catch (NumberFormatException e) {
            return -1L;
        }
    }
}
