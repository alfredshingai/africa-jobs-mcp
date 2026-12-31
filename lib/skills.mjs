// Extracts the skills a posting mentions from its title and description. Words are matched with letter
// boundaries, so "R" or "Go" never match inside other words. Returns canonical skill names, most specific first.

export const SKILLS = [
  // languages & frameworks
  ["python", ["python", "django", "flask", "fastapi"]], ["javascript", ["javascript", "js", "node.js", "nodejs", "node js", "express.js", "expressjs"]],
  ["typescript", ["typescript"]], ["react", ["react", "react.js", "reactjs", "react native", "next.js", "nextjs", "redux"]],
  ["vue", ["vue", "vue.js", "vuejs", "nuxt"]], ["angular", ["angular", "angularjs"]], ["java", ["java", "spring boot", "spring", "kotlin", "jakarta ee", "java ee"]],
  ["csharp", ["c#", "c sharp", ".net", "dotnet", ".net core", "asp.net", "asp.net core", "xamarin"]], ["php", ["php", "laravel", "symfony", "codeigniter", "wordpress"]],
  ["go", ["golang", "go lang", "google go"]], ["rust", ["rust"]], ["ruby", ["ruby", "ruby on rails", "rails"]], ["c++", ["c++", "cpp", "c language", "embedded c"]],
  ["swift", ["swift", "swiftui", "ios", "xcode"]], ["flutter", ["flutter", "dart"]], ["html-css", ["html", "css", "sass", "scss", "tailwind", "bootstrap", "html5", "css3"]],
  ["graphql", ["graphql"]], ["rest-api", ["rest api", "restful", "rest apis", "restful api", "api integration", "web services", "soap", "microservices", "api development"]],
  // data
  ["sql", ["sql", "mysql", "postgresql", "postgres", "sql server", "mssql", "oracle sql", "pl/sql", "t-sql", "database", "dbms"]],
  ["nosql", ["mongodb", "mongo", "nosql", "cassandra", "couchbase", "dynamodb", "redis", "elasticsearch", "firebase firestore"]],
  ["data-engineering", ["data engineering", "etl", "elt", "data pipeline", "data pipelines", "data warehousing", "data warehouse", "dbt", "airflow", "spark", "pyspark", "hadoop", "kafka", "event-driven", "streaming", "databricks", "snowflake", "bigquery", "fivetran"]],
  ["bi-tools", ["power bi", "powerbi", "tableau", "looker", "looker studio", "qlik", "qlikview", "qliksense", "ssis", "ssas", "ssrs", "excel", "advanced excel", "google sheets", "metabase", "superset"]],
  ["statistics", ["statistics", "statistical analysis", "spss", "stata", "sas", "matlab", "a/b testing", "hypothesis testing", "econometrics"]],
  ["machine-learning", ["machine learning", "deep learning", "pytorch", "tensorflow", "scikit-learn", "sklearn", "nlp", "natural language processing", "computer vision", "xgboost", "lightgbm", "mlops", "model deployment", "feature engineering"]],
  ["ai-llm", ["llm", "llms", "large language model", "large language models", "openai", "gpt-4", "gpt", "langchain", "llamaindex", "rag", "retrieval augmented generation", "prompt engineering", "generative ai", "gen ai", "genai", "anthropic", "claude", "hugging face"]],
  ["data-analysis", ["data analysis", "data analyst", "pandas", "numpy", "jupyter", "data visualization", "data visualisation", "data analytics", "analytics", "power query"]],
  // cloud, infra, devops
  ["aws", ["aws", "amazon web services", "ec2", "s3", "lambda", "eks", "ecs", "rds", "cloudfront", "iam", "aws lambda"]],
  ["azure", ["azure", "microsoft azure", "azure devops", "azure functions", "aks"]], ["gcp", ["gcp", "google cloud", "google cloud platform", "bigquery", "cloud functions", "gke"]],
  ["docker", ["docker", "docker-compose", "docker compose", "containerization", "containerisation", "containers"]], ["kubernetes", ["kubernetes", "k8s", "helm", "openshift", "eks", "aks", "gke"]],
  ["ci-cd", ["ci/cd", "cicd", "continuous integration", "continuous delivery", "continuous deployment", "jenkins", "github actions", "gitlab ci", "circleci", "bitbucket pipelines", "azure pipelines", "argo", "automation"]],
  ["terraform", ["terraform", "infrastructure as code", "iac", "pulumi", "cloudformation", "ansible", "packer", "chef", "puppet"]],
  ["linux", ["linux", "ubuntu", "debian", "centos", "rhel", "bash", "shell scripting", "unix", "red hat"]],
  ["networking", ["networking", "network engineering", "tcp/ip", "dns", "bgp", "ospf", "cisco", "ccna", "ccnp", "lan", "wan", "vpn", "firewall", "load balancing", "nginx", "apache", "proxy"]],
  ["git", ["git", "github", "gitlab", "bitbucket", "version control", "azure repos"]],
  ["devops", ["devops", "sre", "site reliability", "platform engineering", "observability", "prometheus", "grafana", "datadog", "splunk", "monitoring", "incident management", "on-call"]],
  ["security", ["cybersecurity", "cyber security", "information security", "infosec", "security engineering", "penetration testing", "pen testing", "ethical hacking", "soc", "siem", "threat intelligence", "vulnerability management", "identity and access management", "iam", "oauth", "jwt", "encryption", "cryptography", "iso 27001", "nist", "gdpr", "pci dss", "risk assessment", "grc"]],
  // enterprise & SaaS
  ["sap", ["sap", "sap erp", "abap", "sap s/4hana", "sap fi", "successfactors"]], ["salesforce", ["salesforce", "apex", "salesforce administrator", "service cloud", "sales cloud"]],
  ["crm", ["crm", "hubspot", "zendesk", "intercom", "freshdesk", "dynamics 365", "zoho"]], ["erp", ["erp", "odoo", "oracle erp", "netsuite", "sage", "quickbooks", "xero", "erpnext", "microsoft dynamics"]],
  ["blockchain", ["blockchain", "solidity", "web3", "smart contracts", "ethereum", "defi", "crypto", "cryptocurrency", "token"]],
  // product, design, delivery
  ["product-management", ["product management", "product manager", "product strategy", "product discovery", "roadmap", "prds", "product requirements", "agile product"]],
  ["ux-design", ["figma", "sketch", "adobe xd", "ux design", "ui design", "user experience", "user research", "usability testing", "wireframing", "prototyping", "design systems", "adobe creative suite", "illustrator", "photoshop", "user interface", "ux", "ui"]],
  ["agile", ["agile", "scrum", "kanban", "safe", "agile delivery", "sprint planning", "scrum master", "user stories", "jira", "confluence", "atlassian"]],
  ["project-management", ["project management", "program management", "prince2", "pmp", "pmbok", "ms project", "stakeholder management", "project delivery", "pmo"]],
  // support & operations
  ["customer-support", ["customer support", "customer service", "customer success", "helpdesk", "service desk", "ticketing", "call center", "call centre", "zendesk", "intercom", "crm support", "technical support", "it support", "help desk", "service now", "servicenow", "itil"]],
  ["it-systems", ["active directory", "office 365", "microsoft 365", "windows server", "vmware", "hyper-v", "m365", "exchange", "sharepoint", "teams administration", "intune", "endpoint management", "desktop support", "system administration", "sysadmin", "network administration", "hardware troubleshooting"]],
  // hardware & field
  ["embedded", ["embedded systems", "embedded software", "firmware", "microcontroller", "arduino", "raspberry pi", "stm32", "esp32", "rtos", "plc", "scada", "iot", "internet of things", "sensors", "pcb design", "altium", "circuit design", "verilog", "fpga", "vhdl", "matlab simulink"]],
  ["electrical", ["electrical engineering", "power systems", "solar", "photovoltaic", "pv systems", "inverter", "battery", "energy storage", "grid", "high voltage", "lv", "mv", "switchgear", "transformers", "renewable energy", "electrical installation", " instrumentation", "calibration"]],
  ["mechanical", ["mechanical engineering", "cad", "solidworks", "autocad", "catia", "revit", "finite element", "fea", "hvac", "manufacturing engineering", " lean manufacturing", "six sigma"]],
  ["civil", ["civil engineering", "structural engineering", "construction", "quantity surveying", "site management", "architectural design", "project planning", "gis", "qgis", "arcgis", "remote sensing", "surveying"]],
  // media & growth
  ["digital-marketing", ["digital marketing", "seo", "sem", "google ads", "google analytics", "meta ads", "facebook ads", "linkedin ads", "content marketing", "email marketing", "mailchimp", "hubspot marketing", "copywriting", "content creation", "social media", "community management", "growth marketing", "performance marketing", "affiliate marketing", "html email", "klaviyo"]],
  ["media-production", ["video editing", "premiere pro", "after effects", "final cut", "davinci resolve", "photography", "videography", "graphic design", "motion graphics", "ui animation", "3d modeling", "blender", "maya"]],
  // finance, risk, hr, legal
  ["finance-accounting", ["accounting", "ifrs", "gaap", "financial reporting", "financial analysis", "financial modelling", "financial modeling", "budgeting", "forecasting", "treasury", "audit", "internal audit", "taxation", "payroll", "quickbooks", "xero", "sage", "accra", "acca", "cima", "cpa", "cfa", "frm", "valuation", "fp&a", "credit analysis", "credit risk", "lending", "loan recovery", "collections"]],
  ["risk-compliance", ["risk management", "compliance", "aml", "kyc", "anti-money laundering", "fraud", "fraud detection", "regulatory compliance", "governance", "internal controls", "credit risk", "operational risk", "market risk", "data protection", "pci dss", "central bank", "cbn", "cbk", "sarb", "bank of ghana", "bceao", "cobac", "fsc", "fca", "ifrs 9", "basel", "stress testing"]],
  ["payments-fintech", ["payments", "payment systems", "mobile money", "m-pesa", "momo", "card payments", "pos", "payment gateway", "payment processing", "settlement", "reconciliation", "remittances", "cross-border payments", "agent banking", "agency banking", "lending", "microfinance", "bnpl", "digital lending", "fintech", "open banking", "banking", "nibss", "switching", "interoperability", "swift", "iso 20022", "issuing", "acquiring"]],
  ["hr-people", ["human resources", "hr management", "recruitment", "talent acquisition", "payroll administration", "performance management", "employee relations", "learning and development", "hris", "workday", "sap hr", "orange hr", "compensation and benefits", "organisational development", "organizational development", "labour law", "labor law", "employee engagement", "onboarding"]],
  ["legal", ["legal", "contract law", "commercial law", "corporate law", "litigation", "legal research", "drafting contracts", "intellectual property", "regulatory affairs", "company secretarial", "governance"]],
  // domain: health, agritech, logistics, education
  ["healthcare", ["clinical", "nursing", "pharmacy", "public health", "epidemiology", "health informatics", "medical", "laboratory", "biotech", "genomics", "diagnostics", "telemedicine", "patient care", "community health", "chws", "community health workers", "nhif", "sha"]],
  ["agriculture", ["agronomy", "agriculture", "agribusiness", "crop", "farming", "livestock", "irrigation", "soil", "extension services", "precision agriculture", "cold chain", "crop yield"]],
  ["logistics", ["logistics", "supply chain", "warehouse", "fleet management", "inventory management", "procurement", "distribution", "last mile", "last mile delivery", "freight", "customs", "imports", "exports", "transport", "dispatch", "routing", "3pl"]],
  ["education", ["teaching", "curriculum", "instructional design", "facilitation", "lms", "moodle", "e-learning", "elearning", "tutoring", "coaching", "mentorship", "education technology", "stem"]],
  ["sales", ["sales", "business development", "b2b sales", "b2c sales", "account management", "key account", "negotiation", "pipeline management", "lead generation", "crm hygiene", "field sales", "territory", "merchant acquisition", "relationship management", "salesforce", "hubspot crm", "closing", "prospecting", "outbound", "inbound"]],
];

const RULES = SKILLS.map(([canonical, words]) => {
  const alts = [...new Set(words.map((w) => w.trim()))].sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"));
  // No "g" flag: a global RegExp keeps lastIndex between calls, which makes .test() skip matches.
  return [canonical, new RegExp(`(?<![\\p{L}\\p{N}])(${alts.join("|")})(?![\\p{L}\\p{N}])`, "iu")];
});

/** @returns {string[]} canonical skills named in the text, in rule order (most specific categories first). */
export function extractSkills(text, { max = 30 } = {}) {
  const hay = String(text ?? "").replace(/<[^>]+>/g, " ").replace(/(\w)-(\w)/g, "$1 $2").replace(/\s+/g, " ");
  const out = [];
  for (const [name, re] of RULES) {
    if (re.test(hay)) out.push(name);
    if (out.length >= max) break;
  }
  return out;
}

/** Overlap between what a person offers and what a posting asks. Case-insensitive; matches canonical names or raw words. */
export function matchSkills(offered, wanted) {
  const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/\.js$/, "").replace(/\s+/g, " ");
  const offer = new Set((offered ?? []).map(norm));
  const canon = new Map();
  for (const [name, words] of SKILLS) for (const w of [name, ...words]) canon.set(norm(w), name);
  const offerCanon = new Set([...offer].map((w) => canon.get(w) ?? w));
  const hit = [];
  const missing = [];
  for (const w of wanted ?? []) {
    const key = norm(w);
    const c = canon.get(key) ?? key;
    (offerCanon.has(c) || offer.has(key) ? hit : missing).push(w);
  }
  const total = (wanted ?? []).length || 1;
  return { matched: hit, missing, score: Math.round((hit.length / total) * 100) };
}
