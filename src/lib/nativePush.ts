import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { supabase } from '@/integrations/supabase/client';

const TOKEN_KEY = 'fidexa.fcm_token';
const CHANNEL_ID = 'fidexa_alerts';

export type NativeNotificationPermission =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'prompt-with-rationale'
  | 'unknown';

export async function checkNativeNotificationPermission(): Promise<NativeNotificationPermission> {
  if (!Capacitor.isNativePlatform()) return 'unknown';
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    const status = await PushNotifications.checkPermissions();
    return status.receive ?? 'unknown';
  } catch (err) {
    console.warn('[fcm] permission check failed', err);
    return 'unknown';
  }
}

let started = false;
let currentToken: string | null = null;
let currentUserId: string | null = null;

/**
 * google-services.json is shipped in android/app (package com.fidexapay.app).
 * Registering without that file crashes the Android process.
 */
export function isNativeFcmConfigured(): boolean {
  return Capacitor.getPlatform() === 'android';
}

export async function disableNativePushToken() {
  const stored = currentToken || (await Preferences.get({ key: TOKEN_KEY })).value;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user?.id || currentUserId;
  if (!stored || !userId) return;
  const db = supabase as unknown as {
    from: (t: string) => {
      update: (row: Record<string, string | boolean>) => {
        eq: (c: string, v: string) => { eq: (c2: string, v2: string) => Promise<{ error: { message: string } | null }> };
      };
    };
  };
  const { error } = await db
    .from('device_push_tokens')
    .update({ enabled: false, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('token', stored);
  if (error) console.warn('[fcm] token disable failed', error.message);
}

async function persistToken(userId: string, token: string) {
  currentToken = token;
  currentUserId = userId;
  await Preferences.set({ key: TOKEN_KEY, value: token });

  const { error } = await (supabase as unknown as {
    from: (t: string) => {
      upsert: (
        row: Record<string, string | boolean>,
        opts: { onConflict: string }
      ) => Promise<{ error: { message: string } | null }>;
    };
  })
    .from('device_push_tokens')
    .upsert(
      {
        user_id: userId,
        token,
        platform: 'android',
        enabled: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,token' }
    );
  if (error) {
    console.warn('[fcm] token saved locally; DB upsert failed', error.message);
  }
}

/** Shows a tray notification only while the app is in the foreground. */
async function showForegroundNotification(title: string, body: string) {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Alertes FidexaPay',
      description: 'Paiements, transactions et sécurité',
      importance: 5,
      visibility: 1,
      sound: 'default',
      vibration: true,
    });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: Math.floor(Date.now() % 2_000_000_000),
          title,
          body,
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_fidexa',
        },
      ],
    });
  } catch (err) {
    console.warn('[fcm] foreground display failed', err);
  }
}

/**
 * Registers this device with FCM and keeps the token tied to the signed-in user.
 * Background, lock-screen and killed-app delivery is done by Android + FCM.
 */
export async function startNativePush(): Promise<() => void> {
  if (!Capacitor.isNativePlatform() || !isNativeFcmConfigured() || started) {
    return () => undefined;
  }

  started = true;
  const handles: Array<{ remove: () => Promise<void> }> = [];

  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');

    await PushNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Alertes FidexaPay',
      description: 'Paiements, transactions et sécurité',
      importance: 5,
      visibility: 1,
      sound: 'default',
      vibration: true,
      lights: true,
      lightColor: '#0B3B78',
    }).catch(() => undefined);

    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== 'granted') {
      started = false;
      return () => undefined;
    }

    handles.push(
      await PushNotifications.addListener('registration', (token) => {
        void (async () => {
          if (!token.value) return;
          currentToken = token.value;
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) return;
          await persistToken(user.id, token.value);
        })();
      })
    );

    handles.push(
      await PushNotifications.addListener('registrationError', (err) => {
        console.warn('[fcm] registration error', err);
      })
    );

    handles.push(
      await PushNotifications.addListener('pushNotificationReceived', (notification) => {
        const data = notification.data as { title?: string; body?: string } | undefined;
        const title = notification.title || data?.title || 'FidexaPay';
        const body = notification.body || data?.body || 'Nouvelle notification';
        void showForegroundNotification(title, body);
      })
    );

    handles.push(
      await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const raw = action.notification.data as { url?: string; link?: string } | undefined;
        const path = raw?.url || raw?.link;
        if (path && typeof path === 'string') {
          const target = path.startsWith('http')
            ? path
            : `${window.location.origin}${path.startsWith('/') ? path : `/${path}`}`;
          window.location.assign(target);
        } else {
          window.location.assign('/dashboard/notifications');
        }
      })
    );

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') return;
      if (session?.user && currentToken) {
        void persistToken(session.user.id, currentToken);
      }
    });

    await PushNotifications.register();

    return () => {
      started = false;
      authSub.subscription.unsubscribe();
      handles.forEach((h) => void h.remove());
    };
  } catch (err) {
    console.warn('[fcm] native push unavailable', err);
    started = false;
    return () => undefined;
  }
}

export async function enableNativePush(): Promise<boolean> {
  if (!isNativeFcmConfigured()) return false;
  const stop = await startNativePush();
  if (!started) {
    stop();
    return false;
  }
  return true;
}
