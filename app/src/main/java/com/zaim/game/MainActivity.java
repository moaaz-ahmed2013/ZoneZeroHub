package com.zaim.game;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.DhcpInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;

/** الواجهة كلها صفحات HTML داخل الـ APK (assets/www)، لذلك تعمل بدون إنترنت. */
public class MainActivity extends Activity {

    private WebView web;
    private final GameServer server = new GameServer();

    /** الدوال التي تستدعيها الصفحة عبر window.Android */
    public class Bridge {
        @JavascriptInterface
        public String getDeviceName() {
            String n = null;
            try { n = Settings.Global.getString(getContentResolver(), "device_name"); } catch (Exception ignored) { }
            if (n == null || n.trim().isEmpty()) {
                String m = Build.MODEL == null ? "Android" : Build.MODEL;
                String b = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER;
                n = m.toLowerCase().startsWith(b.toLowerCase()) ? m : (b + " " + m).trim();
            }
            return n;
        }

        /** عنوان بوابة الشبكة: عند الاتصال بهوت سبوت صديقك يكون هو عنوان المضيف */
        @JavascriptInterface
        public String getGateway() {
            try {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                DhcpInfo d = wm.getDhcpInfo();
                if (d != null && d.gateway != 0) return ip(d.gateway);
            } catch (Exception ignored) { }
            return "";
        }

        @JavascriptInterface
        public String getLocalIp() {
            String best = "";
            try {
                for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                    if (!ni.isUp() || ni.isLoopback()) continue;
                    for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                        if (a instanceof Inet4Address && !a.isLoopbackAddress()) {
                            String s = a.getHostAddress();
                            String name = ni.getName();
                            // نفضّل واجهة الهوت سبوت ثم الواي فاي، ونتجنب بيانات الجوال
                            if (name.startsWith("ap") || name.startsWith("swlan") || name.startsWith("wlan")) {
                                if (best.isEmpty() || name.startsWith("ap") || name.startsWith("swlan")) best = s;
                            } else if (best.isEmpty() && !name.startsWith("rmnet") && !name.startsWith("ccmni")) best = s;
                        }
                    }
                }
            } catch (Exception ignored) { }
            return best;
        }

        @JavascriptInterface
        public String startServer() {
            try { server.start(); return "ok"; } catch (Exception e) { return "تعذر تشغيل الخادم: " + e.getMessage(); }
        }

        @JavascriptInterface
        public void stopServer() { server.stop(); }

        @JavascriptInterface
        public void openHotspotSettings() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_MAIN);
                    i.setClassName("com.android.settings", "com.android.settings.TetherSettings");
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception e) {
                    try { startActivity(new Intent(Settings.ACTION_WIRELESS_SETTINGS)); }
                    catch (Exception e2) { try { startActivity(new Intent(Settings.ACTION_SETTINGS)); } catch (Exception ignored) { } }
                }
            });
        }

        private String ip(int a) {
            return (a & 0xff) + "." + ((a >> 8) & 0xff) + "." + ((a >> 16) & 0xff) + "." + ((a >> 24) & 0xff);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(0xFF0B1020);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage: الحفظ والإعدادات
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);

        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl("file:///android_asset/www/index.html");
        hideBars();
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideBars();
    }

    /** زر الرجوع: الصفحة تقرر (تعيد true لو تعاملت معه)، وإلا نخرج من التطبيق */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("(function(){try{return window.appBack?window.appBack():false}catch(e){return false}})()",
                v -> { if (!"true".equals(v)) MainActivity.super.onBackPressed(); });
    }

    @Override
    protected void onDestroy() {
        server.stop();
        super.onDestroy();
    }
}
