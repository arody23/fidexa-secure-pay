import { useEffect, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  checkAppUpdate,
  dismissUpdate,
  wasUpdateDismissed,
  type AppRelease,
} from '@/lib/appUpdate';
import { isNativeApp, openExternalUrl } from '@/lib/native';

/**
 * Popup mise à jour Android/iOS : compare versionCode local
 * avec public.app_releases sur Supabase.
 */
export default function AppUpdatePrompt() {
  const [open, setOpen] = useState(false);
  const [force, setForce] = useState(false);
  const [release, setRelease] = useState<AppRelease | null>(null);
  const [currentLabel, setCurrentLabel] = useState('');
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!isNativeApp()) return;
    let cancelled = false;

    void (async () => {
      try {
        const status = await checkAppUpdate();
        if (cancelled || !status?.updateAvailable || !status.latest) return;

        if (!status.forceUpdate) {
          const skipped = await wasUpdateDismissed(status.latest.version_code);
          if (skipped) return;
        }

        if (cancelled) return;
        setRelease(status.latest);
        setForce(status.forceUpdate);
        setCurrentLabel(`${status.current.version} (${status.current.build})`);
        setOpen(true);
      } catch {
        // Silent: never block the app if the check fails.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const onUpdate = async () => {
    if (!release?.apk_url) return;
    setOpening(true);
    try {
      await openExternalUrl(release.apk_url);
    } finally {
      setOpening(false);
      if (!force) setOpen(false);
    }
  };

  const onLater = async () => {
    if (force || !release) return;
    await dismissUpdate(release.version_code).catch(() => undefined);
    setOpen(false);
  };

  if (!release) return null;

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (force && !next) return;
        setOpen(next);
      }}
    >
      <AlertDialogContent className="max-w-sm border-[#0B3B78]/20">
        <AlertDialogHeader>
          <AlertDialogTitle>Mise à jour FidexaPay</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2 text-left">
            <span className="block">
              Une nouvelle version est disponible :{' '}
              <strong>
                {release.version_name} ({release.version_code})
              </strong>
              .
            </span>
            <span className="block text-xs opacity-80">
              Version installée : {currentLabel || '—'}
            </span>
            {release.notes ? <span className="block">{release.notes}</span> : null}
            {force ? (
              <span className="block font-medium text-amber-700 dark:text-amber-400">
                Cette mise à jour est obligatoire pour continuer.
              </span>
            ) : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {!force ? (
            <AlertDialogCancel onClick={() => void onLater()}>Plus tard</AlertDialogCancel>
          ) : null}
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              void onUpdate();
            }}
            className="bg-[#0B3B78] hover:bg-[#0B3B78]/90"
            disabled={opening}
          >
            {opening ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Mettre à jour
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
