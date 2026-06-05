export const TOTAL_QUESTIONS = 15;

export type InterviewLanguage = "english" | "hindi" | "hinglish";

// Profile areas to cover across the interview.
// Each area is a direct, simple thing to ask about.
const PROFILE_AREAS = [
  "what subjects or activities the student genuinely enjoys or finds interesting",
  "what the student dislikes or finds boring — in school or everyday life",
  "whether the student prefers working alone or with other people",
  "how the student likes to learn — by reading, watching, doing, experimenting, or being taught",
  "what kind of problems the student enjoys solving — hands-on, creative, analytical, or people-related",
  "how the student handles pressure or stressful situations",
  "what truly motivates the student — recognition, impact, learning something new, helping others, or something else",
  "the student's natural strengths — things they pick up quickly or do better than most people",
  "how important financial security is versus doing work they find meaningful",
  "whether the student prefers a stable routine or variety and change in daily work",
  "what the student wants their life to look like 5-10 years from now",
  "any real constraints the student faces — family expectations, financial pressure, location, or responsibilities",
  "careers or fields that have caught the student's attention, even briefly",
  "the kind of environment the student feels most comfortable in — indoors, outdoors, fast-paced, calm, structured, flexible",
  "whether the student cares about making a visible social impact through their career",
];

export interface QAPair {
  question: string;
  answer: string;
}

export interface InterviewContext {
  stage: string;
  stream?: string | null;
  subjects?: string[];
  graduationDegree?: string | null;
  history: QAPair[];
  questionNo: number;
  language: InterviewLanguage;
}

function stageLabel(stage: string): string {
  const map: Record<string, string> = {
    below_10th: "currently studying below Class 10",
    "10th_passed": "has completed Class 10 (SSC / Secondary School)",
    "12th_passed": "has completed Class 12 (HSC / Higher Secondary)",
    graduation: "is at the graduation level",
  };
  return map[stage] ?? stage;
}

function languageInstruction(language: InterviewLanguage): string {
  switch (language) {
    case "hindi":
      return `LANGUAGE RULE (sabse zaroori rule):
सभी प्रश्न सरल, रोज़मर्रा की हिंदी में पूछें — जैसे कोई दोस्त बात करता हो।
हमेशा "आप" का उपयोग करें — "तू", "तेरा", "तुम" कभी नहीं।
मुश्किल शब्द न इस्तेमाल करें। प्रश्न छोटे और सीधे रखें।`;

    case "hinglish":
      return `LANGUAGE RULE (most important rule):
Ask in natural Hinglish — exactly how young Indians speak to each other in real life.
Always use "aap" — never "tu", "teri", "tujhe", "tera".
Keep it casual, short, and easy — like a friendly chat, not a formal interview.
Examples of the right tone:
- "Aapko kaunse subjects genuinely interesting lagte hain?"
- "Akele kaam karna pasand hai ya team ke saath?"
- "Pressure mein aap generally kaisa feel karte hain?"
The student may answer in any language — that is completely fine.`;

    default:
      return `LANGUAGE RULE: Ask in clear, simple, everyday English — like a friendly conversation. The student may answer in any language — that is fine.`;
  }
}

function buildPrompt(ctx: InterviewContext): string {
  const { stage, stream, subjects, graduationDegree, history, questionNo, language } = ctx;

  let profile = `Academic stage: ${stageLabel(stage)}`;
  if (stream) profile += `\nStream: ${stream}`;
  if (subjects && subjects.length > 0) profile += `\nSubjects: ${subjects.join(", ")}`;
  if (graduationDegree) profile += `\nDegree: ${graduationDegree}`;

  let historyBlock = "";
  if (history.length > 0) {
    historyBlock = "\n\nCONVERSATION SO FAR:\n";
    history.forEach((qa, i) => {
      historyBlock += `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}\n\n`;
    });
  }

  const areaIndex = (questionNo - 1) % PROFILE_AREAS.length;
  const suggestedArea = PROFILE_AREAS[areaIndex];

  let taskInstruction: string;
  if (questionNo === 1) {
    taskInstruction = `This is the opening question. Make it warm and simple — something that immediately makes the student feel comfortable talking. Tie it naturally to their academic background. Do NOT use "tell me about yourself."`;
  } else if (questionNo === TOTAL_QUESTIONS) {
    taskInstruction = `This is the last question. Ask something simple and forward-looking — what does the student hope their life will look like in the future? Keep it short and easy to answer.`;
  } else {
    taskInstruction = `Ask about: "${suggestedArea}".
Check the conversation history — if this area was already clearly covered, pick the nearest uncovered area from the profile list.
Ask the simplest, most direct version of the question. No need to be indirect or clever.`;
  }

  return `You are having a casual, friendly chat with an Indian student to understand them better for career guidance.

Your job is NOT to test the student. Your job is to understand them — their interests, personality, strengths, and goals — so that good career options can be suggested to them later.

STUDENT PROFILE:
${profile}
${historyBlock}
${languageInstruction(language)}

YOUR STYLE:
- Sound like a friendly, curious person — not a counsellor or examiner
- Ask short, simple, direct questions
- Use everyday words only — no jargon, no complex phrasing
- One question at a time — never combine two questions
- Do NOT begin with "That's great", "Interesting", "Wonderful", "Bahut achha", or any filler affirmation
- Do NOT repeat or rephrase a question already asked
- Do NOT make the student feel like they are being tested or evaluated

WHAT TO ASK NOW:
${taskInstruction}

OUTPUT RULES:
- Return ONLY the question — nothing else
- Maximum 2 sentences — shorter is better
- Must be a complete sentence — do not cut off mid-way
- No numbering, no label, no prefix`;
}

// ── aicredits.in OpenAI-compatible endpoint ───────────────────
const MODEL = "google/gemini-2.5-flash";
const BASE_URL = "https://api.aicredits.in/v1";

interface LLMCallError extends Error {
  status: number;
}

function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY environment variable is not set");
  return key;
}

async function callAI(
  prompt: string,
  opts: { json?: boolean; maxTokens: number },
): Promise<string> {
  const body: Record<string, unknown> = {
    model: MODEL,
    messages: [{ role: "user", content: prompt }],
    max_tokens: opts.maxTokens,
  };
  if (opts.json) body.response_format = { type: "json_object" };

  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getApiKey()}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const err = new Error(
      `AI request failed (${res.status}): ${text.slice(0, 300)}`,
    ) as LLMCallError;
    err.status = res.status;
    throw err;
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim().length === 0) {
    throw new Error("AI returned an empty response");
  }
  return content.trim();
}

function isQuotaError(err: unknown): boolean {
  if (err && typeof err === "object" && "status" in err) {
    return (err as { status: number }).status === 429;
  }
  return false;
}

export class QuotaExceededError extends Error {
  constructor() {
    super("AI quota exceeded. Please try again in a few hours.");
    this.name = "QuotaExceededError";
  }
}

export async function generateQuestion(ctx: InterviewContext): Promise<string> {
  const prompt = buildPrompt(ctx);
  const MAX_ATTEMPTS = 3;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { maxTokens: 512 });
      const cleaned = raw.replace(/^["'""\u201c\u201d]|["'""\u201c\u201d]$/g, "").trim();
      if (cleaned.length > 10) return cleaned;
      throw new Error("AI returned an empty or too-short response");
    } catch (err) {
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt === MAX_ATTEMPTS - 1) throw err;
      await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
    }
  }

  throw new QuotaExceededError();
}

// ─────────────────────────────────────────────────────────────
// MCQ QUESTION GENERATION
// ─────────────────────────────────────────────────────────────

export interface MCQOption {
  id: string;
  text: string;
}

export interface MCQQuestion {
  questionText: string;
  options: MCQOption[];
  selectionMode: "single" | "multiple";
}

function buildMCQPrompt(ctx: InterviewContext): string {
  const { stage, stream, subjects, graduationDegree, history, questionNo, language } = ctx;

  let profile = `Academic stage: ${stageLabel(stage)}`;
  if (stream) profile += `\nStream: ${stream}`;
  if (subjects && subjects.length > 0) profile += `\nSubjects: ${subjects.join(", ")}`;
  if (graduationDegree) profile += `\nDegree: ${graduationDegree}`;

  let historyBlock = "";
  if (history.length > 0) {
    historyBlock = "\n\nCONVERSATION SO FAR:\n";
    history.forEach((qa, i) => {
      historyBlock += `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}\n\n`;
    });
  }

  const areaIndex = (questionNo - 1) % PROFILE_AREAS.length;
  const suggestedArea = PROFILE_AREAS[areaIndex];

  let taskInstruction: string;
  if (questionNo === 1) {
    taskInstruction = `Opening question — make it warm and easy. Tie it to their academic background. Do NOT say "tell me about yourself."`;
  } else if (questionNo === TOTAL_QUESTIONS) {
    taskInstruction = `Final question — ask something simple and forward-looking about what life they hope for in the future.`;
  } else {
    taskInstruction = `Ask about: "${suggestedArea}". If this area was already covered in history, pick the nearest uncovered area. Ask the simplest, most direct version.`;
  }

  const langRule = languageInstruction(language);

  return `You are conducting a friendly career discovery chat with an Indian student.
Generate the next question as a short, friendly MCQ.

STUDENT PROFILE:
${profile}
${historyBlock}
${langRule}

YOUR STYLE:
- Sound like a curious friend, not a counsellor or examiner
- Keep the question SHORT — max 2 short sentences
- Use everyday words only
- Do NOT start with filler like "That's great", "Interesting", "Bahut achha"
- Do NOT repeat any question already asked

WHAT TO ASK NOW:
${taskInstruction}

OPTION RULES:
- Generate between 2 and 6 options depending on what makes sense for this question
- Each option must be SHORT — ideally 2 to 7 words, max 10 words
- Options must be clearly distinct from each other
- No overlapping or redundant options
- If the question asks about a preference where only one can truly apply, use "single"
- If the question asks about something where multiple things can apply at once (e.g. interests, subjects, strengths), use "multiple"
- Use option ids: "a", "b", "c", "d", "e", "f"

OUTPUT: Return ONLY a JSON object, no markdown, no explanation:
{
  "questionText": "short friendly question here",
  "options": [
    {"id": "a", "text": "option text"},
    {"id": "b", "text": "option text"}
  ],
  "selectionMode": "single" or "multiple"
}`;
}

function validateMCQ(parsed: unknown): MCQQuestion {
  if (!parsed || typeof parsed !== "object") throw new Error("MCQ: not an object");
  const p = parsed as Record<string, unknown>;

  if (typeof p.questionText !== "string" || p.questionText.trim().length < 5)
    throw new Error("MCQ: missing questionText");

  if (!Array.isArray(p.options) || p.options.length < 2 || p.options.length > 6)
    throw new Error("MCQ: options must be 2-6");

  for (const opt of p.options) {
    if (!opt || typeof opt !== "object") throw new Error("MCQ: invalid option");
    const o = opt as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.text !== "string" || o.text.trim().length === 0)
      throw new Error("MCQ: option missing id or text");
  }

  if (p.selectionMode !== "single" && p.selectionMode !== "multiple")
    throw new Error("MCQ: invalid selectionMode");

  return {
    questionText: (p.questionText as string).trim(),
    options: (p.options as Array<{ id: string; text: string }>).map((o) => ({
      id: o.id,
      text: o.text.trim(),
    })),
    selectionMode: p.selectionMode as "single" | "multiple",
  };
}

export async function generateMCQQuestion(ctx: InterviewContext): Promise<MCQQuestion> {
  const prompt = buildMCQPrompt(ctx);
  const MAX_ATTEMPTS = 3;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 2048 });
      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();
      const parsed = JSON.parse(cleaned);
      return validateMCQ(parsed);
    } catch (err) {
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt === MAX_ATTEMPTS - 1) throw err;
      await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
    }
  }

  throw new QuotaExceededError();
}

// ─────────────────────────────────────────────────────────────
// STUDENT PROFILE GENERATION
// ─────────────────────────────────────────────────────────────

export interface StudentProfileData {
  narrativeSummary: string;
  interests: string[];
  strengths: string[];
  dislikes: string[];
  learningStyle: string;
  workingStyle: string;
  peopleVsSystems: string;
  creativityVsLogic: string;
  stabilityVsFreedom: string;
  financialMindset: string;
  studyPatience: string;
  pressureHandling: string;
  motivations: string[];
  futureGoals: string;
  constraints: string[];
  personalityNotes: string[];
  careerAvoidance: string[];
  confidenceScore: number;
}

export async function generateStudentProfile(params: {
  stage: string;
  stream?: string | null;
  subjects?: string[];
  graduationDegree?: string | null;
  qa: QAPair[];
}): Promise<StudentProfileData> {
  let background = `Academic stage: ${stageLabel(params.stage)}`;
  if (params.stream) background += `\nStream: ${params.stream}`;
  if (params.subjects?.length) background += `\nSubjects: ${params.subjects.join(", ")}`;
  if (params.graduationDegree) background += `\nDegree: ${params.graduationDegree}`;

  const qaBlock = params.qa
    .map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`)
    .join("\n\n");

  const prompt = `You are analyzing a completed career discovery interview with an Indian student.
Create a detailed, honest student profile based only on what the student actually said.
Do not invent traits — only extract what is genuinely evident from their answers.

STUDENT BACKGROUND:
${background}

FULL INTERVIEW:
${qaBlock}

Generate a JSON object with exactly these fields:

{
  "narrativeSummary": "3–4 rich paragraphs in warm third-person. Cover: who this student is, their academic background, personality, what drives them, what they struggle with, and the life they want. This is the most important field — be specific, not generic.",

  "interests": ["5–10 specific interests clearly expressed or strongly implied in their answers"],
  "strengths": ["4–8 genuine strengths — observed from how they answered AND what they said"],
  "dislikes": ["3–6 things they clearly dislike, avoid, or find draining"],

  "learningStyle": "exactly one of: hands-on | reading | watching | experimenting | being-taught | mixed",
  "workingStyle": "exactly one of: solo | team | mixed",
  "peopleVsSystems": "exactly one of: people | systems | both",
  "creativityVsLogic": "exactly one of: creative | logical | balanced",
  "stabilityVsFreedom": "exactly one of: stability | freedom | balanced",
  "financialMindset": "exactly one of: security-first | growth-first | impact-first | balanced",
  "studyPatience": "exactly one of: low | medium | high",
  "pressureHandling": "exactly one of: calm | avoidant | adaptive | struggles",

  "motivations": ["3–6 things that genuinely motivate this student, extracted from answers"],
  "futureGoals": "1–3 sentences on what life they want in 5–10 years",
  "constraints": ["real constraints mentioned: family pressure, finances, location, responsibilities — empty array if none mentioned"],

  "personalityNotes": ["3–5 specific behavioural or personality observations from the interview"],
  "careerAvoidance": ["fields or types of work they explicitly dislike or seem clearly unsuited for — empty array if none"],

  "confidenceScore": a number 0–100 — how clearly and honestly the student expressed themselves (85–100: very clear and self-aware; 60–84: reasonably clear; 40–59: somewhat vague; below 40: very unclear or evasive answers)
}

Return ONLY the JSON object. No explanation. No markdown. No code block wrapper.`;

  const MAX_ATTEMPTS = 3;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 4096 });
      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();

      const parsed = JSON.parse(cleaned) as StudentProfileData;
      if (!parsed.narrativeSummary || !Array.isArray(parsed.interests)) {
        throw new Error("AI returned incomplete profile JSON");
      }
      return parsed;
    } catch (err) {
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt === MAX_ATTEMPTS - 1) throw err;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }

  throw new QuotaExceededError();
}

// ─────────────────────────────────────────────────────────────
// CAREER RECOMMENDATION GENERATION
// ─────────────────────────────────────────────────────────────

export interface CareerCardData {
  careerName: string;
  whatItIs: string;
  whoItSuits: string;
  dailyLife: string;
  salaryRange: string;
  pathToAchieve: string;
  competitionLevel: string; // low | moderate | high | very high
  requiredSkills: string[];
  growthScope: string;
  workLifeBalance: string;
  jobSecurity: string;
  preparationCost: string;
  timeInvestment: string;
  workEnvironment: string;
  aiAutomationImpact: string;
  backupOptions: string[];
  recommendationRating: number; // 1–7
}

export interface RecCategoryData {
  name: string;
  description: string;
  cards: CareerCardData[];
}

export interface RecModeData {
  summary: string;
  categories: RecCategoryData[];
}

/** Saved student profile fields needed to generate recommendations. */
export interface ProfileForRec {
  stage: string;
  stream?: string | null;
  subjects?: string[];
  graduationDegree?: string | null;
  narrativeSummary?: string | null;
  interests: string[];
  strengths: string[];
  dislikes: string[];
  learningStyle?: string | null;
  workingStyle?: string | null;
  peopleVsSystems?: string | null;
  creativityVsLogic?: string | null;
  stabilityVsFreedom?: string | null;
  financialMindset?: string | null;
  studyPatience?: string | null;
  pressureHandling?: string | null;
  motivations: string[];
  futureGoals?: string | null;
  constraints: string[];
  personalityNotes: string[];
  careerAvoidance: string[];
}

const REC_MODE_DEFS: Record<number, { title: string; brief: string; ratingHint: string }> = {
  1: {
    title: "Best for you",
    brief:
      "the careers that fit this student BEST overall — the strongest alignment between their personality, interests, strengths, goals, and what is realistically achievable from their current stage",
    ratingHint: "These are the top fits — most cards should be rated 5–7.",
  },
  2: {
    title: "2nd best for you",
    brief:
      "strong alternative careers that fit well but are a slightly less perfect match than the best group — solid options the student should seriously consider",
    ratingHint: "Solid fits — most cards rated 4–6.",
  },
  3: {
    title: "3rd best for you",
    brief:
      "worth-considering and backup careers — decent fits or safety options that broaden the student's choices",
    ratingHint: "Reasonable fits / backups — most cards rated 3–5.",
  },
};

/** Stage- and stream-specific eligibility rules the model MUST respect. */
function eligibilityRules(
  stage: string,
  stream?: string | null,
  subjects?: string[],
  graduationDegree?: string | null,
): string {
  switch (stage) {
    case "below_10th":
      return `The student is still studying BELOW Class 10 and has NOT chosen a stream yet. Every major field is still open to them.
- Frame each career's path starting from "which stream to choose after Class 10".
- Do NOT exclude any career based on stream — they have not chosen one yet.
- Do NOT recommend careers as if the student has already completed Class 12 or graduation. The path must always begin from their current class.`;
    case "10th_passed":
      return `The student has PASSED Class 10 and is about to choose a stream. All major fields are still open.
- Frame each career's path starting from the stream and subjects they should pick now after Class 10.
- Do NOT exclude careers based on stream (not chosen yet).
- The path must begin from stream selection — never assume Class 12 or a degree is already done.`;
    case "12th_passed":
      return `The student has COMPLETED Class 12 with stream "${stream ?? "unspecified"}"${
        subjects?.length ? ` and subjects: ${subjects.join(", ")}` : ""
      }.
HARD ELIGIBILITY RULES — you MUST respect these. Never recommend a career the student is now ineligible for:
- Commerce students: do NOT recommend MBBS/medical, or engineering that requires PCM. Valid: CA, CS, CMA, CFA, finance, economics, business, management, law, design, civil services, data/analytics via BCA/BSc.
- Science (PCM) students: valid are engineering, technology, architecture, data science, pure sciences, and broadly accessible fields. Pure MBBS/medical is NOT valid unless they also studied Biology.
- Science (PCB) students: valid are medical, life sciences, biotech, pharmacy, psychology, nutrition, and broadly accessible fields. Core engineering needing maths is NOT valid.
- Arts/Humanities students: valid are law, civil services, design, journalism, psychology, social work, languages, humanities, management. Do NOT recommend engineering or medical.
- The "pathToAchieve" must start from "just finished Class 12".`;
    case "graduation":
      return `The student is at GRADUATION level. Their degree: "${graduationDegree ?? "unspecified"}".
- Match careers using this degree. Recommend careers that build on it, sensible pivots from it, and broadly accessible paths (civil services, management, public sector).
- Do NOT recommend careers that require a completely different undergraduate degree the student does not have (e.g. do not recommend "Doctor" to a B.Com graduate).
- The "pathToAchieve" must start from their current degree.`;
    default:
      return `Recommend stage-appropriate careers. The path for every career MUST start from where the student currently is.`;
  }
}

function buildProfileBlock(p: ProfileForRec): string {
  return [
    `Academic stage: ${stageLabel(p.stage)}`,
    p.stream ? `Stream: ${p.stream}` : "",
    p.subjects?.length ? `Subjects: ${p.subjects.join(", ")}` : "",
    p.graduationDegree ? `Degree: ${p.graduationDegree}` : "",
    "",
    p.narrativeSummary ? `Summary: ${p.narrativeSummary}` : "",
    p.interests.length ? `Interests: ${p.interests.join(", ")}` : "",
    p.strengths.length ? `Strengths: ${p.strengths.join(", ")}` : "",
    p.dislikes.length ? `Dislikes: ${p.dislikes.join(", ")}` : "",
    p.learningStyle ? `Learning style: ${p.learningStyle}` : "",
    p.workingStyle ? `Working style: ${p.workingStyle}` : "",
    p.peopleVsSystems ? `People vs systems: ${p.peopleVsSystems}` : "",
    p.creativityVsLogic ? `Creativity vs logic: ${p.creativityVsLogic}` : "",
    p.stabilityVsFreedom ? `Stability vs freedom: ${p.stabilityVsFreedom}` : "",
    p.financialMindset ? `Financial mindset: ${p.financialMindset}` : "",
    p.studyPatience ? `Study patience: ${p.studyPatience}` : "",
    p.pressureHandling ? `Under pressure: ${p.pressureHandling}` : "",
    p.motivations.length ? `Motivations: ${p.motivations.join(", ")}` : "",
    p.futureGoals ? `Future goals: ${p.futureGoals}` : "",
    p.constraints.length ? `Constraints: ${p.constraints.join(", ")}` : "",
    p.personalityNotes.length ? `Personality notes: ${p.personalityNotes.join("; ")}` : "",
    p.careerAvoidance.length ? `Wants to avoid: ${p.careerAvoidance.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Whether a category name refers to government / public-sector careers. */
export function isGovernmentCategory(name: string): boolean {
  return /government|public sector|civil service|govt/i.test(name);
}

function nonEmpty(s: unknown): s is string {
  return typeof s === "string" && s.trim().length > 0;
}

function validateRecMode(m: RecModeData): void {
  if (!m || !Array.isArray(m.categories) || m.categories.length === 0) {
    throw new Error("Invalid recommendation: no categories");
  }

  // MANDATORY: every mode must carry a government / public-sector category.
  if (!m.categories.some((c) => nonEmpty(c.name) && isGovernmentCategory(c.name))) {
    throw new Error("Invalid recommendation: missing Government Career Options category");
  }

  let totalCards = 0;
  for (const c of m.categories) {
    if (!nonEmpty(c.name) || !Array.isArray(c.cards) || c.cards.length === 0) {
      throw new Error("Invalid recommendation: category missing name or cards");
    }
    for (const card of c.cards) {
      totalCards++;
      if (
        !nonEmpty(card.careerName) ||
        !nonEmpty(card.whatItIs) ||
        !nonEmpty(card.whoItSuits) ||
        !nonEmpty(card.pathToAchieve) ||
        typeof card.recommendationRating !== "number" ||
        Number.isNaN(card.recommendationRating)
      ) {
        throw new Error("Invalid recommendation: incomplete career card");
      }
    }
  }

  if (totalCards === 0) {
    throw new Error("Invalid recommendation: no career cards");
  }
}

/**
 * Generate ONE recommendation mode (Best / 2nd best / 3rd best) for a student.
 * Eligibility-first, then fit. Always includes a "Government Career Options" category.
 * Tries each model in MODELS; retries once per model on invalid JSON output.
 */
export async function generateRecommendationMode(params: {
  profile: ProfileForRec;
  rank: number;
  excludeCareers: string[];
}): Promise<RecModeData> {
  const mode = REC_MODE_DEFS[params.rank] ?? REC_MODE_DEFS[1];
  const p = params.profile;

  const excludeBlock = params.excludeCareers.length
    ? `\n\nALREADY RECOMMENDED in higher-ranked groups — DO NOT repeat any of these, choose different careers:\n${params.excludeCareers.join(", ")}`
    : "";

  const prompt = `You are an expert Indian career counsellor creating career recommendations for a student.

STUDENT PROFILE:
${buildProfileBlock(p)}

ELIGIBILITY RULES (most important — never break these):
${eligibilityRules(p.stage, p.stream, p.subjects, p.graduationDegree)}
${excludeBlock}

YOUR TASK:
Generate the "${mode.title}" group of careers — ${mode.brief}.
Rank careers by ELIGIBILITY FIRST (only careers truly achievable from this student's stage and stream), then by FIT with their profile.
${mode.ratingHint}

Group the careers into 2–4 categories that YOU decide based on the careers themselves (e.g. "Engineering & Technology", "Creative & Design", "Business & Finance"). Do NOT use fixed categories — let the careers define the grouping.

MANDATORY: Exactly one category MUST be named "Government Career Options", containing 1–2 realistic government/public-sector careers that are eligible for this student (e.g. civil services, PSU roles, defence, banking, railways, teaching) — only ones that genuinely fit this student's stage and stream.

Each category should have 1–3 career cards. Aim for 4–7 total career cards across the whole group.

Return a JSON object with EXACTLY this structure:
{
  "summary": "1–2 sentences explaining why this group of careers fits the student",
  "categories": [
    {
      "name": "category name",
      "description": "1 sentence on why this category fits the student",
      "cards": [
        {
          "careerName": "specific career name",
          "whatItIs": "2–3 sentence plain description",
          "whoItSuits": "1–2 sentences on who this career suits",
          "dailyLife": "what a typical day looks like, 1–2 sentences",
          "salaryRange": "realistic Indian salary range, e.g. ₹4L–₹25L/year with experience",
          "pathToAchieve": "concrete steps from the student's CURRENT stage to this career",
          "competitionLevel": "exactly one of: low | moderate | high | very high",
          "requiredSkills": ["3–6 key skills"],
          "growthScope": "1–2 sentences on long-term growth potential",
          "workLifeBalance": "short phrase, e.g. good | demanding | flexible | moderate",
          "jobSecurity": "short phrase, e.g. high | moderate | low",
          "preparationCost": "e.g. Low — free online resources | High — ₹15–30L college fees",
          "timeInvestment": "e.g. 4 years study + 1–2 years to establish",
          "workEnvironment": "short phrase, e.g. office | remote | field | studio | mixed",
          "aiAutomationImpact": "1 sentence on how AI/automation affects this career",
          "backupOptions": ["2–4 related fallback careers"],
          "recommendationRating": a number from 1 to 7 (1 = weak fit, 7 = exceptional fit)
        }
      ]
    }
  ]
}

Return ONLY the JSON object. No explanation, no markdown, no code block wrapper.`;

  const MAX_ATTEMPTS = 3;
  let lastErr: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const raw = await callAI(prompt, { json: true, maxTokens: 16384 });
      const cleaned = raw
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/```\s*$/, "")
        .trim();

      const parsed = JSON.parse(cleaned) as RecModeData;
      validateRecMode(parsed);
      console.log(`[recGen] Success on attempt ${attempt + 1}`);
      return parsed;
    } catch (err) {
      const status =
        err && typeof err === "object" && "status" in err
          ? (err as { status: number }).status
          : "?";
      const msg = err instanceof Error ? err.message.slice(0, 200) : String(err);
      console.error(`[recGen] Attempt ${attempt + 1} failed — status:${status} — ${msg}`);
      lastErr = err;
      if (isQuotaError(err)) throw new QuotaExceededError();
      if (attempt < MAX_ATTEMPTS - 1) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("Recommendation generation failed");
}
