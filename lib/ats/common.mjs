// Helpers shared by the adapters and the crawl.

export const WORKPLACE_TYPES = ["remote", "hybrid", "onsite"];

/** Maps a platform's workplace label to remote|hybrid|onsite, or null. */
export function mapWorkplace(value) {
  if (!value) return null;
  const v = String(value).toLowerCase().replace(/[_\s]+/g, "");
  if (/hybrid|flexible/.test(v)) return "hybrid";
  if (/remote|anywhere|distributed|telecommut/.test(v)) return "remote";
  if (/onsite|office|inperson|onpremises/.test(v)) return "onsite";
  return null;
}

/** "absa/wd3/absacareersite" -> { tenant, env, site } for Workday boards; other platforms use the string as is. */
export function parseBoardRef(ats, board) {
  if (ats !== "workday") return { board };
  const m = /^([a-z0-9-]+)\/(wd\d)\/([a-z0-9_-]+)$/i.exec(String(board ?? "").trim());
  if (!m) throw new Error("Workday boards are written as tenant/wdN/SiteName, e.g. absa/wd3/absacareersite");
  return { tenant: m[1], env: m[2].toLowerCase(), site: m[3] };
}

/** A key safe for ids and file names. */
export function boardKey(ats, board) {
  return `${ats}:${String(board).replace(/[^a-z0-9._-]+/gi, "_").toLowerCase()}`;
}

export function validateBoardRef(ats, board) {
  if (!board || typeof board !== "string") return "board is required";
  if (ats === "workday") {
    try { parseBoardRef(ats, board); } catch (e) { return e.message; }
    return null;
  }
  if (!/^[a-z0-9][a-z0-9_.-]{0,79}$/i.test(board)) return "board must be the board's slug (letters, digits, dots, hyphens, underscores)";
  return null;
}

/** Normalises a platform's employment label into full_time|part_time|contract|internship|null. */
export function mapEmploymentType(value) {
  if (!value) return null;
  const v = String(value).toLowerCase().replace(/[_\-.]+/g, " ");
  if (/intern|trainee|apprentice|student/.test(v)) return "internship";
  if (/part ?time|parttime/.test(v)) return "part_time";
  if (/contract|temp|fixed|casual|freelance|seasonal/.test(v)) return "contract";
  if (/full ?time|fulltime|permanent|regular/.test(v)) return "full_time";
  return null;
}
