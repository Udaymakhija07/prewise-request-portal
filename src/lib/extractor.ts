import { ExtractedMetadataSchema } from './schemas';
import type { Category, ExtractedMetadata, Priority } from './types';

export interface StructuredExtractionOutput {
  title: string;
  description: string;
  estimatedCostUsd: number | null;
  dueDate: string | null;
  extractedMeta: ExtractedMetadata;
}

const SYSTEM_PROMPT = `You extract structured enterprise approval requests from raw unstructured notes.
Return strict JSON with keys:
- title (4-140 chars, concise action-oriented title)
- description (clean, structured prose >= 20 chars)
- estimatedCostUsd (number or null)
- dueDate (YYYY-MM-DD or null)
- extractedMeta: {
    summary (<= 220 chars),
    suggestedCategory: one of ["Access & Security", "Infrastructure", "Budget & Procurement", "Product & Engineering", "Operations"],
    suggestedPriority: one of ["Low", "Medium", "High", "Critical"],
    estimatedImpact (<= 160 chars),
    actionItems (array of 2-5 concise strings),
    tags (array of 2-5 lowercase single-word/hyphenated tags),
    confidence (0..1)
  }`;

/**
 * Extracts structured fields from unstructured notes.
 * Uses OpenAI or Gemini when an API key is configured, and falls back deterministically
 * to a local NLP/heuristic extractor so the workflow runs offline with zero external infra.
 */
export async function extractStructuredRequest(rawText: string): Promise<StructuredExtractionOutput> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
    try {
      const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openAiKey}` },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: rawText },
          ],
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (res.ok) {
        const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
        const parsed = parseLlmJson(json.choices?.[0]?.message?.content, 'openai');
        if (parsed) return parsed;
      }
    } catch {
      // Fall through cleanly to deterministic heuristic extractor
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${SYSTEM_PROMPT}\n\nInput:\n${rawText}` }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
          }),
          signal: AbortSignal.timeout(12_000),
        },
      );
      if (res.ok) {
        const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const parsed = parseLlmJson(json.candidates?.[0]?.content?.parts?.[0]?.text, 'gemini');
        if (parsed) return parsed;
      }
    } catch {
      // Fall through cleanly to deterministic heuristic extractor
    }
  }

  return heuristicExtract(rawText);
}

function parseLlmJson(raw: string | undefined, source: 'openai' | 'gemini'): StructuredExtractionOutput | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const meta = ExtractedMetadataSchema.safeParse({ ...(data.extractedMeta as Record<string, unknown>), source });
    if (!meta.success) return null;
    const title = String(data.title ?? '').trim().slice(0, 140);
    const description = String(data.description ?? '').trim().slice(0, 4000);
    if (title.length < 4 || description.length < 10) return null;
    const cost = typeof data.estimatedCostUsd === 'number' && data.estimatedCostUsd >= 0 ? data.estimatedCostUsd : null;
    const dueDate = typeof data.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.dueDate) ? data.dueDate : null;
    return { title, description, estimatedCostUsd: cost, dueDate, extractedMeta: meta.data };
  } catch {
    return null;
  }
}

export function heuristicExtract(rawText: string): StructuredExtractionOutput {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const lower = rawText.toLowerCase();

  // Extract subject/title
  const subjectMatch = rawText.match(/^(?:subject|title|re|request)\s*:\s*(.+)$/im);
  const firstSentence = lines[0]?.replace(/^[-*•\d.)\s]+/, '').split(/[.!?]/)[0]?.trim() ?? 'Operational Change Request';
  const rawTitle = (subjectMatch?.[1] ?? firstSentence).trim();
  const title = (rawTitle.length >= 4 ? rawTitle : `Request: ${rawTitle}`).slice(0, 140);

  // Category detection
  let suggestedCategory: Category = 'Operations';
  if (/\b(iam|rbac|sso|auth|role|token|access|permission|security|audit|vpn|key|secret)\b/.test(lower)) {
    suggestedCategory = 'Access & Security';
  } else if (/\b(aws|gcp|postgres|supabase|redis|docker|k8s|cluster|server|infra|cloud|vercel|db|database|cdn)\b/.test(lower)) {
    suggestedCategory = 'Infrastructure';
  } else if (/\b(budget|invoice|license|vendor|cost|spend|purchase|procure|subscription|\$|usd|inr)\b/.test(lower)) {
    suggestedCategory = 'Budget & Procurement';
  } else if (/\b(api|frontend|backend|schema|deploy|feature|bug|pipeline|release|sdk|llm|model)\b/.test(lower)) {
    suggestedCategory = 'Product & Engineering';
  }

  // Priority detection
  let suggestedPriority: Priority = 'Medium';
  if (/\b(p0|sev-?1|outage|critical|urgent|immediately|asap|prod down|blocker|breach)\b/.test(lower)) {
    suggestedPriority = 'Critical';
  } else if (/\b(p1|high|priority|eod|tomorrow|deadline|important|escalat)\b/.test(lower)) {
    suggestedPriority = 'High';
  } else if (/\b(low|nice to have|whenever|backlog|minor|cleanup)\b/.test(lower)) {
    suggestedPriority = 'Low';
  }

  // Cost extraction ($1,200 or USD 1200)
  const costMatch = rawText.match(/(?:\$|USD\s*)([\d,]+(?:\.\d{1,2})?)/i);
  const estimatedCostUsd = costMatch ? Number(costMatch[1].replace(/,/g, '')) : null;

  // Date extraction (YYYY-MM-DD)
  const dateMatch = rawText.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  const dueDate = dateMatch ? dateMatch[1] : null;

  // Action items from bulleted lines or sentences
  const bullets = lines
    .filter((l) => /^[-*•\d]+[.)]?\s+/.test(l))
    .map((l) => l.replace(/^[-*•\d]+[.)]?\s+/, '').trim())
    .filter((l) => l.length >= 4);
  const sentences = rawText
    .replace(/\r?\n/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
  const actionItems = (bullets.length ? bullets : sentences.slice(0, 3)).slice(0, 5).map((s) => s.slice(0, 220));
  if (actionItems.length === 0) actionItems.push('Review requirements and confirm implementation scope');

  // Tags
  const tagKeywords = ['security', 'database', 'supabase', 'api', 'budget', 'urgent', 'access', 'deployment', 'audit', 'llm'];
  const tags = tagKeywords.filter((k) => lower.includes(k)).slice(0, 5);
  if (tags.length === 0) tags.push(suggestedCategory.toLowerCase().split(/\s+/)[0]);

  const description = lines.join('\n').slice(0, 4000);
  const summary = (sentences[0] ?? title).slice(0, 220);
  const estimatedImpact =
    suggestedPriority === 'Critical' || suggestedPriority === 'High'
      ? `High operational impact across ${suggestedCategory}; requires prompt Reviewer sign-off.`
      : `Scoped ${suggestedCategory.toLowerCase()} update with controlled review governance.`;

  const riskLevel: 'Low' | 'Medium' | 'High' =
    suggestedPriority === 'Critical' || suggestedCategory === 'Access & Security' || (estimatedCostUsd !== null && estimatedCostUsd >= 5000)
      ? 'High'
      : suggestedPriority === 'High' || suggestedCategory === 'Infrastructure'
        ? 'Medium'
        : 'Low';

  const complianceFlags: string[] = [];
  if (suggestedCategory === 'Access & Security' || /\b(soc2|iam|kms|auth|token|jwt|security)\b/.test(lower)) {
    complianceFlags.push('SOC2 / Access Control Review');
  }
  if (estimatedCostUsd !== null && estimatedCostUsd >= 5000) {
    complianceFlags.push('Finance Spend >= $5k Gate');
  }
  if (/\b(prod|production|cluster|database|failover)\b/.test(lower)) {
    complianceFlags.push('Production Change Governance');
  }
  if (complianceFlags.length === 0) {
    complianceFlags.push('Standard Audit Trail');
  }

  return {
    title,
    description: description.length >= 10 ? description : `${description} (Structured intake submission)`,
    estimatedCostUsd: estimatedCostUsd && Number.isFinite(estimatedCostUsd) ? estimatedCostUsd : null,
    dueDate,
    extractedMeta: {
      summary,
      suggestedCategory,
      suggestedPriority,
      estimatedImpact,
      actionItems,
      tags,
      confidence: 0.86,
      source: 'heuristic',
      riskLevel,
      complianceFlags,
    },
  };
}
