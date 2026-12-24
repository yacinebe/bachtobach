// Stars and scores, kept in this browser.

const KEY = "bachtobach.progress.v1";

export function loadProgress(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

/** Keep the best stars and the best score of a level, which may come from different runs. */
export function recordResult(storage, levelId, { stars, score, mode }) {
  const progress = loadProgress(storage);
  const before = progress[levelId] ?? { stars: 0, score: 0, virtuoso: false };
  progress[levelId] = {
    stars: Math.max(before.stars, stars),
    score: Math.max(before.score, score),
    virtuoso: before.virtuoso || mode === "virtuoso",
  };
  try {
    storage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Private browsing or a full disk: the game goes on without saving.
  }
  return { progress, newBest: before.stars > 0 && score > before.score };
}

export const starsOf = (progress, levelId) => progress[levelId]?.stars ?? 0;

export const totalStars = (progress, levels) =>
  levels.reduce((sum, level) => sum + starsOf(progress, level.id), 0);

/** Open every level in this browser, or go back to earning them. Stars are not touched. */
export function setUnlockAll(storage, on) {
  try {
    storage.setItem("bachtobach.unlock", on ? "all" : "off");
  } catch {
    // Not saved: the levels stay as they were.
  }
}

/** Are all levels open? The address can also say so: levels.html?unlock=all, or ?unlock=off. */
export function updateUnlockAll(storage, search) {
  const value = new URLSearchParams(search).get("unlock");
  try {
    if (value) storage.setItem("bachtobach.unlock", value);
    return storage.getItem("bachtobach.unlock") === "all";
  } catch {
    return value === "all";
  }
}

/** A world opens with enough stars. Inside it, each level opens the next one. */
export function isOpen(progress, worlds, levelId) {
  const all = worlds.flatMap((world) => world.levels);
  const world = worlds.find((w) => w.levels.some((level) => level.id === levelId));
  if (!world) return false;
  if (starsOf(progress, levelId) > 0) return true;
  if (totalStars(progress, all) < world.starsToOpen) return false;
  const index = world.levels.findIndex((level) => level.id === levelId);
  return index === 0 || starsOf(progress, world.levels[index - 1].id) > 0;
}
