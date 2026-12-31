// The five tools this server exposes, bound to a loaded index. Descriptions are written for the agent that
// reads them: what to call first, what the default is, and what to check before trusting a result.

import { search, getJobs, similarJobs, matchJobs, listFilters } from "../search.mjs";
import { FAMILIES, LEVELS } from "../roles.mjs";

export const SERVER_NAME = "africa-jobs";
export const SERVER_VERSION = "0.1.0";

export const INSTRUCTIONS = `Index of tech-industry jobs across Africa, rebuilt daily from employers' own job boards.
- search_jobs first (compact by default). Pass ids already shown to the person in \`exclude\`. If nothing matches, read \`no_match.retry_with\` for the filter to relax.
- get_jobs returns the full text of chosen postings; confirm details on the employer's page (url) before applying, and check \`index.data_age_days\`.
- match_jobs ranks postings against a list of skills. Send skills only, never a CV or personal details.
- location_scope "default" includes remote-worldwide roles that need confirming with the employer; "africa" keeps only postings located in Africa.
- Nothing about the person is stored or sent anywhere.`;

const FILTERS = {
  country: { type: "string", description: "ISO code (NG, KE, ZA, EG, GH...) or the country's name in English, French, Portuguese or Arabic. Several: 'NG,GH' or 'Kenya, Rwanda'." },
  region: { type: "string", description: "north, west, central, east or south, or a name such as 'West Africa'." },
  workplace: { type: "string", enum: ["remote", "hybrid", "onsite"] },
  location_scope: { type: "string", enum: ["africa", "default", "all"], description: "default (also remote-worldwide roles, which need confirming), africa (only postings located in Africa), all (also EMEA-region roles)." },
  tech_only: { type: "boolean", description: "Only technical roles (software, data, AI, DevOps, security, QA, IT, hardware, technical sales, product, design). Default false: every role at tech companies, plus technical roles at banks, telcos and NGOs." },
  level: { type: "string", description: `Several allowed: ${LEVELS.join(", ")}.` },
  employment_type: { type: "string", description: "full_time, part_time, contract, internship." },
  exclude: { type: "array", items: { type: "string" }, description: "Job ids already shown to the person; they are left out." },
};

const SEARCH_SCHEMA = {
  type: "object",
  properties: {
    q: { type: "string", description: "Free text matched against title, company and skills. All words must appear: 'senior backend python'." },
    role: { type: "string", description: `Role family or plain name, several allowed. Families: ${Object.keys(FAMILIES).join(", ")}. Also understands 'software engineer', 'data scientist', 'devops', 'product manager', 'designer'...` },
    ...FILTERS,
    city: { type: "string", description: "City or state/province as written in the posting: 'Lagos', 'Nairobi', 'Cape Town'." },
    must_have: { type: "array", items: { type: "string" }, description: "Skills every result must name (from the posting text): ['python', 'django']." },
    nice_to_have: { type: "array", items: { type: "string" }, description: "Skills that move a result up the ranking." },
    exclude_keywords: { type: "array", items: { type: "string" }, description: "Words that must not appear in the title or company." },
    company: { type: "string", description: "Company name or slug, partly is enough: 'moniepoint'." },
    exclude_companies: { type: "array", items: { type: "string" } },
    company_type: { type: "string", description: "tech_company, enterprise, ngo or global." },
    min_salary: { type: "number", description: "Minimum the posting must state. Only postings that publish a comparable figure can pass; see missing_data." },
    salary_currency: { type: "string", description: "ISO 4217 code: NGN, KES, ZAR, GHS, EGP, USD..." },
    salary_period: { type: "string", enum: ["month", "year", "week", "day", "hour"], description: "Period min_salary is in. Default: month." },
    posted_within_days: { type: "integer", minimum: 1, maximum: 365, description: "Default 90, counted from the posting date or from when it was first seen." },
    include_older: { type: "boolean" },
    include_open_applications: { type: "boolean", description: "Talent-pool and 'future opportunities' entries are left out unless true." },
    sort_by: { type: "string", enum: ["relevance", "posted", "salary"] },
    diversify: { type: "boolean", description: "Spread results across employers (default true). false gives the plain ranking." },
    limit: { type: "integer", minimum: 1, maximum: 50 },
    cursor: { type: "string", description: "next_cursor from the previous page, with the same filters." },
    compact: { type: "boolean", description: "Short records (default true). Use get_jobs for details." },
    fields: { type: "array", items: { type: "string" }, description: "Only these fields." },
  },
};

export function createTools(index, { now = () => Date.now() } = {}) {
  return [
    {
      name: "search_jobs",
      description: "Search open tech-industry jobs across Africa. Start here: compact results with title, company, country, workplace, role, salary when published, and the employer's link. Default window is 90 days and one result per employer is spread across pages.",
      inputSchema: SEARCH_SCHEMA,
      handler: (args) => search(index, args, { now: now() }),
    },
    {
      name: "get_jobs",
      description: "Full details and the text of up to 25 postings by id, from search_jobs or match_jobs. Confirm the posting on the employer's page before applying.",
      inputSchema: {
        type: "object",
        properties: { ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 25 }, compact: { type: "boolean" }, fields: { type: "array", items: { type: "string" } } },
        required: ["ids"],
      },
      handler: (args) => {
        const ids = Array.isArray(args.ids) ? args.ids : typeof args.ids === "string" ? String(args.ids).split(",") : [];
        if (!ids.length) return { errors: [{ field: "ids", message: "ids must be a list of job ids" }] };
        return getJobs(index, ids, { compact: args.compact === true, fields: Array.isArray(args.fields) ? args.fields : [] });
      },
    },
    {
      name: "match_jobs",
      description: "Rank postings by how many of the skills they name the person offers. Send a list of skills only (never a CV or personal details); each result shows match_score, skills_matched and skills_missing. Scores are a keyword reading of the posting, so read the posting before deciding.",
      inputSchema: {
        type: "object",
        properties: { skills: { type: "array", items: { type: "string" }, description: "The person's skills: ['python', 'django', 'aws', 'sql']." }, min_score: { type: "integer", minimum: 0, maximum: 100 }, ...FILTERS, limit: { type: "integer", minimum: 1, maximum: 50 } },
        required: ["skills"],
      },
      handler: (args) => matchJobs(index, args, { now: now() }),
    },
    {
      name: "similar_jobs",
      description: "Postings in the same role as one posting, in the same country or remote. Accepts the same location, workplace and level filters as search_jobs.",
      inputSchema: { type: "object", properties: { id: { type: "string", description: "A job id from search_jobs." }, limit: { type: "integer", minimum: 1, maximum: 50 }, ...FILTERS }, required: ["id"] },
      handler: (args) => {
        if (!args || typeof args.id !== "string" || !args.id) return { errors: [{ field: "id", message: "id must be a job id from search_jobs" }] };
        const { id, ...filters } = args;
        return similarJobs(index, id, filters, { now: now() });
      },
    },
    {
      name: "list_filters",
      description: "What is in the index and what the filters accept: countries, regions, cities, roles, levels, employment types, companies, platforms, skills (each with counts), plus coverage and data age. Call once to discover valid values.",
      inputSchema: { type: "object", properties: {} },
      handler: () => listFilters(index),
    },
  ];
}

export function createMcpServer(index, opts) {
  // Imported here so the protocol module stays free of project dependencies.
  return import("./protocol.mjs").then(({ createServer }) =>
    createServer({ name: SERVER_NAME, version: SERVER_VERSION, instructions: INSTRUCTIONS, tools: createTools(index, opts) }));
}
