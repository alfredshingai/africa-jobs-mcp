import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRole, normalizeEmploymentType, isOpenApplication, familyOfRole } from "../lib/roles.mjs";
import { parseSalary, salaryFromText, meetsMinimum } from "../lib/salary.mjs";
import { extractSkills, matchSkills } from "../lib/skills.mjs";

// Level comes from the title; a role with no seniority word is "mid" (the search filter treats mid as
// unspecified), which is why the column below never says null for a classified role.
test("role families from real titles", () => {
  const cases = [
    ["Senior DevSecOps Engineer", "security", "senior", true],
    ["Business Relationship Manager (Edo)", "sales", "manager", false],
    ["Legal Counsel", "risk-compliance", "mid", false],
    ["System Administrator", "devops", "mid", true],
    ["Phone Support Agent", "customer-support", "mid", false],
    ["Senior Tech Talent Partner", "hr", "senior", false],
    ["Fleet Manager - Supply Chain", "logistics", "manager", false],
    ["Senior General Accountant", "finance", "senior", false],
    ["Technical BI Lead", "data", "lead", true],
    ["Software Quality Engineer / Test Automation", "qa", "mid", true],
    ["Senior Solution Engineer", "technical-sales", "senior", true],
    ["Forward Deployed Engineer (FDE)", "technical-sales", "mid", true],
    ["Chief Technology Officer", "software-engineering", "executive", true],
    ["Graduate Trainee", "other", "intern", false],
    ["Intern, Software Engineering", "software-engineering", "intern", true],
    ["Machine Learning Engineer", "ai-ml", "mid", true],
    ["Product Manager, Cards", "product", "manager", true],
    ["UX Designer", "design", "mid", true],
    ["Financial Adviser: Relationship Banking", "relationship-management", "mid", false],
    ["Stock Controller", "logistics", "mid", false],
    ["Electrical Engineer, Solar", "hardware-engineering", "mid", true],
    ["IT Support Officer", "it-support", "mid", true],
    ["Data Engineering Lead", "data", "lead", true],
    ["Sales Executive", "sales", "mid", false],
    ["Operations Officer", "operations", "mid", false],
    ["Relationship Manager, Retail Banking", "relationship-management", "manager", false],
  ];
  for (const [title, family, level, tech] of cases) {
    const r = classifyRole(title);
    assert.equal(r.family, family, `${title} -> ${r.family}`);
    assert.equal(r.level, level, `${title} level -> ${r.level}`);
    assert.equal(r.tech, tech, `${title} tech`);
  }
  assert.equal(classifyRole("Manager").level, "manager");
  assert.equal(classifyRole("Intern").level, "intern");
});

test("outside the industry, technical names the subject, not information technology", () => {
  const cases = [
    ["Technical Advisor, Malaria", "other", false],
    ["Community Technical Advisor -- HIV", "other", false],
    ["Senior Technical Advisor, HIV/AIDS", "other", false],
    ["Senior Wash Infrastructure Engineer", "other", false],
    ["Sanitation Service Delivery - Behavior Change Specialist", "operations", false],
    ["Technical Advisor, Digital Health", "data", true],
    ["Technical Advisor, Health Information Systems", "technical-sales", true],
    ["Data Officer", "data", true],
    ["Information Management Officer", "data", true],
    ["Monitoring & Evaluation Officer", "data", true],
    ["MEAL Officer", "data", true],
    ["Associate Director, AI Solutions and Adoption", "ai-ml", true],
    ["ICT Officer", "it-support", true],
    ["Regional Technical Officer, TB services", "administration", false],
    ["Program Officer, Data Use", "administration", false],
    ["Software Engineer", "software-engineering", true],
    ["Senior Solution Engineer", "technical-sales", true],
  ];
  for (const [title, family, tech] of cases) {
    const r = classifyRole(title);
    assert.equal(r.family, family, `${title} -> ${r.family}`);
    assert.equal(r.tech, tech, `${title} tech`);
  }
});

test("analysts belong to their subject, not to data, unless nothing more specific is said", () => {
  const cases = [
    ["Finance Analyst", "finance", false],
    ["Chief Financial Analyst", "finance", false],
    ["Accounts Payable Analyst", "finance", false],
    ["Payroll Systems Analyst", "finance", false],
    ["Credit Admin Analyst", "risk-compliance", false],
    ["Senior Risk Analyst (Portfolio Risk)", "risk-compliance", false],
    ["Portfolio Analyst", "risk-compliance", false],
    ["Verification Analyst", "risk-compliance", false],
    ["Logistics Analyst, Rwanda", "logistics", false],
    ["Growth Analyst (Oyo State)", "marketing", false],
    ["HR Systems Analyst", "hr", false],
    ["Channel Analyst - Investor Services", "relationship-management", false],
    ["Head of Collections - Strategy, Analytics & Innovation", "executive", false],
    ["Incident Response Analyst", "security", true],
    ["Observability Specialist", "devops", true],
    ["Systems Analyst", "data", true],
    ["Team Lead, Decision Science", "data", true],
    ["Analytics Engineer", "data", true],
    ["Senior Commercial Analytics Manager", "data", true],
    ["Business Analyst", "data", true],
    ["Data Analyst", "data", true],
    ["Regional Safety & Security Director", "other", false],
    ["Humanitarian Access & Security Manager", "other", false],
    ["Graduate: Process Engineering", "operations", false],
    ["DC Project Engineer", "operations", false],
    ["Engineering Director: Fulfilment", "operations", false],
    ["Senior IT IAM Engineer", "software-engineering", true],
    ["Product Engineer", "software-engineering", true],
    ["Area Sales Manager Garissa (Two Years Renewable Contract)", "sales", false],
    ["Solar Engineer, Off-grid", "hardware-engineering", true],
    ["Renewable Energy Engineer", "hardware-engineering", true],
    ["Key Account Manager (Electronics)", "sales", false],
    ["Learning Experience Designer", "other", false],
    ["Senior Learning Experience Designer", "other", false],
    ["Senior Product Designer", "product", true],
    ["Fraud Risk Lead", "risk-compliance", false],
    ["Fraud Systems Engineer", "security", true],
  ];
  for (const [title, family, tech] of cases) {
    const r = classifyRole(title);
    assert.equal(r.family, family, `${title} -> ${r.family}`);
    assert.equal(r.tech, tech, `${title} tech`);
  }
  for (const t of ["Zipline Africa Talent Community", "Want to be a Mama Money Agent?", "Join our Talent Pool"]) assert.equal(isOpenApplication(t), true, t);
  assert.equal(isOpenApplication("Talent Acquisition Specialist"), false);
});

test("the title decides before department hints", () => {
  assert.equal(classifyRole("POS Field Support Officer", { department: "Product Operations" }).family, "administration");
  assert.equal(classifyRole("Coordinator", { department: "Data Engineering" }).family, "data");
});

test("employment types and open applications", () => {
  assert.equal(normalizeEmploymentType("FullTime"), "full_time");
  assert.equal(normalizeEmploymentType("Permanent / Contract"), "full_time");
  assert.equal(normalizeEmploymentType("fulltime_permanent"), "full_time");
  assert.equal(normalizeEmploymentType("Internship"), "internship");
  assert.equal(normalizeEmploymentType("Part-time"), "part_time");
  assert.equal(normalizeEmploymentType("temporary"), "contract");
  assert.equal(normalizeEmploymentType("mid_level"), null);
  assert.equal(isOpenApplication("Future Opportunities at Mama Money"), true);
  assert.equal(isOpenApplication("I want to work at OfferZen sometime in the future!"), true);
  assert.equal(isOpenApplication("Software Engineer"), false);
  assert.equal(familyOfRole("data scientist"), "ai-ml");
  assert.equal(familyOfRole("swe"), "software-engineering");
  assert.equal(familyOfRole("nothing-known"), null);
});

test("salary from text, with currency and period", () => {
  const s = (t, ctx) => parseSalary({ text: t }, ctx);
  assert.deepEqual(pick(s("NGN 250,000 - 400,000 monthly")), { min: 250000, max: 400000, currency: "NGN", period: "month" });
  assert.deepEqual(pick(s("R25k – R40k per month", { country: "ZA" })), { min: 25000, max: 40000, currency: "ZAR", period: "month" });
  assert.deepEqual(pick(s("$60k – $80k/year")), { min: 60000, max: 80000, currency: "USD", period: "year" });
  assert.deepEqual(pick(s("KES 150K–250K gross monthly")), { min: 150000, max: 250000, currency: "KES", period: "month" });
  assert.deepEqual(pick(s("E£ 40,000/month")), { min: 40000, max: null, currency: "EGP", period: "month" });
  assert.equal(s("R500,000", { country: "NG" }), null, "R is not rand in a Nigerian posting");
  assert.equal(s("5 years of experience"), null);
  assert.equal(parseSalary({ min: 500, max: 700 }), null, "no currency, no salary");
});

test("salary period is inferred only when the figure is unambiguous, and flagged", () => {
  assert.equal(s("3,000,000 NGN").period, "year");
  assert.equal(s("3,000,000 NGN").period_inferred, true);
  assert.equal(s("R500,000", { country: "ZA" }).period, "year");
  assert.equal(s("R25,000", { country: "ZA" }).period, "month");
  assert.equal(s("NGN 250,000 monthly").period_inferred, false);
});

test("salaryFromText only reads sentences about money", () => {
  assert.equal(salaryFromText("We need 5 years of experience. Apply now."), null);
  assert.equal(salaryFromText("You will work 5 days a week with 3 teams."), null);
  const found = salaryFromText("We need 5 years of experience. Salary: N450,000 per month. Apply now.");
  assert.equal(found.min, 450000);
  assert.equal(found.currency, "NGN");
  assert.equal(salaryFromText("A gross annual salary of R600,000 plus benefits.", { country: "ZA" }).period, "year");
});

test("a figure is pay only when its currency sits next to it and the amount is plausible", () => {
  const none = [
    ["Ranked in 2024 by the Financial Times, processing billions of Naira in transactions monthly", { country: "NG" }],
    ["EGP 1B+ average daily traded value across 2025", { country: "EG" }],
    ["Drive monthly bulk deposit; a minimum of 250 million naira or more based on business needs", { country: "NG" }],
    ["Salary of 2 billion naira per annum", { country: "NG" }],
    ["Over 10 million customers in 2025 and growing monthly", { country: "NG" }],
  ];
  for (const [t, ctx] of none) assert.equal(salaryFromText(t, ctx), null, t);
  const wave = salaryFromText("For this role, depending on your level and location, we offer a salary of up to $185,800 USD, plus a generous equity package.");
  assert.deepEqual(pick(wave), { min: 185800, max: null, currency: "USD", period: "year" });
  assert.equal(wave.period_inferred, true);
  assert.deepEqual(pick(s("Earn 3 million naira per annum.")), { min: 3000000, max: null, currency: "NGN", period: "year" });
  assert.deepEqual(pick(s("Pay is 500,000 naira monthly.")), { min: 500000, max: null, currency: "NGN", period: "month" });
  assert.deepEqual(pick(s("We pay NGN 500,000 - 700,000 per month.")), { min: 500000, max: 700000, currency: "NGN", period: "month" });
});

test("meetsMinimum only compares like with like", () => {
  assert.equal(meetsMinimum(s("NGN 250,000 monthly"), 200000, { currency: "NGN" }), true);
  assert.equal(meetsMinimum(s("NGN 250,000 monthly"), 300000, { currency: "NGN" }), false);
  assert.equal(meetsMinimum(s("KES 250,000 monthly"), 200000, { currency: "NGN" }), null, "other currency is unknown, not a mismatch");
  assert.equal(meetsMinimum(null, 1, { currency: "NGN" }), null);
});

test("skills are extracted with letter boundaries and survive repeated calls", () => {
  const t = "Senior Backend Engineer with Python, Django, PostgreSQL, AWS, Docker and Kubernetes. Mobile money experience is a plus. You may join the architecture team.";
  const skills = extractSkills(t);
  for (const k of ["python", "sql", "aws", "docker", "kubernetes", "payments-fintech"]) assert.ok(skills.includes(k), k);
  assert.ok(!skills.includes("civil"), "architecture team is not civil engineering");
  assert.ok(!skills.includes("media-production"), "may is not Maya");
  assert.deepEqual(extractSkills("We need Python and AWS."), extractSkills("We need Python and AWS."));
  assert.deepEqual(extractSkills("manage fleet and last-mile delivery"), ["logistics"]);
  const m = matchSkills(["python", "django", "aws", "postgres"], ["python", "django", "kubernetes", "sql"]);
  assert.deepEqual(m.matched.sort(), ["django", "python", "sql"], "postgres satisfies sql through the canonical name");
  assert.deepEqual(m.missing, ["kubernetes"]);
  assert.equal(m.score, 75);
});

test("skills match as whole words only", () => {
  const s = extractSkills("Experience with SAP and git; Terraform on AWS. Taxation knowledge.");
  for (const k of ["sap", "git", "terraform", "aws", "finance-accounting"]) assert.ok(s.includes(k), k);
  const none = extractSkills("saplings, digital signage, taxationless, awsome, githubless");
  for (const k of ["sap", "git", "aws", "finance-accounting"]) assert.ok(!none.includes(k), `${k} must not match inside another word`);
  assert.equal(extractSkills(null).length, 0);
  assert.equal(extractSkills("python python PYTHON").length, 1);
  assert.ok(extractSkills("Node.js and React Native").join(",").includes("javascript"));
});

const pick = (s) => (s ? { min: s.min, max: s.max, currency: s.currency, period: s.period } : null);
const s = (t, ctx) => parseSalary({ text: t }, ctx);
