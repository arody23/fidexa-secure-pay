package com.fidexapay.app;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int SYSTEM_BAR = Color.parseColor("#0B3B78");
    private static final int WHITE = Color.WHITE;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Required with Theme.SplashScreen — without this the activity crashes on launch.
        SplashScreen.installSplashScreen(this);

        super.onCreate(savedInstanceState);

        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FORCE_NOT_FULLSCREEN);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(SYSTEM_BAR);
        getWindow().setNavigationBarColor(SYSTEM_BAR);
        // Keep the window white so the splash → app transition is never navy.
        getWindow().setBackgroundDrawableResource(android.R.color.white);
        getWindow().getDecorView().setBackgroundColor(WHITE);

        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.show(WindowInsetsCompat.Type.systemBars());
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }

        final View content = findViewById(android.R.id.content);
        if (content != null) {
            // Navy only in the system-bar inset strips; WebView content stays light.
            content.setBackgroundColor(SYSTEM_BAR);
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(content);
        }
    }
}
