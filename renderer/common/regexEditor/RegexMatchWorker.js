import { findMatches } from './RegexMatcher.js';

/**
 * Runs findMatches() off the main thread: a pattern with catastrophic backtracking only blocks
 * this worker, the regex editor terminates it after a timeout (RegexEditorModal.js).
 * Message in:  { id, source, text, caseInsensitive, mode }
 * Message out: { id, ok, error, matches, truncated }
 */
self.onmessage = event => {
  const { id, source, text, caseInsensitive, mode } = event.data;
  self.postMessage({ id, ...findMatches(source, text, { caseInsensitive, mode }) });
};
