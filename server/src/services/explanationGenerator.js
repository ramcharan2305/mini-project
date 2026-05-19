import { z } from 'zod';
import { createLLMResponse } from '../llm.js';
import TopicContentCache from '../models/TopicContentCache.js';

const TopicContentSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  keyConcepts: z.array(z.string()),
});

const TopicContentResponseSchema = z.object({
  items: z.array(TopicContentSchema),
});

function parseJsonCandidate(value) {
  if (typeof value !== 'string') return null;
  
  // Try direct parse first
  try {
    return JSON.parse(value.trim());
  } catch {
    // If that fails, try to extract JSON from markdown blocks
    const jsonMatch = value.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch && jsonMatch[1]) {
      try {
        return JSON.parse(jsonMatch[1].trim());
      } catch {
        // Continue to next attempt
      }
    }
    
    // Try to extract JSON object/array from anywhere in the text
    const jsonStart = value.indexOf('{') !== -1 ? value.indexOf('{') : value.indexOf('[');
    if (jsonStart !== -1) {
      const jsonEnd = Math.max(value.lastIndexOf('}'), value.lastIndexOf(']'));
      if (jsonEnd > jsonStart) {
        try {
          return JSON.parse(value.substring(jsonStart, jsonEnd + 1));
        } catch {
          // Continue
        }
      }
    }
    
    return null;
  }
}

function extractOpenAIResponse(response) {
  // Handle Ollama format first
  if (response.response && typeof response.response === 'string') {
    console.log('[ExplanationGenerator] Ollama response detected:', response.response.substring(0, 200));
    const parsed = parseJsonCandidate(response.response);
    if (parsed) {
      console.log('[ExplanationGenerator] Successfully parsed Ollama response');
      return parsed;
    }
    console.log('[ExplanationGenerator] Failed to parse Ollama response');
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
    throw new Error('OpenAI returned invalid JSON or unexpected response shape');
  }
  return TopicContentResponseSchema.parse(parsed);
}

function buildFallbackContent(parentTopic, step, topic, index, level = 'beginner') {
  const depthContext = level === 'beginner' ? 'At an introductory level, ' : level === 'intermediate' ? 'From a practical perspective, ' : 'At an advanced level, ';
  const exampleComplexity = level === 'beginner' ? 'simple' : level === 'intermediate' ? 'realistic' : 'comprehensive';
  
  return {
    id: `${step.id}-${index}`,
    title: topic,
    content: [
      `**Overview.** ${topic} is a key component of mastering ${parentTopic}. ${depthContext}understanding this helps you recognize how it fits into the larger "${step.title}" step and prepares you for subsequent topics.`,
      `**The core idea.** ${depthContext}${topic} is about recognizing the main concept and applying it to solve problems. This section builds the mental model you can reuse as you progress to more advanced material.`,
      `**Worked example.** Consider a ${exampleComplexity} ${parentTopic} scenario where ${topic} appears. Walk through the solution step-by-step: identify the key aspects, apply the ${topic} principle, and verify the result aligns with expectations.`,
      `**Common pitfalls.** Learners often struggle with ${topic} by: (1) confusing it with related concepts, (2) skipping the fundamentals, and (3) making incorrect assumptions. Awareness of these traps helps you apply ${topic} correctly in different contexts.`,
      `**Key takeaways.** Remember: the core definition of ${topic}, when and why it applies, a concrete example, and the most critical mistake to avoid. Revisit these ideas frequently to build retention.`,
    ].join('\n\n'),
    keyConcepts: [
      `What is ${topic} and why it matters`,
      `Key principles and use cases`,
      `Common patterns and anti-patterns`,
      `When to apply ${topic}`,
      `Mistakes to avoid with ${topic}`,
    ],
  };
}

const TOPIC_CONTENT_CACHE_VERSION = 1;

export async function getTopicExplanation(step, parentTopic, level = 'beginner') {
  const cacheKey = `${parentTopic}:${step.id}:${level}`;
  const cached = await TopicContentCache.findOne({ cacheKey, version: TOPIC_CONTENT_CACHE_VERSION });
  if (cached) {
    return cached.content;
  }

  const levelContext = level === 'beginner' ? 'simple explanations with basic examples' : level === 'intermediate' ? 'detailed explanations with practical examples and applications' : 'advanced explanations with theoretical depth, optimizations, and edge cases';

  const prompt = `Generate a clear study guide for each subtopic in the roadmap step titled "${step.title}" within the parent topic "${parentTopic}". 
User Level: ${level} (${levelContext}).

Return JSON ONLY in this exact shape: 
{ "items": [{ "id": string, "title": string, "content": string, "keyConcepts": [string] }] }

IMPORTANT:
- Each content entry must include these bold markdown sections with double newlines: Overview, Core idea, Worked example, Common pitfalls, Key takeaways
- For BEGINNER: Use simple language, concrete examples, avoid jargon
- For INTERMEDIATE: Include practical patterns and when to use them
- For ADVANCED: Include optimizations, edge cases, theoretical background, and scalability considerations
- Generate one item for every topic in step.topics (exactly ${step.topics.length} items)
- Do NOT add extra fields`;

  try {
    const response = await createLLMResponse({
      temperature: 0.7,
      prompt,
    });

    const parsed = safeParseResponse(response);
    const validated = parsed.items;
    await TopicContentCache.create({ cacheKey, version: TOPIC_CONTENT_CACHE_VERSION, content: validated });
    return validated;
  } catch (error) {
    console.error('Topic explanation generation failed:', error.message);
    const fallback = step.topics.map((topic, index) => buildFallbackContent(parentTopic, step, topic, index, level));
    return fallback;
  }
}

