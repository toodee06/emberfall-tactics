// Deterministic seeded random number generator (mulberry32).
// The whole campaign is reproducible from ?seed= : hit rolls, damage
// variance, enemy tie-breaks and boon offers all draw from this stream.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    chance(percent) { return next() * 100 < percent; },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    shuffle(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

export function seedFromUrl(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number(params.get('seed'));
  return Number.isFinite(raw) && raw !== 0 ? Math.floor(Math.abs(raw)) : 20261213;
}
