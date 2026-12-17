export function SkeletonCards({
  count = 4,
  label = 'A carregar resultados...',
}: {
  count?: number
  label?: string
}) {
  return (
    <div className="grid-auto" role="status" aria-busy="true" aria-label={label}>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="panel stack-sm">
          <span className="skeleton-line skeleton-line-short" />
          <span className="skeleton-line skeleton-line-lg" />
          <span className="skeleton-line" />
          <span className="skeleton-line skeleton-line-short" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonSection({ lines = 4 }: { lines?: number }) {
  return (
    <div className="panel stack-sm" role="status" aria-busy="true" aria-label="A carregar secção...">
      {Array.from({ length: lines }).map((_, index) => (
        <span
          key={index}
          className={`skeleton-line ${index === 0 ? 'skeleton-line-lg' : index % 2 === 1 ? 'skeleton-line-short' : ''}`}
        />
      ))}
    </div>
  )
}
