package com.agispecialist.velora.cityrunner;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Velora City Runner v2.0 — offline real-3D game shell (Three.js bundled in assets).
 * No internet permission, no ads SDK, no analytics, no data collection.
 *
 * AdMob wiring (later, only after the owner supplies real IDs):
 *  1. Paste IDs into assets/admob-config.json (appId / rewardedUnitId / interstitialUnitId).
 *  2. Add the Google Mobile Ads SDK (play-services-ads) — needs Gradle or manual AAR
 *     integration; add INTERNET + ACCESS_NETWORK_STATE permissions and the
 *     com.google.android.gms.ads.APPLICATION_ID meta-data to the manifest.
 *  3. Implement an "AndroidAds" JavascriptInterface with showRewarded(placement)
 *     and showInterstitial(), calling back window.__veloraRewardCb() on reward.
 *     The JS side (VeloraAds in index.html) already enforces: rewarded is opt-in
 *     only (revive / double coins); interstitial only after game over, max 1 per
 *     3 runs and 1 per 90 seconds, never during gameplay.
 *  4. Add UMP consent (EEA/UK) and update privacy policy + Data Safety before release.
 */
public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(11, 6, 32));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // local save only, on-device
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true; // fully offline: block every navigation
            }
        });
        setContentView(web);
        hideSystemUi();
        web.loadUrl("file:///android_asset/index.html");
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideSystemUi();
    }

    @Override
    public void onBackPressed() {
        // Game handles its own pause/menu; back exits only from the menu state is
        // handled in-page, so here we simply move the task to background.
        moveTaskToBack(true);
    }
}
