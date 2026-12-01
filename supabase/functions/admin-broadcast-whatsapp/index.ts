import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { dispatchNotificationEvent } from '../_shared/notifyDispatch.ts';

type Audience = 'opted_in' | 'all_providers' | 'one';
type Automation = 'none' | 'daily' | 'weekly' | 'monthly';
type Target = { id: string; phone_number: string; normalized_phone: string };

function nextRunIso(automation: Automation, from = new Date()): string | null {
  if (!automation || automation === 'none') return null;
  const d = new Date(from);
  if (automation === 'daily') d.setDate(d.getDate() + 1);
  else if (automation === 'weekly') d.setDate(d.getDate() + 7);
  else if (automation === 'monthly') d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

function digitsOnlyPhone(phone: string): string | null {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  return digits.length >= 9 ? digits : null;
}

/** Canonical key for dedupe — Congo trunk 0 after CC collapses to same identity. */
function canonicalPhoneKey(phone: string): string | null {
  const digits = digitsOnlyPhone(phone);
  if (!digits) return null;
  if ((digits.startsWith('2420') || digits.startsWith('2430')) && digits.length >= 12) {
    return `${digits.slice(0, 3)}${digits.slice(4)}`;
  }
  return digits;
}

function uniqueTargetsByPhone(
  recipients: { id: string; phone_number: string; role?: string | null; is_admin?: boolean | null }[]
): Target[] {
  const seen = new Set<string>();
  const targets: Target[] = [];

  for (const row of recipients || []) {
    if (!row.phone_number || row.is_admin === true || row.role === 'admin') continue;
    const sendPhone = digitsOnlyPhone(row.phone_number);
    const key = canonicalPhoneKey(row.phone_number);
    if (!sendPhone || !key || seen.has(key)) continue;
    seen.add(key);
    // Keep stored Congo form (2420…) for OpenWA chat resolution; dedupe by canonical key.
    targets.push({ id: row.id, phone_number: row.phone_number, normalized_phone: sendPhone });
  }

  return targets;
}

async function queueCampaign(
  admin: ReturnType<typeof createClient>,
  opts: {
    campaignId: string;
    title: string;
    headline: string;
    message: string;
    mediaUrl: string | null;
    mediaType: string;
    buttonLabel: string | null;
    buttonUrl: string | null;
    linkTitle: string | null;
    previewDomain: string | null;
    targets: Target[];
  }
) {
  const lines: string[] = [];
  if (opts.linkTitle) lines.push(opts.linkTitle);
  if (opts.previewDomain) lines.push(opts.previewDomain);
  if (lines.length) lines.push('');
  lines.push(opts.headline ? `*${opts.headline}*` : `*${opts.title}*`, '', opts.message);
  const composed = lines.join('\n');
  const ctaBlock = opts.buttonUrl
    ? `\n\n${opts.buttonLabel ? `${opts.buttonLabel}\n` : ''}${opts.buttonUrl}`
    : '';

  let queued = 0;
  for (const row of opts.targets) {
    const result = await dispatchNotificationEvent('marketing.campaign', {
      recipientPhone: row.normalized_phone,
      idempotencyKey: `marketing.campaign:${opts.campaignId}:${row.normalized_phone}`,
      variables: {
        message: composed,
        cta_block: ctaBlock,
        campaign_title: opts.title,
        button_label: opts.buttonLabel || '',
        button_url: opts.buttonUrl || '',
      },
      metadata: {
        campaign_id: opts.campaignId,
        media_url: opts.mediaUrl,
        media_type: opts.mediaUrl ? opts.mediaType : 'none',
        button_label: opts.buttonLabel,
        button_url: opts.buttonUrl,
        profile_id: row.id,
      },
    });
    if (result.ok) queued += 1;
  }
  return queued;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey =
      Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    if (!token || token.split('.').length < 3) {
      return new Response(
        JSON.stringify({ error: 'Session absente. Rechargez la page et reconnectez-vous.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({
          error: authError?.message
            ? `Session refusée : ${authError.message}`
            : 'Session refusée. Reconnectez-vous, puis renvoyez.',
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data: profile } = await admin
      .from('users')
      .select('is_admin, role')
      .eq('id', user.id)
      .maybeSingle();
    const isAdmin =
      profile?.is_admin === true ||
      profile?.role === 'admin' ||
      user.user_metadata?.is_admin === true;
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: 'Accès admin requis' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const action = String(body.action || 'send');

    // Dispatch des campagnes dues (programmation / automatisation)
    if (action === 'dispatch_due') {
      const nowIso = new Date().toISOString();
      const { data: due } = await admin
        .from('whatsapp_campaigns')
        .select('*')
        .eq('status', 'scheduled')
        .lte('scheduled_at', nowIso)
        .limit(20);

      let processed = 0;
      for (const camp of due || []) {
        let query = admin
          .from('users')
          .select('id, phone_number, whatsapp_marketing_opt_in, role, is_admin')
          .not('phone_number', 'is', null);
        if (camp.audience === 'one' && camp.target_user_id) {
          query = query.eq('id', camp.target_user_id);
        } else if (camp.audience === 'opted_in') {
          query = query.eq('whatsapp_marketing_opt_in', true);
        }
        const { data: recipients } = await query;
        const targets = uniqueTargetsByPhone(
          (recipients || []) as {
            id: string;
            phone_number: string;
            role?: string | null;
            is_admin?: boolean | null;
          }[]
        );

        const queued = await queueCampaign(admin, {
          campaignId: camp.id,
          title: camp.title,
          headline: camp.headline || '',
          message: camp.body,
          mediaUrl: camp.media_url,
          mediaType: camp.media_type || 'none',
          buttonLabel: camp.button_label,
          buttonUrl: camp.button_url,
          linkTitle: camp.link_title || camp.headline || camp.title,
          previewDomain: camp.preview_domain,
          targets,
        });

        const automation = (camp.automation || 'none') as Automation;
        const next = nextRunIso(automation);
        await admin
          .from('whatsapp_campaigns')
          .update({
            status: next ? 'scheduled' : queued > 0 ? 'sent' : 'failed',
            scheduled_at: next,
            queued_count: queued,
            updated_at: new Date().toISOString(),
          })
          .eq('id', camp.id);
        processed += 1;
      }

      return new Response(JSON.stringify({ success: true, processed }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const title = String(body.title || '').trim();
    const headline = String(body.headline || body.linkTitle || '').trim();
    const message = String(body.message || body.body || '').trim();
    const audience = (body.audience || 'opted_in') as Audience;
    const mediaUrl = String(body.mediaUrl || '').trim() || null;
    const mediaType = String(body.mediaType || 'none') as 'none' | 'image' | 'video' | 'document';
    const buttonLabel = String(body.buttonLabel || '').trim() || null;
    const buttonUrl = String(body.buttonUrl || '').trim() || null;
    const previewDomain = String(body.previewDomain || '').trim() || null;
    const linkTitle = String(body.linkTitle || headline || title).trim() || null;
    const targetUserId = String(body.userId || body.targetUserId || '').trim() || null;
    const scheduledAtRaw = String(body.scheduledAt || '').trim();
    const automation = (body.automation || 'none') as Automation;

    if (!title || !message) {
      return new Response(JSON.stringify({ error: 'Titre et message requis' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let query = admin
      .from('users')
      .select('id, phone_number, whatsapp_marketing_opt_in, role, is_admin')
      .not('phone_number', 'is', null);

    if (audience === 'one' && targetUserId) {
      query = query.eq('id', targetUserId);
    } else if (audience === 'opted_in') {
      query = query.eq('whatsapp_marketing_opt_in', true);
    }

    const { data: recipients, error: recErr } = await query;
    if (recErr) throw new Error(recErr.message);

    const targets = uniqueTargetsByPhone(
      (recipients || []) as {
        id: string;
        phone_number: string;
        role?: string | null;
        is_admin?: boolean | null;
      }[]
    );

    const scheduledAt = scheduledAtRaw ? new Date(scheduledAtRaw) : null;
    const scheduleInFuture =
      scheduledAt && !Number.isNaN(scheduledAt.getTime()) && scheduledAt.getTime() > Date.now();

    const { data: campaign, error: campErr } = await admin
      .from('whatsapp_campaigns')
      .insert({
        title,
        headline: headline || null,
        body: message,
        media_url: mediaUrl,
        media_type: mediaUrl ? mediaType : 'none',
        button_label: buttonLabel,
        button_url: buttonUrl,
        preview_domain: previewDomain,
        link_title: linkTitle,
        audience,
        target_user_id: targetUserId,
        status: scheduleInFuture ? 'scheduled' : 'queued',
        scheduled_at: scheduleInFuture
          ? scheduledAt!.toISOString()
          : automation !== 'none'
            ? nextRunIso(automation)
            : null,
        automation: automation === 'none' ? null : automation,
        queued_count: scheduleInFuture ? 0 : targets.length,
        created_by: user.id,
      })
      .select('id')
      .single();
    if (campErr) throw new Error(campErr.message);

    if (scheduleInFuture) {
      return new Response(
        JSON.stringify({
          success: true,
          campaignId: campaign.id,
          scheduled: true,
          scheduledAt: scheduledAt!.toISOString(),
          recipients: targets.length,
          queued: 0,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const queued = await queueCampaign(admin, {
      campaignId: campaign.id,
      title,
      headline,
      message,
      mediaUrl,
      mediaType,
      buttonLabel,
      buttonUrl,
      linkTitle,
      previewDomain,
      targets,
    });

    const next =
      automation !== 'none' ? nextRunIso(automation) : null;

    await admin
      .from('whatsapp_campaigns')
      .update({
        status: next ? 'scheduled' : queued > 0 ? 'sent' : 'failed',
        scheduled_at: next,
        queued_count: queued,
        updated_at: new Date().toISOString(),
      })
      .eq('id', campaign.id);

    return new Response(
      JSON.stringify({
        success: true,
        campaignId: campaign.id,
        recipients: targets.length,
        queued,
        automated: Boolean(next),
        nextRun: next,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error(err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erreur serveur' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
