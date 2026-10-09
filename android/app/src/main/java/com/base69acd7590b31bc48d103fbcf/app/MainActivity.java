package com.base69acd7590b31bc48d103fbcf.app;

import android.graphics.Color;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.rgb(11, 13, 18));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(false);
        }

        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(false);
        controller.setAppearanceLightNavigationBars(false);

        View content = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(content, (view, windowInsets) -> {
            Insets insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets imeInsets = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
            float density = getResources().getDisplayMetrics().density;
            int topCssPixels = Math.round(insets.top / density);
            int bottomCssPixels = Math.round(insets.bottom / density);
            int imeBottomCssPixels = Math.round(imeInsets.bottom / density);

            publishSafeAreaInsets(topCssPixels, bottomCssPixels, imeBottomCssPixels);
            return windowInsets;
        });
        ViewCompat.requestApplyInsets(content);
        routeIncomingRecoveryIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        routeIncomingRecoveryIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        View content = findViewById(android.R.id.content);
        content.post(() -> ViewCompat.requestApplyInsets(content));
    }

    private void publishSafeAreaInsets(int top, int bottom, int imeBottom) {
        if (getBridge() == null || getBridge().getWebView() == null) return;

        String script =
            "document.documentElement.classList.add('is-capacitor','is-android');" +
            "if(document.body){document.body.classList.add('is-capacitor','is-android');}" +
            "document.documentElement.style.setProperty('--emy-native-safe-top','" + top + "px');" +
            "document.documentElement.style.setProperty('--emy-native-safe-bottom','" + bottom + "px');" +
            "document.documentElement.style.setProperty('--emy-native-ime-bottom','" + imeBottom + "px');" +
            "window.dispatchEvent(new CustomEvent('emy:native-insets',{detail:{top:" + top + ",bottom:" + bottom + ",imeBottom:" + imeBottom + "}}));";

        getBridge().getWebView().post(() ->
            getBridge().getWebView().evaluateJavascript(script, null)
        );
    }

    private void routeIncomingRecoveryIntent(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        if (data == null || getBridge() == null || getBridge().getWebView() == null) return;

        String scheme = data.getScheme();
        String host = data.getHost();
        String path = data.getPath();
        boolean isWebRecovery =
            "https".equalsIgnoreCase(scheme) &&
            "useemy.com".equalsIgnoreCase(host) &&
            path != null && path.startsWith("/reset-password");
        boolean isCustomSchemeRecovery =
            "emy".equalsIgnoreCase(scheme) && "reset-password".equalsIgnoreCase(host);

        if (!isWebRecovery && !isCustomSchemeRecovery) return;

        StringBuilder localUrl = new StringBuilder("https://localhost/reset-password");
        if (data.getEncodedQuery() != null) localUrl.append('?').append(data.getEncodedQuery());
        if (data.getEncodedFragment() != null) localUrl.append('#').append(data.getEncodedFragment());

        getBridge().getWebView().postDelayed(
            () -> getBridge().getWebView().loadUrl(localUrl.toString()),
            180
        );
    }
}
