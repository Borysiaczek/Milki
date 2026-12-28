export const BASE_POPULATIONS = [
  {
    id: 0,
    name: 'Szczep Szmaragdu',
    short: 'SZMARAGD',
    color: '#4ade80',
    pattern: 'ring'
  },
  {
    id: 1,
    name: 'Klan Bursztynu',
    short: 'BURSZTYN',
    color: '#fbbf24',
    pattern: 'diamond'
  },
  {
    id: 2,
    name: 'Rój Koralowy',
    short: 'KORAL',
    color: '#fb7185',
    pattern: 'chevron'
  },
  {
    id: 3,
    name: 'Kolonia Zorzy',
    short: 'ZORZA',
    color: '#c084fc',
    pattern: 'dots'
  },
  {
    id: 4,
    name: 'Gromada Szronu',
    short: 'SZRON',
    color: '#38bdf8',
    pattern: 'star'
  },
  {
    id: 5,
    name: 'Szczep Prądów',
    short: 'PRĄDY',
    color: '#f97316',
    pattern: 'stripes'
  }
];

const EXTRA_PALETTE = [
  { color: '#a3e635', pattern: 'diamond' },
  { color: '#2dd4bf', pattern: 'star' },
  { color: '#f472b6', pattern: 'chevron' },
  { color: '#e2e8f0', pattern: 'dots' }
];

let activePopulations = BASE_POPULATIONS.map((p) => ({ ...p }));

export function resetPopulations() {
  activePopulations = BASE_POPULATIONS.map((p) => ({ ...p }));
}

export function getPopulationInfo(popId) {
  if (!activePopulations.length) resetPopulations();
  const idx = Number.isFinite(popId) ? Math.abs(Math.trunc(popId)) % activePopulations.length : 0;
  return activePopulations[idx] || activePopulations[0];
}

export function getAllPopulations() {
  return activePopulations;
}

export function createNewPopulation(founderName) {
  if (activePopulations.length >= 10) return null;
  const extraIdx = activePopulations.length - BASE_POPULATIONS.length;
  const spec = EXTRA_PALETTE[extraIdx % EXTRA_PALETTE.length];
  const rawFirst = typeof founderName === 'string' && founderName.trim().length > 0
    ? founderName.trim().split(/\s+/)[0]
    : `Mutant${activePopulations.length}`;
  const cleanFirst = rawFirst.replace(/[^a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ0-9-]/g, '') || `Szczep${activePopulations.length}`;
  const pop = {
    id: activePopulations.length,
    name: `Szczep ${cleanFirst}`,
    short: cleanFirst.toUpperCase().slice(0, 9),
    color: spec.color,
    pattern: spec.pattern
  };
  activePopulations.push(pop);
  return pop;
}

const RGB_CACHE = new Map();

export function hexToRgb(hex) {
  let cached = RGB_CACHE.get(hex);
  if (cached) return cached;
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  cached = {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
  RGB_CACHE.set(hex, cached);
  return cached;
}

export function drawPopulationEmblem(ctx, pattern, color, s) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const strokeW = Math.max(1.3, s * 0.21);

  if (pattern === 'ring') {
    ctx.strokeStyle = 'rgba(7, 9, 14, 0.72)';
    ctx.lineWidth = strokeW + 1.2;
    ctx.beginPath();
    ctx.arc(-s * 0.06, 0, s * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.arc(-s * 0.06, 0, s * 0.44, 0, Math.PI * 2);
    ctx.stroke();
  } else if (pattern === 'diamond') {
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(7, 9, 14, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(s * 0.34, 0);
    ctx.lineTo(-s * 0.08, -s * 0.38);
    ctx.lineTo(-s * 0.50, 0);
    ctx.lineTo(-s * 0.08, s * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pattern === 'chevron') {
    ctx.strokeStyle = 'rgba(7, 9, 14, 0.7)';
    ctx.lineWidth = strokeW + 1.1;
    ctx.beginPath();
    ctx.moveTo(-s * 0.05, -s * 0.38);
    ctx.lineTo(s * 0.28, 0);
    ctx.lineTo(-s * 0.05, s * 0.38);
    ctx.moveTo(-s * 0.42, -s * 0.34);
    ctx.lineTo(-s * 0.1, 0);
    ctx.lineTo(-s * 0.42, s * 0.34);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(-s * 0.05, -s * 0.38);
    ctx.lineTo(s * 0.28, 0);
    ctx.lineTo(-s * 0.05, s * 0.38);
    ctx.moveTo(-s * 0.42, -s * 0.34);
    ctx.lineTo(-s * 0.1, 0);
    ctx.lineTo(-s * 0.42, s * 0.34);
    ctx.stroke();
  } else if (pattern === 'dots') {
    const dr = Math.max(1.1, s * 0.15);
    const xs = [-s * 0.46, -s * 0.12, s * 0.22];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(7, 9, 14, 0.75)';
      ctx.beginPath();
      ctx.arc(xs[i], 0, dr + 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(xs[i], 0, dr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'star') {
    const cx = -s * 0.08;
    const arm = s * 0.44;
    ctx.strokeStyle = 'rgba(7, 9, 14, 0.72)';
    ctx.lineWidth = strokeW + 1.0;
    ctx.beginPath();
    ctx.moveTo(cx - arm, 0);
    ctx.lineTo(cx + arm, 0);
    ctx.moveTo(cx, -arm);
    ctx.lineTo(cx, arm);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(cx - arm, 0);
    ctx.lineTo(cx + arm, 0);
    ctx.moveTo(cx, -arm);
    ctx.lineTo(cx, arm);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, 0, Math.max(1.0, s * 0.12), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(7, 9, 14, 0.7)';
    ctx.lineWidth = strokeW + 1.0;
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.42);
    ctx.lineTo(-s * 0.2, s * 0.42);
    ctx.moveTo(s * 0.02, -s * 0.44);
    ctx.lineTo(s * 0.14, s * 0.44);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.42);
    ctx.lineTo(-s * 0.2, s * 0.42);
    ctx.moveTo(s * 0.02, -s * 0.44);
    ctx.lineTo(s * 0.14, s * 0.44);
    ctx.stroke();
  }
  ctx.restore();
}
