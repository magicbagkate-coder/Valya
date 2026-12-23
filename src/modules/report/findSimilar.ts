import { baseKey } from './baseKey';
import { editDistance } from './editDistance';
import { isMarkdown } from './isMarkdown';

const MIN_LENGTH = 6;
const MAX_EDITS = 1;

const dropSigns = (key: string): string => key.replace(/[\s._/()-]/g, '');
const digitsOf = (key: string): string => key.replace(/\D/g, '');

// The table text can have a note after the article, so only its start is compared, with a few lengths.
// Other digits mean another model ("605" and "20"), not a typo.
function closeToStart(key: string, other: string): boolean {
  for (let shift = -MAX_EDITS; shift <= MAX_EDITS; shift += 1) {
    const start = key.slice(0, other.length + shift);
    if (digitsOf(start) === digitsOf(other) && editDistance(start, other) <= MAX_EDITS) return true;
  }
  return false;
}

/**
 * Finds an article of the stock file that can be the same item as the table text.
 * The cause is a typo in one letter, other separators, or a markdown mark on one side only.
 */
export function findSimilar(key: string, candidates: string[]): string | undefined {
  return candidates.find((other) => {
    if (isMarkdown(key) !== isMarkdown(other)) return baseKey(key) === baseKey(other);
    return other.length >= MIN_LENGTH && closeToStart(dropSigns(key), dropSigns(other));
  });
}
