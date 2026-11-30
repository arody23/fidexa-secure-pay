import type { SupabaseClient } from '@supabase/supabase-js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

function readSecret(name: string): string | undefined {
  const raw = Deno.env.get(name);
  if (!raw) return undefined;
  return raw.trim().replace(/^["']|["']$/g, '');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToDer(pem: string): ArrayBuffer {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s/g, '');
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

let cachedToken: { value: string; exp: number } | null = null;

async function serviceAccountToken(): Promise<{ projectId: string; accessToken: string }> {
  const projectId = readSecret('FIREBASE_PROJECT_ID');
  const clientEmail = readSecret('FIREBASE_CLIENT_EMAIL');
  const privateKey = readSecret('FIREBASE_PRIVATE_KEY')?.replace(/\\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Secrets Firebase manquants (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY)');
  }

  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.exp > now + 60) {
    return { projectId, accessToken: cachedToken.value };
  }

  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const header = bytesToBase64Url(new TextEncoder().encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claim = bytesToBase64Url(
    new TextEncoder().encode(
      JSON.stringify({
        iss: clientEmail,
        sub: clientEmail,
        aud: TOKEN_URL,
        iat: now,
        exp: now + 3600,
        scope: SCOPE,
      })
    )
  );
  const unsigned = `${header}.${claim}`;
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned)
  );
  const jwt = `${unsigned}.${bytesToBase64Url(new Uint8Array(signature))}`;

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || 'Jeton OAuth Firebase refusé');
  }
  cachedToken = { value: json.access_token, exp: now + Number(json.expires_in || 3600) };
  return { projectId, accessToken: json.access_token };
}

export async function sendFcmToUser(
  supabase: SupabaseClient,
  userId: string,
  payload: { title: string; body: string; url?: string }
): Promise<{ sent: number; disabled: number }> {
  const { data: rows, error } = await supabase
    .from('device_push_tokens')
    .select('token')
    .eq('user_id', userId)
    .eq('enabled', true);
  if (error) throw new Error(error.message);
  if (!rows?.length) return { sent: 0, disabled: 0 };

  const { projectId, accessToken } = await serviceAccountToken();
  let sent = 0;
  const stale: string[] = [];

  for (const row of rows) {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          token: row.token,
          notification: { title: payload.title, body: payload.body },
          data: {
            title: payload.title,
            body: payload.body,
            url: payload.url || '/dashboard/notifications',
          },
          android: {
            priority: 'HIGH',
            notification: {
              channel_id: 'fidexa_alerts',
              sound: 'default',
              default_vibrate_timings: true,
              visibility: 'PUBLIC',
              notification_priority: 'PRIORITY_MAX',
            },
          },
        },
      }),
    });

    if (res.ok) {
      sent++;
      continue;
    }

    const errBody = await res.json().catch(() => ({}));
    const status = String(errBody?.error?.status || '');
    const message = String(errBody?.error?.message || res.status);
    console.error('[fcm] send failed', status, message);
    if (
      res.status === 404 ||
      status === 'NOT_FOUND' ||
      status === 'UNREGISTERED' ||
      message.includes('not a valid FCM') ||
      message.includes('UNREGISTERED')
    ) {
      stale.push(row.token);
    }
  }

  if (stale.length) {
    await supabase
      .from('device_push_tokens')
      .update({ enabled: false, invalidated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .in('token', stale);
  }

  return { sent, disabled: stale.length };
}
