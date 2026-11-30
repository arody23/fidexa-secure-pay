p = r"C:\Users\Aroman EMESTHU\Fidexa\fidexa-secure-pay\android\app\src\main\res\values\styles.xml"
t = open(p, encoding="utf-8").read()
t = t.replace("@mipmap/ic_launcher_foreground", "@drawable/splash_logo")
t = t.replace(
    'android:windowSplashScreenIconBackgroundColor">@color/colorPrimary',
    'android:windowSplashScreenIconBackgroundColor">@android:color/transparent',
)
open(p, "w", encoding="utf-8", newline="\n").write(t)
print("patched")
