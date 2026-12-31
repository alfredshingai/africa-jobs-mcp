// Classifies a posting's title (plus department/team hints) into a role family and a seniority level, and
// normalises the employment type. Families marked tech: true are the ones `tech_only` keeps.
//
// The rules are applied top to bottom; the first match wins, so the more specific families come first.
// A title that names no role falls back to the department/team, then to "other".

export const FAMILIES = {
  "software-engineering": { tech: true, label: "Software engineering" },
  data: { tech: true, label: "Data & analytics" },
  "ai-ml": { tech: true, label: "AI & machine learning" },
  devops: { tech: true, label: "DevOps, cloud & infrastructure" },
  security: { tech: true, label: "Security" },
  qa: { tech: true, label: "QA & testing" },
  "it-support": { tech: true, label: "IT & support" },
  "hardware-engineering": { tech: true, label: "Hardware, electrical & embedded" },
  "technical-sales": { tech: true, label: "Technical sales & solutions" },
  product: { tech: true, label: "Product management" },
  design: { tech: true, label: "Design" },
  "technical-writing": { tech: true, label: "Technical writing" },
  research: { tech: true, label: "Research" },
  "program-management": { tech: false, label: "Program & project management" },
  operations: { tech: false, label: "Operations" },
  "customer-support": { tech: false, label: "Customer support & service" },
  sales: { tech: false, label: "Sales & business development" },
  marketing: { tech: false, label: "Marketing & growth" },
  finance: { tech: false, label: "Finance & accounting" },
  "risk-compliance": { tech: false, label: "Risk, compliance & legal" },
  legal: { tech: false, label: "Legal" },
  hr: { tech: false, label: "HR, talent & people" },
  logistics: { tech: false, label: "Logistics & supply chain" },
  "relationship-management": { tech: false, label: "Banking & relationship management" },
  administration: { tech: false, label: "Administrative & office" },
  executive: { tech: false, label: "Executive" },
  other: { tech: false, label: "Other" },
};

const RULES = [
  ["ai-ml", /\b(machine learning|ml engineer|\bml\b|\bai\b|artificial intelligence|deep learning|nlp|natural language processing|computer vision|\bllm\b|gen-?ai|data scientist|research scientist)\b/i],
  ["data", /\b(data (engineer|engineering|analyst|analytics|science|warehouse|governance|quality|architect|steward|visualization|visualisation|officer|manager)|data science|decision science|\bbi\b|business intelligence|analytics (engineer|engineering|manager|lead|specialist|scientist|consultant|director|head)|database|\bdba\b|\betl\b|\bsql\b|reporting analyst|insights|information management|monitoring (&|and) evaluation|\bm&e\b|\bmeal\b|digital health|\bgis\b)/i],
  ["security", /\b(security|cyber ?security|information security|\bsoc\b|\bgrc\b|penetration|threat|vulnerab|devsecops|incident response|fraud (engineer|engineers|systems?))\b/i],
  ["devops", /\b(devops|dev secops|site reliability|\bsre\b|observability|infrastructure|cloud (engineer|architect)|platform engineer|systems engineer|network engineer|networks|sysadmin|system administrator|systems administrator|solutions architect|technical architect|enterprise architect|\bit architect\b|vmware|kubernetes)\b/i],
  ["qa", /\b(quality (assurance|engineer|control engineer)|\bqa\b|test (engineer|automation|analyst|lead)|automation (engineer|tester)|\bsdet\b|software test|testing)\b/i],
  ["it-support", /\b(it support|it officer|it technician|it administrator|it assistant|help ?desk|service desk|desktop support|technical support|support engineer|it specialist|it manager|ict officer|ict manager|information technology|end-user computing|systems support)\b/i],
  ["hardware-engineering", /\b(electrical|electronics|electronic|firmware|embedded|hardware engineer|mechatronic|robotics|\biot\b|solar engineer|pv engineer|instrumentation|automation engineer|controls engineer|field engineer|installation engineer|energy engineer|renewable energy|renewables|telecoms engineer|rf engineer|antenna|power systems|grid)\b/i],
  ["technical-sales", /\b(solutions? (engineer|consultant|architect|advisor)|sales engineer|salesforce engineer|technical (account|sales|consultant|advisor|specialist)|pre-?sales|presales|deployment (engineer|strategist|specialist)|forward deployed|solutions? delivery|customer engineer|field engineer)\b/i],
  ["technical-writing", /\b(technical writer|documentation|knowledge manager|content designer)\b/i],
  ["research", /\b(research|scientist|r&d|applied scientist)\b/i],
  ["software-engineering", /\b(software|engineer|developer|engineering|programmer|frontend|front-end|front end|backend|back-end|back end|full ?stack|mobile (dev|engineer)|web (dev|engineer)|app(lication)? (dev|engineer)|\bdev\b|coder|coders|coding|technical lead|tech lead|engineering lead|engineering manager|head of engineering|\bcto\b|chief technology|web3|blockchain engineer|site reliability|\bsdk\b|\bapi\b|automation)\b/i],
  ["product", /\b(product (manager|management|owner|analyst|lead|designer|specialist|operations|ops|strategy|marketing)|head of product|associate product|\bpm\b (product)|technical product|product development)\b/i],
  ["design", /\b(design|designer|\bux\b|\bui\b|user (experience|research|interface)|figma|creative director|visual designer|product designer)\b/i],
  ["program-management", /\b(project (manager|management|coordinator|officer)|program (manager|management)|programme (manager|management)|technical program|\bpmo\b|delivery (manager|lead)|scrum master|agile (coach|delivery)|project delivery)\b/i],
  ["risk-compliance", /\b(compliance|risk|aml|kyc|\bgrc\b|internal (audit|control)|audit|regulatory|governance|fraud|anti-?financial crime|\bafc\b|\bcredit\b|portfolio|verification (analyst|officer)|treatment|contracts? (manager|management|officer|administrator|negotiator|specialist|advisor)|contract law|drafting contracts)|\blegal\b|legal counsel|company secretary|attorney|advocate|solicitor|paralegal/i],
  ["logistics", /\b(logistics|supply chain|warehouse|fleet|procurement|inventory|stock controller|dispatch|delivery (manager|operations)|distribution|transport|shipping|imports?|exports?|customs|driver)\b/i],
  // A "Business Relationship Manager" sells to businesses rather than serving a bank's branch clients, so it
  // falls through to the sales rule below.
  ["relationship-management", /\b((?<!business )relationship (banking|manager)|branch manager|teller|personal banker|banker|banking|wealth|investor|financial advis(?:er|ory)|financial advisor|advisor|adviser|consultant (banking|finance)|client (advisor|relationship))\b/i],
  ["finance", /\b(finance|financial|accountant|accounting|accounts|\btax\b|treasury|audit|fp&a|budget|payroll|bookkeeping|controller|chartered|\bacca\b|\bica\b|cfo|investment|valuation|actuarial)\b/i],
  ["hr", /\b(human resources|\bhr\b|people (ops|operations|manager|partner|analytics|experience)|talent|recruit(er|ment)|learning & development|\bl&d\b|training|organizational development|organisational development|compensation & benefits|employee (experience|relations)|people operations|culture)\b/i],
  ["customer-support", /\b(customer (support|service|experience|success|care|operations)|call cent(er|re)|contact cent(er|re)|phone support|support agent|service agent|client services|helpdesk|technical support|front desk|receptionist|customer (operations|engagement)|telesales)\b/i],
  ["sales", /\b(sales|business development|\bbd\b|account (executive|manager)|relationship (manager|officer)|merchant|acquisition|partnerships|partner manager|growth (manager|lead|marketing)|revenue|territory|key account|commercial|closing|account director|business relationship)\b/i],
  ["marketing", /\b(marketing|brand|content|communications|\bpr\b|public relations|social media|seo|sem|digital marketing|growth|campaign|copywrit|media|community manager|events)\b/i],
  // "Analyst" on its own says little; once finance, risk, logistics and marketing have had their chance, what is
  // left ("Business Analyst", "Systems Analyst") is treated as data work.
  ["data", /\banalysts?\b/i],
  ["executive", /\b(chief|\bceo\b|\bcoo\b|\bcfo\b|\bcto\b|\bcio\b|\bchro\b|\bcoo\b|managing director|vice president|\bvp\b|president|founder|co-founder|head of|director)\b/i],
  ["operations", /\b(operations|\bops\b|operational|general manager|\bgm\b|business manager|area manager|regional manager|country manager|branch|office manager|store manager|retail|production|manufacturing|quality|service delivery|process|efficiency|collections|chief of staff|strategy|business intelligence analyst|general manager|expansion|market)\b/i],
  ["administration", /\b(admin|administrative|administrator|assistant|executive assistant|office|secretary|reception|clerk|data capture|data entry|intern\b)/i],
];

// Keywords that mark a posting as a standing talent pool rather than a vacancy.
export const OPEN_APPLICATION = /\b(future (opportunit(?:y|ies)|roles|openings|vacancies)|talent (pool|community|network)|open application|general application|expression of interest|speculative|join our (talent|community|network|team)|we'll keep your|keep your (cv|resume)|sometime in the future|interested in joining|no suitable role|stay in touch|pipeline|want to be)\b/i;

export const LEVELS = ["intern", "junior", "mid", "senior", "staff", "lead", "manager", "head", "executive"];

const LEVEL_RULES = [
  ["intern", /\b(intern(ship)?|trainee|apprentice|attachee|attachment|student|graduate trainee|corps member|\bnysc\b|volunteer)\b/i],
  ["executive", /\b(chief|\bceo\b|\bcoo\b|\bcfo\b|\bcto\b|\bcio\b|\bchro\b|\bcpo\b|\bcmo\b|managing director|\bmd\b|vice president|\bvp\b|president|general manager|\bgm\b|country director|regional director)\b/i],
  ["head", /\b(head of|head\b|director|global lead|principal lead)\b/i],
  ["manager", /\b(manager|management|mgr|managing)\b/i],
  ["lead", /\b(\blead\b|team lead|tech lead|technical lead)\b/i],
  ["staff", /\b(staff|principal|distinguished|expert)\b/i],
  ["senior", /\b(senior|\bsr\b|\bsnr\b|\bsr\.)\b/i],
  ["junior", /\b(junior|\bjr\b|entry[- ]level|entry|graduate|associate|beginner|fresher)\b/i],
];

export const EMPLOYMENT_TYPES = {
  full_time: ["fulltime", "full-time", "full time", "permanent", "regular", "permanent / contract", "fulltime_permanent", "full_time", "fulltime_permanent"],
  part_time: ["parttime", "part-time", "part time", "part_time"],
  contract: ["contract", "contractor", "contractor - independent", "fixed-term", "fixed term", "temporary", "casual", "seasonal", "freelance", "apprenticeship", "internship? no"],
  internship: ["internship", "intern", "internship_permanent", "student"],
  volunteer: ["volunteer", "voluntary"],
};

/** @returns {{family: string, tech: boolean, level: string|null}} */
export function classifyRole(title, hints = {}) {
  const titleOnly = String(title ?? "");
  const withHints = `${titleOnly} ${hints.department ?? ""} ${hints.team ?? ""} ${hints.function ?? ""}`.replace(/\s+/g, " ").trim();
  // The title decides when it names a role; department and team only help when it does not ("Coordinator").
  let family = RULES.find(([_, re]) => re.test(titleOnly))?.[0] ?? null;
  if (!family) family = RULES.find(([_, re]) => re.test(withHints))?.[0] ?? null;
  // "Engineer" in a bank branch or a "Sales Executive" stays out of software: the sales and relationship rules
  // are checked against the title first when the title names a commercial role.
  if (["software-engineering", "hardware-engineering"].includes(family) && /\b(sales|business development|account|relationship|merchant|acquisition)\b/i.test(titleOnly) && !/\b(software|developer|engineering)\b/i.test(titleOnly)) {
    family = "sales";
  }
  // A "Learning Experience Designer" designs courses, not interfaces.
  if (family === "design" && /\b(learning (experience|design)|instructional|curriculum|course)\b/i.test(titleOnly) && !/\b(ux|ui|user (experience|interface)|product design)\b/i.test(titleOnly)) family = "other";
  if (family === "software-engineering" && /\b(executive|officer|manager)\b/i.test(titleOnly) && !/\b(software|developer|engineering|technical lead|tech lead|infrastructure|cloud|data|technology|technical|cto|security|product|design)\b/i.test(titleOnly)) {
    family = "operations";
  }
  // Outside the industry, "technical" names the subject of an advisory role, not information technology:
  // a "Technical Advisor, Malaria" at an NGO or a "WASH Infrastructure Engineer" is not a technologist.
  const IT_WORDS = /\b(software|developer|data|digital|\bit\b|ict|information|systems?|database|network|cloud|secur|cyber|devops|machine learning|\bai\b|automation|web|api|comput|analytics)\b/i;
  if (["technical-sales", "devops", "software-engineering", "data"].includes(family) && /\btechnical (advisor|adviser|consultant|specialist)\b/i.test(titleOnly) && !IT_WORDS.test(titleOnly)) family = "other";
  if (["devops", "software-engineering", "data"].includes(family) && /\b(wash|water|sanitation|hygiene|civil|structural|agronom|agricult|livestock|irrigation|geolog|environmental|mechanical|solid waste)\b/i.test(titleOnly) && !IT_WORDS.test(titleOnly)) family = "other";
  // An NGO's "Safety & Security Manager" guards people, not systems; a retailer's process or project engineers
  // run warehouses, not software.
  if (family === "security" && /\b(safety|humanitarian|access|guard)\b/i.test(titleOnly) && !IT_WORDS.test(titleOnly)) family = "other";
  if (family === "software-engineering" && (/\b(process|project|industrial|workplace|facilit\w*|manufacturing|production|quality|site|field) (engineer|engineering|director)\b/i.test(titleOnly) || /\bengineering (director|manager|lead)\b[:\s-]*(fulfil|fulfill|process|project|site|operations|facilit|warehouse|logistic|industrial|manufacturing|production)/i.test(titleOnly)) && !/\b(software|developer|data)\b/i.test(titleOnly)) family = "operations";
  const level = LEVEL_RULES.find(([_, re]) => re.test(titleOnly))?.[0] ?? null;
  const meta = FAMILIES[family ?? "other"];
  return { family: family ?? "other", tech: Boolean(meta.tech), level: level ?? (family ? "mid" : null) };
}

export function isTechRole(title, hints = {}) {
  return classifyRole(title, hints).tech;
}

export function normalizeEmploymentType(value) {
  if (!value) return null;
  const v = String(value).trim().toLowerCase().replace(/[_/]+/g, " ").replace(/\s+/g, " ");
  for (const [canonical, variants] of Object.entries(EMPLOYMENT_TYPES)) {
    if (variants.some((x) => v === x || v.startsWith(x) || x.split(" ").every((w) => v.includes(w)))) return canonical;
  }
  if (/intern|trainee|apprentice/.test(v)) return "internship";
  if (/contract|temp|fixed|casual/.test(v)) return "contract";
  if (/part/.test(v)) return "part_time";
  if (/full|permanent|regular/.test(v)) return "full_time";
  return null;
}

export function isOpenApplication(title, hints = {}) {
  return OPEN_APPLICATION.test(`${title ?? ""} ${hints.department ?? ""} ${hints.team ?? ""}`);
}

export function roleLabel(family) {
  return FAMILIES[family]?.label ?? family;
}

/** Maps what a person might type ("devops", "software engineer", "frontend", "data scientist", "designer") to a family. */
const ROLE_ALIASES = {
  swe: "software-engineering", software: "software-engineering", engineer: "software-engineering", engineering: "software-engineering", developer: "software-engineering", "software engineer": "software-engineering",
  "software-engineer": "software-engineering", frontend: "software-engineering", "front-end": "software-engineering", backend: "software-engineering", "back-end": "software-engineering",
  "full stack": "software-engineering", fullstack: "software-engineering", mobile: "software-engineering", "mobile developer": "software-engineering", web: "software-engineering", "web developer": "software-engineering",
  data: "data", "data engineer": "data", "data analyst": "data", analyst: "data", analytics: "data", "business intelligence": "data", bi: "data", "data scientist": "ai-ml",
  ai: "ai-ml", ml: "ai-ml", "machine learning": "ai-ml", "data science": "ai-ml",
  devops: "devops", cloud: "devops", infrastructure: "devops", sre: "devops", "site reliability": "devops", "systems engineer": "devops", "network engineer": "devops", architect: "devops",
  security: "security", cybersecurity: "security", "infosec": "security", "information security": "security",
  qa: "qa", testing: "qa", "test engineer": "qa", "quality assurance": "qa", automation: "qa",
  it: "it-support", "it support": "it-support", support: "it-support", "helpdesk": "it-support", "it manager": "it-support",
  hardware: "hardware-engineering", electrical: "hardware-engineering", embedded: "hardware-engineering", firmware: "hardware-engineering", iot: "hardware-engineering",
  "solutions engineer": "technical-sales", "sales engineer": "technical-sales", "solution engineer": "technical-sales", presales: "technical-sales", "pre-sales": "technical-sales",
  product: "product", pm: "product", "product manager": "product", "product management": "product", "product owner": "product",
  design: "design", designer: "design", ux: "design", ui: "design", "product design": "design", "ux designer": "design",
  marketing: "marketing", sales: "sales", "business development": "sales", finance: "finance", accounting: "finance", legal: "legal", compliance: "risk-compliance", risk: "risk-compliance",
  hr: "hr", "people ops": "hr", "talent": "hr", recruiting: "hr", operations: "operations", ops: "operations", logistics: "logistics", "supply chain": "logistics",
  "customer support": "customer-support", support: "it-support", "customer success": "customer-support", "project manager": "program-management", "program manager": "program-management",
  executive: "executive", "c-level": "executive", intern: "intern",
};
export function familyOfRole(value) {
  if (!value) return null;
  const v = String(value).trim().toLowerCase().replace(/_/g, "-").replace(/\s+/g, " ");
  if (FAMILIES[v]) return v;
  return ROLE_ALIASES[v] ?? null;
}
