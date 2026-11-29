interface PageHeaderProps {
  title: string;
  description: string;
  /** Small uppercase amber label above the title. */
  eyebrow?: string;
  /** A 3D icon from @betaversion/icons-react (about 36px), shown on a tinted tile beside the title. */
  icon?: React.ReactNode;
  /** Actions on the right (buttons, filters); they wrap below the title on small screens. */
  children?: React.ReactNode;
}

export function PageHeader({ title, description, eyebrow, icon, children }: PageHeaderProps) {
  return (
    <div className="relative flex flex-col gap-4 pb-5 animate-rise sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-4">
        {icon && (
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-inset ring-primary/20">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold tracking-[0.35em] text-primary uppercase">
              <span className="h-px w-6 bg-primary" />
              {eyebrow}
            </div>
          )}
          <h1 className="truncate text-3xl leading-none font-black tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
      {/* Hairline that fades from amber into the page. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-primary/60 via-border to-transparent" />
    </div>
  );
}
