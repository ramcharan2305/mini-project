import { createLLMResponse } from '../llm.js';
import { z } from 'zod';

const RoadmapStepSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  description: z.string(),
  status: z.enum(['locked', 'unlocked', 'completed']),
  topics: z.array(z.string()).length(3),
});

const RoadmapResponseSchema = z.object({
  items: z.array(RoadmapStepSchema).length(5),
});

const ROADMAP_PHRASES = {
  beginner: [
    { phase: 'Foundations', desc: 'Build a strong base with core terminology and intuition.' },
    { phase: 'Core Building Blocks', desc: 'Learn the essential primitives you will use everywhere.' },
    { phase: 'Hands-on Practice', desc: 'Apply what you learned through small, guided exercises.' },
    { phase: 'Real-World Patterns', desc: 'Recognize the recurring patterns experts rely on daily.' },
    { phase: 'Capstone & Review', desc: 'Consolidate everything by building one end-to-end project.' },
  ],
  intermediate: [
    { phase: 'Concept Refresher', desc: 'A fast recap to anchor advanced material on solid ground.' },
    { phase: 'Deep Dives', desc: 'Investigate the internals and trade-offs of each technique.' },
    { phase: 'Design Patterns', desc: 'Master the idioms used in production-grade systems.' },
    { phase: 'Performance & Edge Cases', desc: 'Profile, optimize, and handle the tricky 1%.' },
    { phase: 'Architecture & Review', desc: 'Tie it together by designing a non-trivial system.' },
  ],
  advanced: [
    { phase: 'Theoretical Underpinnings', desc: 'Re-examine the math/CS theory behind the practice.' },
    { phase: 'Advanced Techniques', desc: 'Cutting-edge approaches used by leading practitioners.' },
    { phase: 'Systems & Scalability', desc: 'Build for high-throughput, distributed environments.' },
    { phase: 'Research & Frontiers', desc: 'Read papers, evaluate trade-offs, form opinions.' },
    { phase: 'Mastery Project', desc: 'Ship something novel that demonstrates expert command.' },
  ],
};

const GOAL_FLAVOR = {
  academics: 'with emphasis on conceptual depth, derivations, and exam-style questions',
  interview: 'with emphasis on patterns frequently asked in technical interviews',
};

function parseJsonCandidate(value) {
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value.trim());
  } catch {
    return null;
  }
}

function extractOpenAIResponse(response) {
  if (response.choices?.[0]?.text) {
    const parsed = parseJsonCandidate(response.choices[0].text);
    if (parsed) return parsed;
  }

  if (response.output_parsed && typeof response.output_parsed === 'object') {
    return response.output_parsed;
  }

  const outputs = response.output ?? [];
  for (const node of outputs) {
    const contentArray = node?.content ?? [];
    for (const item of contentArray) {
      if (item?.type === 'output_text' && typeof item.text === 'string') {
        const parsed = parseJsonCandidate(item.text);
        if (parsed) return parsed;
      }
      if (typeof item?.text === 'object' && item.text !== null) {
        return item.text;
      }
      if (typeof item?.value === 'string') {
        const parsed = parseJsonCandidate(item.value);
        if (parsed) return parsed;
      }
      if (typeof item?.value === 'object' && item.value !== null) {
        return item.value;
      }
    }
  }

  const fallback = outputs?.[0]?.content?.[0]?.text ?? outputs?.[0]?.content?.find(c => c.type === 'output_text')?.text;
  return typeof fallback === 'string' ? parseJsonCandidate(fallback) : fallback;
}

function safeParseResponse(response) {
  const parsed = extractOpenAIResponse(response);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('OpenAI returned invalid JSON or unexpected response shape');
  }
  return RoadmapResponseSchema.parse(parsed);
}

function fallbackRoadmap(topic, level, goal) {
  const template = ROADMAP_PHRASES[level] || ROADMAP_PHRASES.beginner;
  const flavor = GOAL_FLAVOR[goal] || '';

  return template.map((step, index) => ({
    id: index + 1,
    title: `${step.phase}: ${topic}`,
    description: `${step.desc} Tailored ${flavor}.`,
    status: index === 0 ? 'unlocked' : 'locked',
    topics: [
      index === 0 ? `What is ${topic}?` : `${step.phase} in ${topic}`,
      'Key concepts and motivation',
      'Common pitfalls and practice',
    ],
  }));
}

export async function generateRoadmap(topic, level, goal) {
  const prompt = `Generate a personalized 5-step roadmap for the topic "${topic}" at the "${level}" level with the goal "${goal}". Return JSON only in this exact shape: { "items": [{ "id": number, "title": string, "description": string, "status": "locked" | "unlocked" | "completed", "topics": [string, string, string] }] }. The first step must have status \"unlocked\" and all remaining steps must be \"locked\". Each step must include exactly 3 topics. Do not include any extra fields.`;

  try {
    const response = await createLLMResponse({
      temperature: 0.7,
      prompt,
    });

    const parsed = safeParseResponse(response);
    return parsed.items;
  } catch (error) {
    console.error('Roadmap generation failed:', error.message);
    return fallbackRoadmap(topic, level, goal);
  }
}
