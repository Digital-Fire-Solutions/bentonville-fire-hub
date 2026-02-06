// Utility for converting station color names to CSS gradient styles

export const getStationGradient = (colorName) => {
  const colorMap = {
    blue: { from: '#3b82f6', to: '#2563eb' },
    red: { from: '#ef4444', to: '#dc2626' },
    green: { from: '#22c55e', to: '#16a34a' },
    purple: { from: '#a855f7', to: '#9333ea' },
    orange: { from: '#f97316', to: '#ea580c' },
    pink: { from: '#ec4899', to: '#db2777' },
    cyan: { from: '#06b6d4', to: '#0891b2' },
    indigo: { from: '#6366f1', to: '#4f46e5' },
    emerald: { from: '#10b981', to: '#059669' },
    amber: { from: '#f59e0b', to: '#d97706' },
    teal: { from: '#14b8a6', to: '#0d9488' },
    rose: { from: '#f43f5e', to: '#e11d48' },
    yellow: { from: '#eab308', to: '#ca8a04' },
    lime: { from: '#84cc16', to: '#65a30d' },
    sky: { from: '#0ea5e9', to: '#0284c7' },
    violet: { from: '#8b5cf6', to: '#7c3aed' },
    fuchsia: { from: '#d946ef', to: '#c026d3' },
    slate: { from: '#64748b', to: '#475569' }
  };

  const colors = colorMap[colorName] || colorMap.blue;
  return `linear-gradient(to bottom right, ${colors.from}, ${colors.to})`;
};

export const getStationColors = (colorName) => {
  const colorMap = {
    blue: { from: '#3b82f6', to: '#2563eb' },
    red: { from: '#ef4444', to: '#dc2626' },
    green: { from: '#22c55e', to: '#16a34a' },
    purple: { from: '#a855f7', to: '#9333ea' },
    orange: { from: '#f97316', to: '#ea580c' },
    pink: { from: '#ec4899', to: '#db2777' },
    cyan: { from: '#06b6d4', to: '#0891b2' },
    indigo: { from: '#6366f1', to: '#4f46e5' },
    emerald: { from: '#10b981', to: '#059669' },
    amber: { from: '#f59e0b', to: '#d97706' },
    teal: { from: '#14b8a6', to: '#0d9488' },
    rose: { from: '#f43f5e', to: '#e11d48' },
    yellow: { from: '#eab308', to: '#ca8a04' },
    lime: { from: '#84cc16', to: '#65a30d' },
    sky: { from: '#0ea5e9', to: '#0284c7' },
    violet: { from: '#8b5cf6', to: '#7c3aed' },
    fuchsia: { from: '#d946ef', to: '#c026d3' },
    slate: { from: '#64748b', to: '#475569' }
  };

  return colorMap[colorName] || colorMap.blue;
};