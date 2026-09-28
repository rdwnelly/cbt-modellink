package com.cbteschool.app;

import android.app.Activity;
import android.os.Build;
import android.view.View;
import android.view.WindowManager;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.Promise;

public class KioskModule extends ReactContextBaseJavaModule {
    private static final String MODULE_NAME = "CBTKiosk";
    private final ReactApplicationContext reactContext;

    public KioskModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
    }

    @NonNull
    @Override
    public String getName() {
        return MODULE_NAME;
    }

    /**
     * Memulai Screen Pinning / Lock Task Mode di Android
     * Tombol Home, Recent Apps, dan Notifikasi dikunci
     */
    @ReactMethod
    public void startLockTask(Promise promise) {
        final Activity activity = getCurrentActivity();
        if (activity == null) {
            if (promise != null) promise.reject("ACTIVITY_NULL", "Activity is null");
            return;
        }

        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    // 1. Kunci layar ke aplikasi saat ini
                    activity.startLockTask();

                    // 2. Pasang FLAG_SECURE untuk blokir screenshot & perekaman
                    activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);

                    // 3. Fullscreen immersive sticky
                    View decorView = activity.getWindow().getDecorView();
                    int uiOptions = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE;
                    decorView.setSystemUiVisibility(uiOptions);

                    if (promise != null) promise.resolve(true);
                } catch (Exception e) {
                    if (promise != null) promise.reject("LOCK_TASK_ERROR", e.getMessage());
                }
            }
        });
    }

    /**
     * Menghentikan Screen Pinning / Lock Task Mode
     */
    @ReactMethod
    public void stopLockTask(Promise promise) {
        final Activity activity = getCurrentActivity();
        if (activity == null) {
            if (promise != null) promise.reject("ACTIVITY_NULL", "Activity is null");
            return;
        }

        activity.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    activity.stopLockTask();
                    activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                    if (promise != null) promise.resolve(true);
                } catch (Exception e) {
                    if (promise != null) promise.reject("STOP_LOCK_TASK_ERROR", e.getMessage());
                }
            }
        });
    }
}
