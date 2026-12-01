import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Globe, Lock, Crown } from 'lucide-react';
import { getPlan } from '@/lib/plans';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts';
import {
  convertToUSD,
  formatUSD,
  formatAmount,
  commissionToUSD,
  normalizeCurrency,
} from '@/lib/currency';
import { isActivelyInEscrow } from '@/lib/escrowConfig';
import { COVERAGE_COUNTRIES } from '@/lib/kpayProviders';
import { countryFlagEmoji } from '@/lib/worldDialCodes';

interface PaymentLinkRow {
  id: string;
  amount: number;
  status: string;
  order_status?: string | null;
  is_paid: boolean;
  escrow_released: boolean | null;
  refunded?: boolean | null;
  created_at: string;
  provider_id: string | null;
  commission_amount: number | null;
}

interface Stats {
  totalUsers: number;
  verifiedUsers: number;
  kycPending: number;
  kycVerified: number;
  kycRejected: number;
  totalTransactions: number;
  paidTransactions: number;
  pendingDisputes: number;
  totalCommissions: number;
  releasedCommissions: number;
  escrowCommissions: number;
  fidexaBalance: number;
  totalIncoming: number;
}

const revenueChartConfig = {
  revenue: { label: 'Volume payé (USD)', color: '#2bb673' },
} satisfies ChartConfig;

const signupChartConfig = {
  signups: { label: 'Inscriptions', color: '#0b3b78' },
} satisfies ChartConfig;

interface ProfileSnap {
  id: string;
  created_at: string;
  country: string | null;
  kyc_status: string | null;
  plan: string | null;
  plan_expires_at: string | null;
  verified: boolean | null;
  role?: string | null;
  is_admin?: boolean | null;
}

async function countExact(
  query: PromiseLike<{ count: number | null; error: { message?: string } | null }>
) {
  try {
    const { count, error } = await query;
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    verifiedUsers: 0,
    kycPending: 0,
    kycVerified: 0,
    kycRejected: 0,
    totalTransactions: 0,
    paidTransactions: 0,
    pendingDisputes: 0,
    totalCommissions: 0,
    releasedCommissions: 0,
    escrowCommissions: 0,
    fidexaBalance: 0,
    totalIncoming: 0,
  });
  const [links, setLinks] = useState<PaymentLinkRow[]>([]);
  const [currencyMap, setCurrencyMap] = useState<Record<string, string>>({});
  const [recentActivities, setRecentActivities] = useState<
    { id: string; description: string; created_at: string }[]
  >([]);
  const [profiles, setProfiles] = useState<ProfileSnap[]>([]);
  const [ops, setOps] = useState({
    supportOpen: 0,
    withdrawalsPending: 0,
    failedNotifs: 0,
    devices: 0,
  });
  const [incidents, setIncidents] = useState<
    { id: string; label: string; detail: string; at: string }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subscribers, setSubscribers] = useState<
    {
      id: string;
      full_name: string | null;
      email: string;
      plan: string | null;
      plan_billing_cycle: string | null;
      plan_expires_at: string | null;
      subscription_status: string | null;
      amount_usd: number | null;
    }[]
  >([]);

  useEffect(() => {
    loadDashboardData();

    const channel = supabase
      .channel('admin-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_links' }, () => {
        loadDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
        loadDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'disputes' }, () => {
        loadDashboardData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'refund_settlements' }, () => {
        loadDashboardData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadDashboardData = async () => {
    try {
      setError('');

      const [usersResult, disputesResult, linksResult, subsUsersResult] = await Promise.all([
        supabase
          .from('users')
          .select('id, verified, kyc_status, role, is_admin, created_at, country, plan, plan_expires_at'),
        supabase.from('disputes').select('id', { count: 'exact' }).eq('status', 'open'),
        supabase
          .from('payment_links')
          .select(
            'id, amount, status, order_status, is_paid, escrow_released, refunded, created_at, provider_id, commission_amount'
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('users')
          .select(
            'id, full_name, email, plan, plan_billing_cycle, plan_expires_at, subscription_status, role, is_admin'
          )
          .not('plan', 'is', null)
          .neq('plan', 'basique')
          .order('plan_expires_at', { ascending: true }),
      ]);

      const allUsers = ((usersResult.data || []) as ProfileSnap[]).filter(
        (u) => !u.is_admin && u.role !== 'admin' && u.role !== 'support' && u.role !== 'moderator'
      );
      setProfiles(allUsers);
      const allLinks = (linksResult.data || []) as (PaymentLinkRow & { refunded?: boolean | null })[];
      setLinks(allLinks);

      const providerIds = [
        ...new Set(allLinks.map((l) => l.provider_id).filter(Boolean)),
      ] as string[];

      let currencies: Record<string, string> = {};
      if (providerIds.length > 0) {
        const { data: providers } = await supabase
          .from('users')
          .select('id, currency')
          .in('id', providerIds);
        currencies = Object.fromEntries(
          (providers || []).map((p) => [p.id, normalizeCurrency(p.currency)])
        );
      }
      setCurrencyMap(currencies);

      const getCurrency = (link: PaymentLinkRow) =>
        (link.provider_id && currencies[link.provider_id]) || 'FCFA';

      let totalIncomingUSD = 0;
      let totalCommissionsUSD = 0;
      let releasedCommissionsUSD = 0;
      let escrowCommissionsUSD = 0;

      for (const link of allLinks) {
        const currency = getCurrency(link);
        if (link.is_paid) {
          totalIncomingUSD += convertToUSD(link.amount, currency);
          const commission =
            link.commission_amount != null
              ? convertToUSD(link.commission_amount, currency)
              : commissionToUSD(link.amount, currency);
          totalCommissionsUSD += commission;
          // Commission gagnée : libération prestataire OU remboursement client (part FidexaPay retenue)
          if (link.escrow_released || link.refunded) {
            releasedCommissionsUSD +=
              link.commission_amount != null
                ? convertToUSD(link.commission_amount, currency)
                : commissionToUSD(link.amount, currency);
          } else if (isActivelyInEscrow(link)) {
            // Uniquement les commandes encore vraiment en escrow (pas annulées / litige tranché)
            escrowCommissionsUSD += commission;
          }
        }
      }

      setStats({
        totalUsers: allUsers.length,
        verifiedUsers: allUsers.filter((u) => u.verified).length,
        kycPending: allUsers.filter((u) => u.kyc_status === 'pending').length,
        kycVerified: allUsers.filter((u) => u.kyc_status === 'verified').length,
        kycRejected: allUsers.filter((u) => u.kyc_status === 'rejected').length,
        totalTransactions: allLinks.length,
        paidTransactions: allLinks.filter((l) => l.is_paid).length,
        pendingDisputes: disputesResult.count || 0,
        totalCommissions: totalCommissionsUSD,
        releasedCommissions: releasedCommissionsUSD,
        escrowCommissions: escrowCommissionsUSD,
        fidexaBalance: releasedCommissionsUSD,
        totalIncoming: totalIncomingUSD,
      });

      setRecentActivities(
        allLinks.slice(0, 8).map((link) => {
          const currency = getCurrency(link);
          const { original, usd } = formatAmountWithMeta(link.amount, currency);
          return {
            id: link.id,
            description: `${link.is_paid ? 'Paiement' : 'Commande'} — ${original} (${usd})`,
            created_at: link.created_at,
          };
        })
      );

      const paidUsers = ((subsUsersResult.data || []) as {
        id: string;
        full_name: string | null;
        email: string;
        plan: string | null;
        plan_billing_cycle: string | null;
        plan_expires_at: string | null;
        subscription_status: string | null;
        role?: string | null;
        is_admin?: boolean | null;
      }[]).filter((u) => !u.is_admin && u.role !== 'admin');

      const userIds = paidUsers.map((u) => u.id);
      let amountByUser: Record<string, number> = {};
      if (userIds.length) {
        const { data: paidSubs } = await supabase
          .from('subscriptions')
          .select('user_id, amount_usd, status, created_at')
          .in('user_id', userIds)
          .in('status', ['paid', 'active'])
          .order('created_at', { ascending: false });
        for (const row of paidSubs || []) {
          const uid = String(row.user_id || '');
          if (uid && amountByUser[uid] == null && row.amount_usd != null) {
            amountByUser[uid] = Number(row.amount_usd);
          }
        }
      }

      setSubscribers(
        paidUsers.map((u) => ({
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          plan: u.plan,
          plan_billing_cycle: u.plan_billing_cycle,
          plan_expires_at: u.plan_expires_at,
          subscription_status: u.subscription_status,
          amount_usd: amountByUser[u.id] ?? null,
        }))
      );

      const supportOpen = await countExact(
        supabase
          .from('support_conversations')
          .select('id', { count: 'exact', head: true })
          .neq('status', 'closed')
      );
      const withdrawalsPending = await countExact(
        (supabase as unknown as { from: (t: string) => { select: (c: string, o: { count: 'exact'; head: true }) => { eq: (col: string, val: string) => Promise<{ count: number | null; error: { message?: string } | null }> } } })
          .from('withdrawals')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending')
      );
      const failedNotifs = await countExact(
        (supabase as unknown as { from: (t: string) => { select: (c: string, o: { count: 'exact'; head: true }) => { eq: (col: string, val: string) => Promise<{ count: number | null; error: { message?: string } | null }> } } })
          .from('notification_logs')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'failed')
      );
      let devices = 0;
      try {
        const deviceRes = await (supabase as unknown as {
          from: (t: string) => {
            select: (c: string, o: { count: 'exact'; head: true }) => Promise<{ count: number | null; error: { message?: string } | null }>;
          };
        })
          .from('device_push_tokens')
          .select('user_id', { count: 'exact', head: true });
        if (!deviceRes.error) devices = deviceRes.count ?? 0;
      } catch {
        devices = 0;
      }

      setOps({ supportOpen, withdrawalsPending, failedNotifs, devices });

      try {
        const failedLogs = await (supabase as unknown as {
          from: (t: string) => {
            select: (c: string) => {
              eq: (col: string, val: string) => {
                order: (col: string, o: { ascending: boolean }) => {
                  limit: (n: number) => Promise<{
                    data: { id?: string; event_type?: string; error?: string | null; created_at?: string }[] | null;
                    error: { message?: string } | null;
                  }>;
                };
              };
            };
          };
        })
          .from('notification_logs')
          .select('id, event_type, error, created_at')
          .eq('status', 'failed')
          .order('created_at', { ascending: false })
          .limit(6);
        if (!failedLogs.error) {
          setIncidents(
            (failedLogs.data || [])
              .filter((row) => row.id)
              .map((row) => ({
                id: String(row.id),
                label: row.event_type || 'Notification',
                detail: row.error || 'Échec sans détail',
                at: row.created_at || new Date().toISOString(),
              }))
          );
        } else {
          setIncidents([]);
        }
      } catch {
        setIncidents([]);
      }
    } catch (err) {
      console.error('Error loading dashboard:', err);
      setError('Erreur lors du chargement des données.');
    } finally {
      setLoading(false);
    }
  };

  function formatAmountWithMeta(amount: number, currency: string) {
    const original = formatAmount(amount, currency);
    const usd = formatUSD(convertToUSD(amount, currency));
    return { original, usd };
  }

  const revenueByDay = useMemo(() => {
    const days: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days[key] = 0;
    }
    for (const link of links) {
      if (!link.is_paid) continue;
      const day = link.created_at.slice(0, 10);
      if (day in days) {
        const currency =
          (link.provider_id && currencyMap[link.provider_id]) || 'FCFA';
        days[day] += convertToUSD(link.amount, currency);
      }
    }
    return Object.entries(days).map(([date, revenue]) => ({
      date: new Date(date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
      revenue: Math.round(revenue * 100) / 100,
    }));
  }, [links, currencyMap]);

  const escrowOverview = useMemo(() => {
    const active = links.filter((l) => isActivelyInEscrow(l));
    const disputed = links.filter(
      (l) =>
        l.is_paid &&
        !l.escrow_released &&
        !l.refunded &&
        String(l.order_status || '').toLowerCase() === 'disputed'
    );
    const released = links.filter((l) => l.is_paid && l.escrow_released);
    const refunded = links.filter((l) => l.is_paid && l.refunded);
    const getCurrency = (link: PaymentLinkRow) =>
      (link.provider_id && currencyMap[link.provider_id]) || 'FCFA';
    const activeUSD = active.reduce((s, l) => s + convertToUSD(l.amount, getCurrency(l)), 0);
    const disputedUSD = disputed.reduce((s, l) => s + convertToUSD(l.amount, getCurrency(l)), 0);
    return {
      activeCount: active.length,
      activeUSD,
      disputedCount: disputed.length,
      disputedUSD,
      releasedCount: released.length,
      refundedCount: refunded.length,
    };
  }, [links, currencyMap]);

  const monthlyVolume = useMemo(() => {
    const months: Record<string, number> = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months[key] = 0;
    }
    for (const link of links) {
      const key = link.created_at.slice(0, 7);
      if (key in months) {
        months[key]++;
      }
    }
    return Object.entries(months).map(([key, count]) => ({
      month: new Date(key + '-01').toLocaleDateString('fr-FR', { month: 'short' }),
      transactions: count,
    }));
  }, [links]);

  const growth = useMemo(() => {
    const now = Date.now();
    const day = 86400000;
    const stamp = (iso: string) => new Date(iso).getTime();
    const signups30 = profiles.filter((u) => stamp(u.created_at) >= now - 30 * day).length;
    const signupsPrev = profiles.filter((u) => {
      const t = stamp(u.created_at);
      return t >= now - 60 * day && t < now - 30 * day;
    }).length;
    const delta = signupsPrev === 0 ? null : Math.round(((signups30 - signupsPrev) / signupsPrev) * 100);
    const activeIds = new Set(
      links
        .filter((l) => l.provider_id && stamp(l.created_at) >= now - 30 * day)
        .map((l) => l.provider_id as string)
    );
    const paid = profiles.filter((u) => u.plan && u.plan !== 'basique');
    const churned = paid.filter((u) => u.plan_expires_at && stamp(u.plan_expires_at) < now).length;
    const withLink = new Set(links.map((l) => l.provider_id).filter(Boolean)).size;
    const withPaid = new Set(links.filter((l) => l.is_paid && l.provider_id).map((l) => l.provider_id)).size;
    const weeks: { label: string; signups: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - i * 7);
      const end = start.getTime() + 7 * day;
      weeks.push({
        label: start.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
        signups: profiles.filter((u) => {
          const t = stamp(u.created_at);
          return t >= start.getTime() && t < end;
        }).length,
      });
    }
    const countries = new Map<string, number>();
    for (const u of profiles) {
      const name = (u.country || '').trim() || 'Non renseigné';
      countries.set(name, (countries.get(name) || 0) + 1);
    }
    const countryRows = [...countries.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }));
    return {
      signups30,
      delta,
      activeProviders: activeIds.size,
      paying: paid.length - churned,
      churned,
      churnRate: paid.length ? Math.round((churned / paid.length) * 100) : 0,
      funnel: [
        { label: 'Comptes', value: profiles.length },
        { label: 'KYC validé', value: profiles.filter((u) => u.kyc_status === 'verified').length },
        { label: 'Ont créé un lien', value: withLink },
        { label: 'Ont encaissé', value: withPaid },
      ],
      weeks,
      countryRows,
      maxCountry: countryRows[0]?.count || 1,
    };
  }, [profiles, links]);

  const statusRows = useMemo(() => {
    const paid = links.filter((l) => l.is_paid && !l.refunded).length;
    const escrow = links.filter((l) => isActivelyInEscrow(l)).length;
    const released = links.filter((l) => l.is_paid && l.escrow_released).length;
    const cancelled = links.filter((l) => l.status === 'cancelled' || l.refunded).length;
    const unpaid = links.filter((l) => !l.is_paid && l.status !== 'cancelled').length;
    return [
      { label: 'Payées', value: paid },
      { label: 'Encore en escrow', value: escrow },
      { label: 'Libérées', value: released },
      { label: 'Annulées ou remboursées', value: cancelled },
      { label: 'Non payées', value: unpaid },
    ];
  }, [links]);

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-primary" />
          <p className="text-muted-foreground">Chargement du tableau de bord...</p>
        </div>
      </div>
    );
  }

  const moneyCards = [
    { title: 'Volume payé', value: formatUSD(stats.totalIncoming), hint: `${stats.paidTransactions} paiements encaissés` },
    { title: 'Commissions libérées', value: formatUSD(stats.releasedCommissions), hint: 'Part FidexaPay déjà gagnée' },
    { title: 'Commissions en escrow', value: formatUSD(stats.escrowCommissions), hint: 'Commandes encore actives' },
    { title: 'Comptes', value: String(stats.totalUsers), hint: `${stats.kycVerified} KYC validés · ${stats.verifiedUsers} e-mails vérifiés` },
  ];

  const growthCards = [
    {
      title: 'Inscriptions, 30 jours',
      value: String(growth.signups30),
      hint: growth.delta == null ? 'Pas assez d’historique sur 60 jours' : `${growth.delta > 0 ? '+' : ''}${growth.delta} % vs les 30 jours d’avant`,
    },
    {
      title: 'Prestataires actifs',
      value: String(growth.activeProviders),
      hint: 'Ont créé un lien dans les 30 derniers jours',
    },
    {
      title: 'Abonnements en cours',
      value: String(growth.paying),
      hint: 'Plans payants dont la date n’est pas passée',
    },
    {
      title: 'Abonnements expirés',
      value: String(growth.churned),
      hint: growth.paying + growth.churned === 0 ? 'Aucun plan payant' : `${growth.churnRate} % des plans payants`,
    },
  ];

  const opsLinks = [
    { href: '/admin/kyc', label: 'KYC en attente', value: stats.kycPending },
    { href: '/admin/disputes', label: 'Litiges ouverts', value: stats.pendingDisputes },
    { href: '/admin/support', label: 'Support ouvert', value: ops.supportOpen },
    { href: '/admin/withdrawals', label: 'Retraits en attente', value: ops.withdrawalsPending },
    { href: '/admin/whatsapp', label: 'Envois en échec', value: ops.failedNotifs },
    { href: '/admin/users', label: 'Appareils avec l’app', value: ops.devices },
  ];

  const maxStatus = Math.max(...statusRows.map((row) => row.value), 1);
  const maxFunnel = Math.max(...growth.funnel.map((row) => row.value), 1);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#5c7188]">Administration</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#0b2f63]">Tableau de bord</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5c7188]">
          Argent, usage réel et files à traiter. Les montants viennent des liens payés. L’activité compte les prestataires qui créent un lien.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {profiles.length >= 1000 && (
        <p className="text-xs text-[#8a9bb0]">
          La base renvoie 1 000 comptes au maximum sur cet écran. Au-delà, les totaux sont incomplets.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {moneyCards.map((card, index) => (
          <motion.div key={card.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.04 }}>
            <Card className="border-[#e4edf6] shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-[#5c7188]">{card.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tabular-nums text-[#0b2f63]">{card.value}</p>
                <p className="mt-1 text-xs text-[#8a9bb0]">{card.hint}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {growthCards.map((card) => (
          <Card key={card.title} className="border-[#e4edf6] bg-[#f7fafc] shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-[#5c7188]">{card.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums text-[#0b3b78]">{card.value}</p>
              <p className="mt-1 text-xs text-[#8a9bb0]">{card.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {opsLinks.map((item) => (
          <Link
            key={item.href + item.label}
            to={item.href}
            className="flex items-center justify-between rounded-xl border border-[#e4edf6] bg-white px-4 py-3 transition hover:border-[#0b3b78]"
          >
            <span className="text-sm font-medium text-[#0b2f63]">{item.label}</span>
            <span className="text-lg font-semibold tabular-nums text-[#0b3b78]">{item.value}</span>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-600" />
              Abonnements prestataires
            </CardTitle>
            <CardDescription>
              Plans payants actifs — type, montant et date d’expiration
            </CardDescription>
          </div>
          <Badge variant="secondary">{subscribers.length}</Badge>
        </CardHeader>
        <CardContent>
          {subscribers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun abonnement payant pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="pb-2 font-medium">Prestataire</th>
                    <th className="pb-2 font-medium">Plan</th>
                    <th className="pb-2 font-medium">Cycle</th>
                    <th className="pb-2 font-medium">Montant</th>
                    <th className="pb-2 font-medium">Expire</th>
                    <th className="pb-2 font-medium">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {subscribers.map((s) => {
                    const plan = getPlan(s.plan);
                    const expired =
                      s.plan_expires_at && new Date(s.plan_expires_at).getTime() < Date.now();
                    return (
                      <tr key={s.id} className="border-b border-border/60 last:border-0">
                        <td className="py-3 pr-3">
                          <p className="font-medium text-foreground">
                            {s.full_name || '—'}
                          </p>
                          <p className="text-xs text-muted-foreground">{s.email}</p>
                        </td>
                        <td className="py-3 pr-3">{plan.name}</td>
                        <td className="py-3 pr-3">
                          {s.plan_billing_cycle === 'yearly' ? 'Annuel' : 'Mensuel'}
                        </td>
                        <td className="py-3 pr-3 tabular-nums">
                          {s.amount_usd != null ? `$${s.amount_usd}` : '—'}
                        </td>
                        <td className="py-3 pr-3">
                          {s.plan_expires_at
                            ? new Date(s.plan_expires_at).toLocaleDateString('fr-FR', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td className="py-3">
                          <Badge variant={expired ? 'destructive' : 'secondary'}>
                            {expired ? 'expiré' : s.subscription_status || 'actif'}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenus — 30 derniers jours</CardTitle>
            <CardDescription>Volume payé converti en USD</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={revenueChartConfig} className="h-[280px] w-full">
              <AreaChart data={revenueByDay} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} width={56} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="var(--color-revenue)"
                  fill="var(--color-revenue)"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Transactions par mois</CardTitle>
            <CardDescription>Volume d&apos;activité sur 6 mois</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ transactions: { label: 'Transactions', color: 'hsl(var(--primary))' } }} className="h-[280px] w-full">
              <BarChart data={monthlyVolume} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="transactions" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="border-[#e4edf6] shadow-none">
          <CardHeader>
            <CardTitle>Inscriptions par semaine</CardTitle>
            <CardDescription>Nouveaux comptes sur 8 semaines</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={signupChartConfig} className="h-[260px] w-full">
              <BarChart data={growth.weeks} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="signups" fill="var(--color-signups)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="border-[#e4edf6] shadow-none">
          <CardHeader>
            <CardTitle>Où en sont les commandes</CardTitle>
            <CardDescription>Chaque ligne a son nombre. Une commande peut apparaître dans plusieurs lignes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {statusRows.map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-[#0b2f63]">{row.label}</span>
                  <span className="font-semibold tabular-nums text-[#0b3b78]">{row.value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#eef3f9]">
                  <div
                    className="h-full rounded-full bg-[#0b3b78]"
                    style={{ width: `${Math.max(4, Math.round((row.value / maxStatus) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-[#e4edf6] shadow-none">
          <CardHeader>
            <CardTitle>Parcours des prestataires</CardTitle>
            <CardDescription>Du compte jusqu’au premier encaissement</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {growth.funnel.map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-[#0b2f63]">{row.label}</span>
                  <span className="font-semibold tabular-nums text-[#0b3b78]">{row.value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#eef3f9]">
                  <div
                    className="h-full rounded-full bg-[#2bb673]"
                    style={{ width: `${Math.max(row.value ? 4 : 0, Math.round((row.value / maxFunnel) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="pt-2">
              <p className="mb-2 text-sm font-semibold text-[#0b2f63]">Pays des comptes</p>
              <ul className="space-y-2">
                {growth.countryRows.map((row) => (
                  <li key={row.name} className="flex items-center justify-between text-sm">
                    <span className="text-[#0b2f63]">{row.name}</span>
                    <span className="tabular-nums text-[#5c7188]">
                      {row.count}
                      <span className="ml-2 inline-block h-1.5 rounded-full bg-[#0b3b78]" style={{ width: `${Math.max(8, Math.round((row.count / growth.maxCountry) * 72))}px` }} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#0b3b78]" /> Escrow &amp; couverture
            </CardTitle>
            <CardDescription>Fonds actifs et pays ouverts à la plateforme</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#eef5ff] p-3">
                <p className="text-[11px] font-medium text-[#5c7188]">En escrow</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[#0b2f63]">
                  {formatUSD(escrowOverview.activeUSD)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#8a9bb0]">
                  {escrowOverview.activeCount} commande{escrowOverview.activeCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="rounded-xl bg-[#fff6e8] p-3">
                <p className="text-[11px] font-medium text-[#5c7188]">En litige</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[#0b2f63]">
                  {formatUSD(escrowOverview.disputedUSD)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#8a9bb0]">
                  {escrowOverview.disputedCount} dossier{escrowOverview.disputedCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="rounded-xl bg-[#edf9f2] p-3">
                <p className="text-[11px] font-medium text-[#5c7188]">Libérées</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[#0b2f63]">
                  {escrowOverview.releasedCount}
                </p>
              </div>
              <div className="rounded-xl bg-[#fef2f2] p-3">
                <p className="text-[11px] font-medium text-[#5c7188]">Remboursées</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[#0b2f63]">
                  {escrowOverview.refundedCount}
                </p>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#0b3b78]" />
                <p className="text-sm font-semibold text-[#0b2f63]">
                  Pays actifs ({COVERAGE_COUNTRIES.length})
                </p>
              </div>
              <ul className="max-h-[160px] space-y-2 overflow-y-auto pr-1">
                {COVERAGE_COUNTRIES.map((country) => (
                  <li
                    key={country.code}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[#e4edf6] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0b2f63]">
                        <span className="mr-1.5" aria-hidden>
                          {countryFlagEmoji(country.code)}
                        </span>
                        {country.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#8a9bb0]">
                        {country.providers.map((p) => p.label).join(' · ')}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {country.phonePrefix}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-[#e4edf6] shadow-none">
        <CardHeader>
          <CardTitle>Incidents d’envoi</CardTitle>
          <CardDescription>
            Échecs récents des notifications. Ce n’est pas un outil de crash applicatif : FidexaPay n’enregistre pas encore les erreurs écran des téléphones.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {incidents.length === 0 ? (
            <p className="text-sm text-[#5c7188]">Aucun échec d’envoi récent.</p>
          ) : (
            <ul className="space-y-2">
              {incidents.map((item) => (
                <li key={item.id} className="rounded-lg border border-[#e4edf6] px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-[#0b2f63]">{item.label}</p>
                    <p className="shrink-0 text-[11px] text-[#8a9bb0]">
                      {new Date(item.at).toLocaleString('fr-FR')}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-[#5c7188]">{item.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Activité récente</CardTitle>
          <CardDescription>Montant original + équivalent USD</CardDescription>
        </CardHeader>
        <CardContent>
          {recentActivities.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune activité récente</p>
          ) : (
            <div className="space-y-2">
              {recentActivities.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-center justify-between rounded-lg p-3 transition-colors hover:bg-accent"
                >
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">💳</Badge>
                    <p className="text-sm font-medium">{activity.description}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(activity.created_at).toLocaleString('fr-FR')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
