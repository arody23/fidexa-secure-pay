"""Keep launch splash on white + splash_logo (never launcher adaptive crop)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
for rel in (
    "android/app/src/main/res/values/styles.xml",
    "android/app/src/main/res/values-night/styles.xml",
):
    p = ROOT / rel
    t = p.read_text(encoding="utf-8")
    t = t.replace("@mipmap/ic_launcher_foreground", "@drawable/splash_logo")
    t = t.replace(
        'windowSplashScreenIconBackgroundColor">@color/colorPrimary',
        'windowSplashScreenIconBackgroundColor">@color/splash_background',
    )
    t = t.replace(
        'windowSplashScreenIconBackgroundColor">@android:color/transparent',
        'windowSplashScreenIconBackgroundColor">@color/splash_background',
    )
    p.write_text(t, encoding="utf-8", newline="\n")
    print("patched", rel)
