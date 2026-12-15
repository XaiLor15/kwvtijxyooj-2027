// Part of the /elders page (split out of src/routes/elders.tsx).

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <div className="text-xs font-bold text-primary uppercase tracking-widest mb-3">{title}</div>
      {children}
    </div>
  );
}
