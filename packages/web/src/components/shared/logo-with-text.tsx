import { DeveloperTerminal } from '@betaversion/icons-react';
import { cn } from '@/lib/utils';

interface LogoWithTextProps {
  logoClassName?: string;
  textClassName?: string;
  className?: string;
}

export function LogoWithText({
  logoClassName,
  textClassName,
  className,
}: LogoWithTextProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {/* The app icon (packages/brand/icons/app-icon.svg), coloured by --icon-primary/secondary. */}
      <DeveloperTerminal size={32} className={cn('shrink-0', logoClassName)} />
      <span
        className={cn('text-lg font-extrabold tracking-tight', textClassName)}
      >
        TermLoop
      </span>
    </div>
  );
}
