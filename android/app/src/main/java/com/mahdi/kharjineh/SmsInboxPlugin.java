package com.mahdi.kharjineh;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.net.Uri;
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

// SmsInboxPlugin Implementation
@CapacitorPlugin(
    name = "SmsInbox",
    permissions = {
        @Permission(
            alias = "sms",
            strings = {
                Manifest.permission.READ_SMS,
                Manifest.permission.RECEIVE_SMS
            }
        )
    }
)
public class SmsInboxPlugin extends Plugin {

    private BroadcastReceiver smsReceiver;

    // BroadcastReceiver Setup
    @Override
    public void load() {
        smsReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if ("android.provider.Telephony.SMS_RECEIVED".equals(intent.getAction())) {
                    Bundle bundle = intent.getExtras();
                    if (bundle != null) {
                        Object[] pdus = (Object[]) bundle.get("pdus");
                        String format = bundle.getString("format");
                        if (pdus != null) {
                            for (Object pdu : pdus) {
                                SmsMessage message;
                                if (android.os.Build.VERSION.SDK_INT >= 23) {
                                    message = SmsMessage.createFromPdu((byte[]) pdu, format);
                                } else {
                                    message = SmsMessage.createFromPdu((byte[]) pdu);
                                }
                                JSObject sms = new JSObject();
                                sms.put("address", message.getOriginatingAddress());
                                sms.put("body", message.getMessageBody());
                                sms.put("date", message.getTimestampMillis());
                                notifyListeners("smsReceived", sms);
                            }
                        }
                    }
                }
            }
        };
        getContext().registerReceiver(smsReceiver, new IntentFilter("android.provider.Telephony.SMS_RECEIVED"));
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        if (smsReceiver != null) {
            getContext().unregisterReceiver(smsReceiver);
        }
    }

    // Inbox Reader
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

        JSArray smsList = new JSArray();
        Cursor cursor = getContext().getContentResolver().query(
                Uri.parse("content://sms/inbox"),
                new String[]{"address", "body", "date"},
                null,
                null,
                "date DESC"
        );

        if (cursor != null) {
            int count = 0;
            int indexAddress = cursor.getColumnIndex("address");
            int indexBody = cursor.getColumnIndex("body");
            int indexDate = cursor.getColumnIndex("date");

            while (cursor.moveToNext() && count < maxCount) {
                JSObject sms = new JSObject();
                sms.put("address", cursor.getString(indexAddress));
                sms.put("body", cursor.getString(indexBody));
                sms.put("date", cursor.getLong(indexDate));
                smsList.put(sms);
                count++;
            }
            cursor.close();
        }

        JSObject ret = new JSObject();
        ret.put("smsList", smsList);
        call.resolve(ret);
    }
}