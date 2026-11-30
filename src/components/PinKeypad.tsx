import { Delete } from 'lucide-react';
import { cn } from '@/lib/utils';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

interface PinKeypadProps {
  value: string;
  maxLength?: number;
  disabled?: boolean;
  onChange: (value: string) => void;
  className?: string;
  variant?: 'light' | 'dark';
}

export default function PinKeypad({
  value,
  maxLength = 6,
  disabled = false,
  onChange,
  className,
  variant = 'light',
}: PinKeypadProps) {
  function press(key: (typeof KEYS)[number]) {
    if (disabled || !key) return;
    if (key === 'del') {
      onChange(value.slice(0, -1));
      return;
    }
    if (value.length >= maxLength) return;
    onChange(`${value}${key}`);
  }

  const dark = variant === 'dark';

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center justify-center gap-2.5">
        {Array.from({ length: maxLength }).map((_, index) => (
          <span
            key={index}
            className={cn(
              'h-3 w-3 rounded-full border transition-colors',
              index < value.length
                ? dark
                  ? 'border-white bg-white'
                  : 'border-[#0b3b78] bg-[#0b3b78]'
                : dark
                  ? 'border-white/35 bg-transparent'
                  : 'border-[#c5d4e6] bg-transparent'
            )}
          />
        ))}
      </div>
      <div className="mx-auto grid w-full max-w-[17rem] grid-cols-3 gap-2">
        {KEYS.map((key, index) => {
          if (!key) return <span key={`empty-${index}`} />;
          return (
            <button
              key={key === 'del' ? 'del' : key}
              type="button"
              disabled={disabled}
              onClick={() => press(key)}
              className={cn(
                'flex h-14 items-center justify-center rounded-2xl text-xl font-semibold transition active:scale-[0.98] disabled:opacity-50',
                dark
                  ? 'bg-white/10 text-white active:bg-white/20'
                  : 'bg-[#f3f7fc] text-[#0b2f63] active:bg-[#e4edf7]'
              )}
            >
              {key === 'del' ? <Delete className="h-5 w-5" /> : key}
            </button>
          );
        })}
      </div>
    </div>
  );
}
