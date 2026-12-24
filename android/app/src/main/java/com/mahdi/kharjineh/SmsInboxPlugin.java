package com.mahdi.kharjineh;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.telephony.SmsMessage;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.LinkedHashMap;
import java.util.Map;

@CapacitorPlugin(
    name = "SmsInbox",
    permissions = {
        @Permission(
            alias = "sms",
            strings = {
                Manifest.permission.READ_SMS,
                Manifest.permission.RECEIVE_SMS
            }
        ),
        @Permission(
            alias = "notifications",
            strings = {
                Manifest.permission.POST_NOTIFICATIONS
            }
        )
    }
)
public class SmsInboxPlugin extends Plugin {

    private BroadcastReceiver smsReceiver;

    @Override
    public void load() {
        smsReceiver = new BroadcastReceiver() {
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
                    JSObject sms = new JSObject();
                    sms.put("address", entry.getKey());
                    sms.put("body", entry.getValue().toString());
                    sms.put("date", timestamps.get(entry.getKey()));
                    notifyListeners("smsReceived", sms);
                }
            }
        };

        IntentFilter filter = new IntentFilter("android.provider.Telephony.SMS_RECEIVED");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(smsReceiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            getContext().registerReceiver(smsReceiver, filter);
        }
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        if (smsReceiver != null) {
            try {
                getContext().unregisterReceiver(smsReceiver);
            } catch (IllegalArgumentException ignored) {
            }
            smsReceiver = null;
        }
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        if (getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("notifications", call, "notifPermissionsCallback");
    }

    @PermissionCallback
    private void notifPermissionsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void consumePendingSms(PluginCall call) {
        JSArray smsList = new JSArray();
        try {
            SharedPreferences prefs = getContext().getSharedPreferences(
                    SmsBroadcastReceiver.PREFS_NAME,
                    Context.MODE_PRIVATE
            );
            String raw = prefs.getString(SmsBroadcastReceiver.KEY_QUEUE, "[]");
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                JSObject item = new JSObject();
                item.put("address", o.optString("address", ""));
                item.put("body", o.optString("body", ""));
                item.put("date", o.optLong("date", 0L));
                smsList.put(item);
            }
            if (arr.length() > 0) {
                prefs.edit().remove(SmsBroadcastReceiver.KEY_QUEUE).apply();
            }
        } catch (Exception ignored) {
        }

        boolean openPrompt = false;
        if (getActivity() != null && getActivity().getIntent() != null) {
            openPrompt = getActivity().getIntent().getBooleanExtra(
                    SmsBroadcastReceiver.EXTRA_OPEN_CATEGORIZE,
                    false
            );
            getActivity().getIntent().removeExtra(SmsBroadcastReceiver.EXTRA_OPEN_CATEGORIZE);
        }

        JSObject ret = new JSObject();
        ret.put("smsList", smsList);
        ret.put("openPrompt", openPrompt);
        call.resolve(ret);
    }

    @PluginMethod
    public void getSmsList(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            requestPermissionForAlias("sms", call, "permissionsCallback");
            return;
        }
        readSms(call);
    }

    @PermissionCallback
    private void permissionsCallback(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            readSms(call);
        } else {
            call.reject("Permission denied");
        }
    }

    private void readSms(PluginCall call) {
        JSObject filter = call.getObject("filter", new JSObject());
        int maxCount = filter.getInteger("maxCount", 300);
        long sinceTs = filter.optLong("sinceTs", 0L);

        String selection = sinceTs > 0 ? "date >= ?" : null;
        String[] selectionArgs = sinceTs > 0 ? new String[]{String.valueOf(sinceTs)} : null;

        JSArray smsList = new JSArray();
        Cursor cursor = getContext().getContentResolver().query(
                Uri.parse("content://sms/inbox"),
                new String[]{"address", "body", "date"},
                selection,
                selectionArgs,
                "date DESC"
        );

        if (cursor != null) {
            try {
                int count = 0;
                int indexAddress = cursor.getColumnIndex("address");
                int indexBody = cursor.getColumnIndex("body");
                int indexDate = cursor.getColumnIndex("date");

                while (cursor.moveToNext() && count < maxCount) {
                    String address = indexAddress >= 0 ? cursor.getString(indexAddress) : "";
                    String body = indexBody >= 0 ? cursor.getString(indexBody) : "";
                    long date = indexDate >= 0 ? cursor.getLong(indexDate) : 0L;

                    JSObject sms = new JSObject();
                    sms.put("address", address != null ? address : "");
                    sms.put("body", body != null ? body : "");
                    sms.put("date", date);
                    smsList.put(sms);
                    count++;
                }
            } finally {
                cursor.close();
            }
        }

        JSObject ret = new JSObject();
        ret.put("smsList", smsList);
        call.resolve(ret);
    }
}
