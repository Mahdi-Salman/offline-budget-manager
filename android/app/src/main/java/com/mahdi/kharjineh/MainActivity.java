package com.mahdi.kharjineh;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

// MainActivity Configuration
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        registerPlugin(SmsInboxPlugin.class);
    }
}