/** Section headings use crisp geometric sans matching Synapse AI editorial hierarchy. */
export function SectionTitle({ children, id, className = "" }: { children: string; id?: string; className?: string }) {
  return (
    <h2
      id={id}
      className={`font-sans text-[clamp(2rem,4vw,3.1rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-foreground ${className}`}
    >
      {children}
    </h2>
  );
}
