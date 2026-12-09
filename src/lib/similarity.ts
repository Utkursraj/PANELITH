import type { ManhwaItem } from '../types/manhwa.ts';

export interface SimilarityMatch {
  manhwa: ManhwaItem;
  similarityScore: number;
  reasons: string[];
  differences: string[];
}

export function computeSimilarity(
  base: ManhwaItem,
  candidate: ManhwaItem
): { score: number; reasons: string[]; differences: string[] } {
  if (base.id === candidate.id) {
    return { score: -1, reasons: [], differences: [] };
  }

  let score = 0;
  const reasons: string[] = [];
  const differences: string[] = [];

  const sharedGenres = candidate.genres.filter((g) => base.genres.includes(g));
  if (sharedGenres.length > 0) {
    score += sharedGenres.length * 18;
    reasons.push(`Shared genres: ${sharedGenres.join(', ')}`);
  }

  const sharedThemes = candidate.themes.filter((t) => base.themes.includes(t));
  if (sharedThemes.length > 0) {
    score += sharedThemes.length * 20;
    reasons.push(`Shared themes: ${sharedThemes.join(', ')}`);
  }

  const sharedTraits = candidate.protagonistTypes.filter((p) => base.protagonistTypes.includes(p));
  if (sharedTraits.length > 0) {
    score += sharedTraits.length * 16;
    reasons.push(`Protagonist archetype: ${sharedTraits.join(', ')}`);
  }

  const sharedMoods = candidate.readingMoods.filter((m) => base.readingMoods.includes(m));
  if (sharedMoods.length > 0) {
    score += sharedMoods.length * 10;
    reasons.push(`Atmosphere: ${sharedMoods.join(', ')}`);
  }

  if (base.romanceLevel !== 'unknown' && base.romanceLevel === candidate.romanceLevel) {
    score += 8;
    reasons.push(`Matching romance level (${base.romanceLevel})`);
  } else if (
    base.romanceLevel !== 'unknown' &&
    candidate.romanceLevel !== 'unknown' &&
    base.romanceLevel !== candidate.romanceLevel
  ) {
    differences.push(`Romance level is ${candidate.romanceLevel} (vs. ${base.romanceLevel})`);
  }

  if (base.publicationStatus === candidate.publicationStatus) {
    score += 5;
  } else if (candidate.publicationStatus !== 'unknown') {
    differences.push(`Status: ${candidate.publicationStatus}`);
  }

  const extraGenres = candidate.genres.filter((g) => !base.genres.includes(g));
  if (extraGenres.length > 0) {
    differences.push(`Also blends ${extraGenres.slice(0, 2).join(', ')}`);
  }

  return { score, reasons, differences };
}

export function rankSimilarTitles(base: ManhwaItem, pool: ManhwaItem[], limitCount = 12): SimilarityMatch[] {
  return pool
    .map((candidate) => {
      const sim = computeSimilarity(base, candidate);
      return {
        manhwa: candidate,
        similarityScore: sim.score,
        reasons: sim.reasons,
        differences: sim.differences,
      };
    })
    .filter((m) => m.similarityScore > 0)
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, limitCount);
}
