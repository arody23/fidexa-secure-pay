import { cn } from '@/lib/utils';

/** Badge vérifié style Meta / Instagram (pastille bleue + coche) */
export function VerifiedBadge({
  className,
  size = 'md',
}: {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-[1.375rem] w-[1.375rem]' : 'h-5 w-5';

  return (
    <svg
      viewBox="0 0 40 40"
      className={cn(dim, 'shrink-0', className)}
      aria-label="Profil vérifié"
      role="img"
    >
      <path
        fill="#0095F6"
        fillRule="evenodd"
        d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905l5.975.04L14.638 40l5.36-3.094L25.36 40l3.232-5.559h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.246-3.03v-6.46h-6.419L25.36 0l-5.362 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z"
      />
    </svg>
  );
}
