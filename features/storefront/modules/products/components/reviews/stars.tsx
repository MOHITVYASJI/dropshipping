export default function Stars({ value, size = "text-base" }: { value: number; size?: string }) {
  const full = Math.round(value)
  return (
    <span className={`${size} tracking-tight text-amber-500`} role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {"★".repeat(full)}
      <span className="text-muted-foreground/40">{"★".repeat(5 - full)}</span>
    </span>
  )
}
