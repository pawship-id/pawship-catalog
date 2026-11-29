import { ReactNode } from "react";

/**
 * Info pages start with a title row, not a full-screen dark photo (UI-004).
 * The page's one <h1> lives here (UI-009).
 */
export default function PageTitle({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-2 pt-4 lg:px-8 lg:pt-8">
      {eyebrow && <p className="text-xs font-bold uppercase tracking-[.08em] text-coral-dark">{eyebrow}</p>}
      <h1 className="mt-1 font-display text-2xl font-extrabold text-ink lg:text-[32px]">{title}</h1>
      {children && <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
