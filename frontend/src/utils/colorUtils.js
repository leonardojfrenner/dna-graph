/**
 * colorUtils.js
 * Utilitários compartilhados de mapeamento e rampas de cores determinísticas
 */

/**
 * Deterministically generates a vibrant, aesthetically pleasing HSL color from any string.
 */
export const stringToColor = (str) => {
  if (!str) return '#10b981';
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return `hsl(${h}, 78%, 62%)`;
};

export const KNOWN_REGION_PALETTE = {
  frontend: '#38bdf8', // Cyan
  backend: '#10b981',  // Emerald
  database: '#f59e0b', // Amber
  infra: '#94a3b8',    // Slate
  qa: '#ec4899',       // Pink
  tests: '#ec4899',
  cross_region: '#a855f7' // Violet
};

export const resolveColor = (key, customColor = null) => {
  if (customColor) return customColor;
  if (!key) return '#10b981';
  const lower = String(key).toLowerCase();
  return KNOWN_REGION_PALETTE[lower] || stringToColor(key);
};

/**
 * Canonical Single Cognitive Heat Ramp:
 * Transparent -> Deep Violet -> Radiant Magenta -> Hot Orange -> Solar Yellow/White
 * With dedicated spectrums when specific lenses are selected.
 */
export const getHeatRampColor = (score, lens = 'all') => {
  if (score === null || score === undefined || score < 30) return null;
  const t = Math.max(0, Math.min(1, (score - 30) / 70));

  if (lens === 'governance') {
    if (t < 0.35) return '#1e3a8a';
    if (t < 0.70) return '#0284c7';
    if (t < 0.90) return '#38bdf8';
    return '#e0f2fe';
  }
  if (lens === 'opacity') {
    if (t < 0.35) return '#581c87';
    if (t < 0.70) return '#9333ea';
    if (t < 0.90) return '#c084fc';
    return '#fdf4ff';
  }
  if (lens === 'git') {
    if (t < 0.30) return '#059669'; // Emerald Warming Activity (30-51)
    if (t < 0.58) return '#d97706'; // Active Churn Amber (51-70)
    if (t < 0.85) return '#e11d48'; // High Fix/Churn Ruby (70-89)
    return '#fde047'; // Incandescent Git Hotspot Core (89-100)
  }

  // Canonical Thermal Ramp (all / resilience)
  if (t < 0.28) return '#6d28d9'; // Deep Violet (30-50)
  if (t < 0.55) return '#db2777'; // Radiant Magenta (50-68)
  if (t < 0.80) return '#ea580c'; // Hot Radiant Orange (68-86)
  if (t < 0.94) return '#f59e0b'; // Electric Amber-Yellow (86-95)
  return '#fef08a'; // White-Hot Solar Core (95-100)
};

