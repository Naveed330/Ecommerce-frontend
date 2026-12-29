const { HERO_LIMITS } = require('../models/LandingSection');

// Hero banners created before placements existed have placement = null. Their role came from position:
// the first visible banner was the main card and the next two visible banners were the side cards.
// resolveHeroPlacements reproduces that, assigning visible banners first so hidden ones never steal a slot.
function resolveHeroPlacements(items = []) {
  const placements = items.map((item) => item?.placement || null);
  const counts = { MAIN: 0, SIDE: 0 };
  placements.forEach((placement) => { if (placement) counts[placement] += 1; });

  const order = [
    ...items.map((item, index) => ({ item, index })).filter(({ item }) => item?.isActive !== false),
    ...items.map((item, index) => ({ item, index })).filter(({ item }) => item?.isActive === false),
  ];

  for (const { index } of order) {
    if (placements[index]) continue;
    let placement = 'MAIN';
    if (counts.MAIN > 0 && counts.SIDE < HERO_LIMITS.SIDE) placement = 'SIDE';
    placements[index] = placement;
    counts[placement] += 1;
  }
  return placements;
}

// Writes resolved placements onto legacy items so later edits can't shuffle their roles.
function materializeHeroPlacements(section) {
  if (section.type !== 'HERO_GRID') return;
  const placements = resolveHeroPlacements(section.items);
  section.items.forEach((item, index) => {
    if (!item.placement) item.placement = placements[index];
  });
}

// Default role for a new banner: fill the main slot first, then the side tiles, then extra slides.
function defaultPlacementFor(items) {
  const placements = resolveHeroPlacements(items);
  const main = placements.filter((placement) => placement === 'MAIN').length;
  const side = placements.filter((placement) => placement === 'SIDE').length;
  if (main === 0) return 'MAIN';
  if (side < HERO_LIMITS.SIDE) return 'SIDE';
  return 'MAIN';
}

function assertHeroLimits(items, ValidationError) {
  const placements = resolveHeroPlacements(items);
  for (const [placement, limit] of Object.entries(HERO_LIMITS)) {
    const count = placements.filter((entry) => entry === placement).length;
    if (count > limit) {
      const label = placement === 'MAIN' ? 'main slides' : 'side cards';
      throw new ValidationError(`Hero banners support at most ${limit} ${label}`);
    }
  }
}

function isHeroItemLive(item, now = new Date()) {
  if (item?.isActive === false) return false;
  const time = now.getTime();
  if (item?.startsAt && new Date(item.startsAt).getTime() > time) return false;
  if (item?.endsAt && new Date(item.endsAt).getTime() <= time) return false;
  return true;
}

module.exports = {
  resolveHeroPlacements,
  materializeHeroPlacements,
  defaultPlacementFor,
  assertHeroLimits,
  isHeroItemLive,
};
