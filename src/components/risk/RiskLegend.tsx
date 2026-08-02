export function RiskLegend() {
  const levels = [
    { label: "Critical", color: "#dc2626", class: "risk-critical" },
    { label: "High", color: "#ea580c", class: "risk-high" },
    { label: "Medium", color: "#ca8a04", class: "risk-medium" },
    { label: "Low", color: "#16a34a", class: "risk-low" },
  ]

  return (
    <div className="rounded-lg border bg-card p-4 shadow-sm">
      <p className="mb-3 text-sm font-medium">Risk Level Legend</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {levels.map((level) => (
          <div key={level.label} className="flex items-center gap-2">
            <div
              className={`size-4 rounded-full ${level.class}`}
              style={{ backgroundColor: level.color }}
            />
            <span className="text-sm">{level.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
