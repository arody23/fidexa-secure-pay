import { useEffect } from 'react';
import { Keyboard, KeyboardResize } from '@capacitor/keyboard';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import AppUpdatePrompt from '@/components/AppUpdatePrompt';
import { isNativeApp } from '@/lib/native';
import { startNativePush } from '@/lib/nativePush';

const SYSTEM_BAR = '#0B3B78';

export default function NativeAppShell() {
  useEffect(() => {
    if (!isNativeApp()) return;

    // Always dismiss splash ASAP so a white screen never sticks if JS loads late.
    void SplashScreen.hide({ fadeOutDuration: 120 }).catch(() => undefined);

    void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined);
    void StatusBar.setBackgroundColor({ color: SYSTEM_BAR }).catch(() => undefined);
    void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);

    const root = document.documentElement;
    root.style.setProperty('--safe-top', '0px');
    root.style.setProperty('--safe-bottom', '0px');
    root.style.setProperty('--safe-left', '0px');
    root.style.setProperty('--safe-right', '0px');

    void Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => undefined);
    void Keyboard.setResizeMode({ mode: KeyboardResize.Native }).catch(() => undefined);

    let stopPush: (() => void) | undefined;
    void startNativePush()
      .then((stop) => {
        stopPush = stop;
      })
      .catch(() => undefined);

    return () => {
      stopPush?.();
    };
  }, []);

  if (!isNativeApp()) return null;
  return <AppUpdatePrompt />;
}
