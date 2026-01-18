interface Stats {
  total: number;
  valid: number;
  invalid: number;
  empty: number;
  duplicates: number;
  missingCode: number;
  warnings: number;
}

interface StatsCardsProps {
  stats: Stats;
  uniqueCount: number;
}

export function StatsCards({ stats, uniqueCount }: StatsCardsProps) {
  const statCards = [
    {
      label: "Valid Phones",
      value: uniqueCount,
      icon: "✅",
      color: "bg-green-50 border-green-200 text-green-700",
    },
    {
      label: "Duplicates",
      value: stats.duplicates,
      icon: "🔁",
      color: "bg-yellow-50 border-yellow-200 text-yellow-700",
    },
    {
      label: "Invalid",
      value: stats.invalid,
      icon: "❌",
      color: "bg-red-50 border-red-200 text-red-700",
    },
    {
      label: "Empty",
      value: stats.empty,
      icon: "🔲",
      color: "bg-gray-50 border-gray-200 text-gray-700",
    },
  ];

  if (stats.warnings > 0) {
    statCards.push({
      label: "+521 Format",
      value: stats.warnings,
      icon: "⚠️",
      color: "bg-amber-50 border-amber-200 text-amber-700",
    });
  }

  if (stats.missingCode > 0) {
    statCards.push({
      label: "Missing Code",
      value: stats.missingCode,
      icon: "🔢",
      color: "bg-orange-50 border-orange-200 text-orange-700",
    });
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-6">
      {statCards.map((stat) => (
        <div
          key={stat.label}
          className={`p-4 rounded-xl border ${stat.color} text-center`}
        >
          <div className="text-2xl mb-1">{stat.icon}</div>
          <div className="text-2xl font-bold">
            {stat.value.toLocaleString()}
          </div>
          <div className="text-sm opacity-75">{stat.label}</div>
        </div>
      ))}
    </div>
  );
}
