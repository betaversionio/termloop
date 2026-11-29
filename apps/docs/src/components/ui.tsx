import { Children, isValidElement, useState, type ReactNode } from "react";
import { Check, Copy, Info, Lightbulb, TriangleAlert } from "lucide-react";
import { cn, slugify } from "@/lib/utils";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

/** Section heading with an anchor id; picked up by the "On this page" outline. */
export function H2({ children, id }: { children: ReactNode; id?: string }) {
  const anchor = id ?? slugify(textOf(children));
  return (
    <h2 id={anchor} className="group">
      <a href={`#${anchor}`} className="no-prose">
        {children}
        <span className="ml-2 text-primary opacity-0 transition-opacity group-hover:opacity-100">#</span>
      </a>
    </h2>
  );
}

/** Terminal-style code block with a copy button. */
export function Code({ children, title, lang = "bash" }: { children: string; title?: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  const code = children.replace(/^\n/, "").replace(/\n\s*$/, "");
  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="group overflow-hidden rounded-xl border border-border bg-code">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
        <div className="flex items-center gap-2">
          <span className="h-3 w-1 -skew-x-12 rounded-[1px] bg-primary" />
          <span className="font-mono text-[11px] text-muted-foreground">{title ?? lang}</span>
        </div>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Copy code"
        >
          {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[13px] leading-6 text-foreground/90">
        <code>
          {lang === "bash"
            ? code.split("\n").map((line, i) => {
                const [cmd, ...rest] = line.split(/(?=\s+#\s)/);
                const isComment = line.trim().startsWith("#");
                return (
                  <div key={i}>
                    {isComment ? (
                      <span className="text-muted-foreground">{line}</span>
                    ) : (
                      <>
                        {line.trim() && <span className="mr-2 select-none text-primary">$</span>}
                        {cmd}
                        {rest.length > 0 && <span className="text-muted-foreground">{rest.join("")}</span>}
                      </>
                    )}
                  </div>
                );
              })
            : code}
        </code>
      </pre>
    </div>
  );
}

const CALLOUTS = {
  note: { icon: Info, label: "Note", tone: "border-sky-500/30 bg-sky-500/5 [&_.c-icon]:text-sky-500" },
  tip: { icon: Lightbulb, label: "Tip", tone: "border-primary/40 bg-primary/5 [&_.c-icon]:text-primary" },
  warning: { icon: TriangleAlert, label: "Heads up", tone: "border-red-500/30 bg-red-500/5 [&_.c-icon]:text-red-500" },
} as const;

export function Callout({ type = "note", title, children }: { type?: keyof typeof CALLOUTS; title?: string; children: ReactNode }) {
  const c = CALLOUTS[type];
  const Icon = c.icon;
  return (
    <div className={cn("flex gap-3 rounded-xl border-l-2 border px-4 py-3 text-sm leading-6", c.tone)}>
      <Icon size={17} className="c-icon mt-1 shrink-0" />
      <div className="min-w-0 [&>*+*]:mt-2">
        <div className="font-semibold text-foreground">{title ?? c.label}</div>
        <div className="text-foreground/80">{children}</div>
      </div>
    </div>
  );
}

/** Numbered steps with a slanted amber counter. */
export function Steps({ children }: { children: ReactNode }) {
  const items = Children.toArray(children);
  return (
    <ol className="!list-none !pl-0 space-y-5">
      {items.map((child, i) => (
        <li key={i} className="relative flex gap-4">
          <span className="flex h-7 w-7 shrink-0 -skew-x-6 items-center justify-center rounded-md bg-primary/10 font-mono text-xs font-bold text-primary ring-1 ring-primary/30">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1 pt-0.5 [&>*+*]:mt-2">{child}</div>
        </li>
      ))}
    </ol>
  );
}

export function Step({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <div className="font-semibold text-foreground">{title}</div>
      {children}
    </>
  );
}

export function Screenshot({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  return (
    <figure className="!mt-6">
      <div className="overflow-hidden rounded-xl border border-border shadow-[0_20px_50px_-24px_hsl(var(--primary)/0.35)]">
        <img src={src} alt={alt} loading="lazy" className="block w-full" />
      </div>
      {caption && <figcaption className="mt-2 text-center text-xs text-muted-foreground">{caption}</figcaption>}
    </figure>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-foreground shadow-[0_1px_0_hsl(var(--border))]">
      {children}
    </kbd>
  );
}

/** Small key/value or option table. */
export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
