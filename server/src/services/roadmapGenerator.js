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
  items: z.array(RoadmapStepSchema).min(7).max(8),
});

function parseJsonCandidate(value) {
  if (typeof value !== 'string') return null;
  
  // Try direct parse first
  try {
    const result = JSON.parse(value.trim());
    console.log('[parseJsonCandidate] Direct parse succeeded');
    return result;
  } catch (e) {
    console.log('[parseJsonCandidate] Direct parse failed:', e.message);
  }
  
  // If that fails, try to extract JSON from markdown blocks
  const jsonMatch = value.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch && jsonMatch[1]) {
    console.log('[parseJsonCandidate] Markdown block found, attempting parse');
    try {
      const result = JSON.parse(jsonMatch[1].trim());
      console.log('[parseJsonCandidate] Markdown block parse succeeded');
      return result;
    } catch (e) {
      console.log('[parseJsonCandidate] Markdown block parse failed:', e.message);
    }
  }
  
  // Try to extract JSON object/array from anywhere in the text
  const jsonStart = value.indexOf('{') !== -1 ? value.indexOf('{') : value.indexOf('[');
  if (jsonStart !== -1) {
    const jsonEnd = Math.max(value.lastIndexOf('}'), value.lastIndexOf(']'));
    if (jsonEnd > jsonStart) {
      console.log('[parseJsonCandidate] Attempting extraction from char', jsonStart, 'to', jsonEnd);
      try {
        const extracted = value.substring(jsonStart, jsonEnd + 1);
        const result = JSON.parse(extracted);
        console.log('[parseJsonCandidate] Extraction and parse succeeded');
        return result;
      } catch (e) {
        console.log('[parseJsonCandidate] Extraction parse failed:', e.message);
      }
    }
  }
  
  // Fallback: try to fix single quotes and trailing commas
  let fixed = value;
  // Replace single quotes with double quotes (for values and arrays)
  fixed = fixed.replace(/'/g, '"');
  // Remove trailing commas before } or ]
  fixed = fixed.replace(/,\s*([}\]])/g, '$1');
  // Remove any non-JSON leading/trailing text
  const firstBrace = fixed.indexOf('{');
  const lastBrace = fixed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    fixed = fixed.substring(firstBrace, lastBrace + 1);
  }
  try {
    const result = JSON.parse(fixed);
    console.log('[parseJsonCandidate] Fallback fixed-JSON parse succeeded');
    return result;
  } catch (e) {
    console.log('[parseJsonCandidate] Fallback fixed-JSON parse failed:', e.message);
  }
  console.log('[parseJsonCandidate] All attempts failed, returning null');
  return null;
}

function extractOpenAIResponse(response) {
  // Handle Ollama format first
  if (response.response && typeof response.response === 'string') {
    console.log('Ollama response detected:', response.response.substring(0, 200));
    const parsed = parseJsonCandidate(response.response);
    if (parsed) {
      console.log('Successfully parsed Ollama response');
      return parsed;
    }
  }

  // Handle OpenAI format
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
    console.error('[safeParseResponse] Parsed object is invalid:', parsed);
    throw new Error('OpenAI returned invalid JSON or unexpected response shape');
  }
  
  try {
    const result = RoadmapResponseSchema.parse(parsed);
    console.log('[safeParseResponse] Schema validation succeeded');
    return result;
  } catch (error) {
    console.error('[safeParseResponse] Schema validation failed:');
    console.error('Parsed object:', JSON.stringify(parsed, null, 2).substring(0, 500));
    console.error('Validation error:', error.message);
    throw error;
  }
}

function fallbackRoadmap(topic, level, goal) {
  const levelDescriptor = level === 'beginner' ? 'foundational' : level === 'intermediate' ? 'practical' : 'advanced';
  const goalNote = goal === 'academics' ? 'for academic understanding' : 'for interview preparation';
  
  return [
    {
      id: 1,
      title: `${topic} Fundamentals`,
      description: `Essential foundations and core concepts in ${topic}. ${goalNote}`,
      status: 'unlocked',
      topics: [`What is ${topic}?`, 'Core principles', 'Key terminology'],
    },
    {
      id: 2,
      title: `${topic} - Practical Basics`,
      description: `Hands-on introduction to ${topic} concepts and ${levelDescriptor} tools.`,
      status: 'locked',
      topics: ['Getting started', 'Basic implementation', 'Common patterns'],
    },
    {
      id: 3,
      title: `${topic} - Core Techniques`,
      description: `Build deeper understanding of core techniques in ${topic}.`,
      status: 'locked',
      topics: ['Standard methods', 'Best practices', 'Optimization basics'],
    },
    {
      id: 4,
      title: `${topic} - Problem Solving`,
      description: `Apply ${topic} concepts to real-world problems.`,
      status: 'locked',
      topics: ['Problem analysis', 'Solution design', 'Implementation strategies'],
    },
    {
      id: 5,
      title: `${topic} - Advanced Concepts`,
      description: `Explore more sophisticated approaches and edge cases in ${topic}.`,
      status: 'locked',
      topics: ['Advanced techniques', 'Performance considerations', 'Edge cases'],
    },
    {
      id: 6,
      title: `${topic} - Integration & Systems`,
      description: `Integrate ${topic} into larger systems and workflows.`,
      status: 'locked',
      topics: ['System design', 'Integration patterns', 'Production considerations'],
    },
    {
      id: 7,
      title: `${topic} - Mastery & Applications`,
      description: `Master ${topic} through building end-to-end projects and applications.`,
      status: 'locked',
      topics: ['Project design', 'Real-world applications', 'Future directions'],
    },
  ];
}

export async function generateRoadmap(topic, level, goal) {
  const levelContext = level === 'beginner' ? 'for complete beginners with no prior knowledge' : level === 'intermediate' ? 'for someone with intermediate knowledge who wants to go deeper' : 'for advanced learners ready for cutting-edge concepts';
  const goalContext = goal === 'academics' ? 'with emphasis on conceptual depth and understanding' : 'with emphasis on practical skills and common interview patterns';
  
  const prompt = `Generate a 7-8 step learning roadmap for "${topic}" at the "${level}" level ${levelContext}. Goal: ${goalContext}.

Each step should be a topic area (not a phase). Return JSON ONLY in this exact format:
{ "items": [{ "id": number, "title": string, "description": string, "status": "locked"|"unlocked"|"completed", "topics": [string, string, string] }] }

IMPORTANT INSTRUCTIONS:
- Generate 7-8 steps total (7 or 8 only)
- First step status MUST be "unlocked", all others "locked"
- Each title should be a KEY TOPIC OR TOPIC COMBINATION (not "Phase 1", "Foundations", etc.)
- Each description explains why this step matters for learning ${topic}
- Each step has exactly 3 subtopics within that main topic
- Titles should be like: "Linear Algebra & Calculus", not "Foundations: ${topic}"
- Do NOT add any extra fields
- Make the learning path logical and progressive based on ${level} level`;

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
