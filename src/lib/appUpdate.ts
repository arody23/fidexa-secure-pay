import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { supabase } from '@/integrations/supabase/client';
import { APP_PUBLIC_URL } from '@/config/site';
import { isNativeApp } from '@/lib/native';

export type AppRelease = {
  platform: 'android' | 'ios';
  version_code: number;
  version_name: string;
  apk_url: string;
  force_update: boolean;
  notes: string | null;
};

export type AppUpdateStatus = {
  updateAvailable: boolean;
  forceUpdate: boolean;
  current: { version: string; build: number };
  latest: AppRelease | null;
};

const DISMISS_KEY = 'fidexapay_app_update_dismissed_code';

function platformKey(): 'android' | 'ios' | null {
  const p = Capacitor.getPlatform();
  if (p === 'android' || p === 'ios') return p;
  return null;
}

function resolveApkUrl(url: string): string {
  const trimmed = String(url || '').trim();
  if (!trimmed) return `${APP_PUBLIC_URL}/downloads/FidexaPay.apk`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${APP_PUBLIC_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

type ReleaseRow = {
  platform: string;
  version_code: number;
  version_name: string;
  apk_url: string;
  force_update: boolean;
  notes: string | null;
};

export async function fetchLatestRelease(
  platform: 'android' | 'ios' = 'android'
): Promise<AppRelease | null> {
  // Table absente du types.ts généré pour l’instant.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from('app_releases')
    .select('platform, version_code, version_name, apk_url, force_update, notes')
    .eq('platform', platform)
    .eq('is_active', true)
    .order('version_code', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as ReleaseRow;
  return {
    platform: row.platform as 'android' | 'ios',
    version_code: Number(row.version_code),
    version_name: String(row.version_name),
    apk_url: resolveApkUrl(String(row.apk_url)),
    force_update: Boolean(row.force_update),
    notes: row.notes ? String(row.notes) : null,
  };
}

export async function getInstalledAppInfo(): Promise<{ version: string; build: number }> {
  try {
    const info = await App.getInfo();
    const build = Number.parseInt(String(info.build || '0'), 10);
    return {
      version: String(info.version || '0'),
      build: Number.isFinite(build) ? build : 0,
    };
  } catch {
    return { version: '0', build: 0 };
  }
}

export async function checkAppUpdate(): Promise<AppUpdateStatus | null> {
  if (!isNativeApp()) return null;
  const platform = platformKey();
  if (!platform) return null;

  const [current, latest] = await Promise.all([
    getInstalledAppInfo(),
    fetchLatestRelease(platform),
  ]);

  if (!latest) {
    return { updateAvailable: false, forceUpdate: false, current, latest: null };
  }

  const updateAvailable = latest.version_code > current.build;
  return {
    updateAvailable,
    forceUpdate: updateAvailable && latest.force_update,
    current,
    latest,
  };
}

export async function wasUpdateDismissed(versionCode: number): Promise<boolean> {
  const { value } = await Preferences.get({ key: DISMISS_KEY });
  return value === String(versionCode);
}

export async function dismissUpdate(versionCode: number): Promise<void> {
  await Preferences.set({ key: DISMISS_KEY, value: String(versionCode) });
}
