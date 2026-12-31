// The shape every adapter returns, normalised here so the crawl never touches platform-specific fields.
/**
 * @typedef {object} RawPosting
 * @property {string} externalId
 * @property {string} title
 * @property {string} url
 * @property {string|null} applyUrl
 * @property {string[]} locationStrings        location strings exactly as shown
 * @property {Array<{countryCode?: string|null, country?: string|null, city?: string|null, region?: string|null, remote?: boolean, hybrid?: boolean}>} structuredLocations
 * @property {"remote"|"hybrid"|"onsite"|null} workplace
 * @property {string|null} employmentType      the platform's own label
 * @property {string|null} department
 * @property {string|null} team
 * @property {string|null} postedAt            ISO date when known
 * @property {string|null} descriptionHtml
 * @property {string|null} descriptionPlain
 * @property {{min?: number|null, max?: number|null, currency?: string|null, period?: string|null, raw?: string|null}|null} salary
 * @property {string|null} company             the board's own company name when the platform provides it
 * @property {boolean} [partial]               some details could not be read
 *
 * @typedef {{ok: true, postings: RawPosting[], boardName: string|null, total?: number, truncated?: boolean, notes?: string[]}
 *          | {ok: false, status: number, error: string, gone?: boolean, redirectedTo?: string, optedOut?: boolean}} BoardResult
 */

import greenhouse from "./greenhouse.mjs";
import lever from "./lever.mjs";
import ashby from "./ashby.mjs";
import workable from "./workable.mjs";
import smartrecruiters from "./smartrecruiters.mjs";
import recruitee from "./recruitee.mjs";
import workday from "./workday.mjs";

export { mapWorkplace, parseBoardRef, boardKey, validateBoardRef, mapEmploymentType, WORKPLACE_TYPES } from "./common.mjs";

export const ADAPTERS = { greenhouse, lever, ashby, workable, smartrecruiters, recruitee, workday };
export const ATS_NAMES = Object.keys(ADAPTERS);

/** Reads one board through its adapter with a uniform error shape. */
export async function fetchBoard(ats, board, ctx) {
  const adapter = ADAPTERS[ats];
  if (!adapter) return { ok: false, status: 0, error: `no adapter for "${ats}"` };
  try {
    return await adapter.fetch(board, ctx);
  } catch (e) {
    return { ok: false, status: 0, error: String(e?.message ?? e) };
  }
}
