import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, ChevronRight, LifeBuoy, Shield, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/config';
import { loadUserProfile } from '@/lib/userService';

export default function Settings() {
  const navigate = useNavigate();
  const [kycStatus, setKycStatus] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [waMarketing, setWaMarketing] = useState(true);
  const [savingNotif, setSavingNotif] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    void loadUserProfile().then((data) => {
      if (!data) return;
      setKycStatus(data.kyc_status || null);
      setWaMarketing(
        (data as { whatsapp_marketing_opt_in?: boolean }).whatsapp_marketing_opt_in !== false
      );
    });
  }, []);

  return (
    <div className="mx-auto w-full max-w-xl space-y-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#8a9bb0]">Compte</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#0b2f63]">Paramètres</h1>
      </div>

      {message ? <p className="text-sm text-[#178c52]">{message}</p> : null}

      <div className="overflow-hidden rounded-2xl border border-[#e2eaf3] bg-white shadow-[0_1px_2px_rgba(11,59,120,0.04)]">
        {kycStatus !== 'verified' && (
          <button
            type="button"
            onClick={() => navigate('/dashboard/kyc')}
            className="flex w-full items-center justify-between gap-3 border-b border-[#eef3f9] px-4 py-3.5 text-left hover:bg-[#f7fafd]"
          >
            <div className="flex items-center gap-3">
              <Shield className="h-4 w-4 text-[#0b3b78]" />
              <div>
                <p className="text-sm font-semibold text-[#0b2f63]">Vérification d’identité</p>
                <p className="mt-0.5 text-[11px] text-[#8a9bb0]">
                  {kycStatus === 'pending'
                    ? 'En cours d’examen'
                    : kycStatus === 'rejected'
                      ? 'Nouvelle soumission'
                      : 'Requis pour les retraits'}
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#8a9bb0]" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setNotifOpen(true)}
          className="flex w-full items-center justify-between gap-3 border-b border-[#eef3f9] px-4 py-3.5 text-left hover:bg-[#f7fafd]"
        >
          <div className="flex items-center gap-3">
            <Bell className="h-4 w-4 text-[#0b3b78]" />
            <div>
              <p className="text-sm font-semibold text-[#0b2f63]">Notifications</p>
              <p className="mt-0.5 text-[11px] text-[#8a9bb0]">WhatsApp, offres, alertes</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#8a9bb0]" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/dashboard/security')}
          className="flex w-full items-center justify-between gap-3 border-b border-[#eef3f9] px-4 py-3.5 text-left hover:bg-[#f7fafd]"
        >
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-4 w-4 text-[#0b3b78]" />
            <div>
              <p className="text-sm font-semibold text-[#0b2f63]">Sécurité et confidentialité</p>
              <p className="mt-0.5 text-[11px] text-[#8a9bb0]">Biométrie, PIN, données sensibles</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#8a9bb0]" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/dashboard/support')}
          className="flex w-full items-center justify-between gap-3 border-b border-[#eef3f9] px-4 py-3.5 text-left hover:bg-[#f7fafd]"
        >
          <div className="flex items-center gap-3">
            <LifeBuoy className="h-4 w-4 text-[#0b3b78]" />
            <p className="text-sm font-semibold text-[#0b2f63]">Aide et support</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#8a9bb0]" />
        </button>

        <button
          type="button"
          onClick={() => {
            setDeleteConfirm('');
            setDeleteOpen(true);
          }}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-rose-50"
        >
          <div className="flex items-center gap-3">
            <Trash2 className="h-4 w-4 text-rose-600" />
            <p className="text-sm font-semibold text-rose-700">Supprimer mon compte</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
        </button>
      </div>

      <Dialog open={notifOpen} onOpenChange={setNotifOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Notifications</DialogTitle>
            <DialogDescription>
              Gérez les messages WhatsApp FidexaPay. Activé automatiquement à l’inscription.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[#e2eaf3] px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#0b2f63]">Newsletter WhatsApp</p>
              <p className="mt-0.5 text-xs text-[#8a9bb0]">Offres, nouveautés, images et liens</p>
            </div>
            <Switch
              checked={waMarketing}
              disabled={savingNotif}
              onCheckedChange={async (checked) => {
                setWaMarketing(checked);
                setSavingNotif(true);
                try {
                  const {
                    data: { user },
                  } = await supabase.auth.getUser();
                  if (!user) return;
                  await supabase.from('users').update({ whatsapp_marketing_opt_in: checked }).eq('id', user.id);
                  setMessage(checked ? 'Newsletter activée.' : 'Newsletter désactivée.');
                } catch {
                  setWaMarketing(!checked);
                  setMessage('Impossible de mettre à jour.');
                } finally {
                  setSavingNotif(false);
                }
              }}
            />
          </div>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              setNotifOpen(false);
              navigate('/dashboard/notifications');
            }}
          >
            Voir mes notifications
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Supprimer mon compte</DialogTitle>
            <DialogDescription>
              Action définitive. Tapez <strong>SUPPRIMER</strong> pour confirmer.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="SUPPRIMER"
            className="h-11"
          />
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={deleting || deleteConfirm.trim().toUpperCase() !== 'SUPPRIMER'}
              onClick={async () => {
                try {
                  setDeleting(true);
                  const {
                    data: { session },
                  } = await supabase.auth.getSession();
                  if (!session?.access_token) throw new Error('Session expirée');
                  const res = await fetch(`${SUPABASE_URL}/functions/v1/delete-account`, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${session.access_token}`,
                      apikey: SUPABASE_ANON_KEY ?? '',
                    },
                    body: JSON.stringify({ confirm: 'SUPPRIMER' }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.error || 'Suppression impossible');
                  await supabase.auth.signOut();
                  navigate('/auth/signin');
                } catch (err) {
                  setMessage(err instanceof Error ? err.message : 'Suppression impossible');
                  setDeleteOpen(false);
                } finally {
                  setDeleting(false);
                }
              }}
            >
              {deleting ? 'Suppression…' : 'Supprimer définitivement'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
