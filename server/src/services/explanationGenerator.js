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
  return TopicContentResponseSchema.parse(parsed);
}

function buildFallbackContent(parentTopic, step, topic, index) {
  return {
    id: `${step.id}-${index}`,
    title: topic,
    content: [
      `**Overview.** ${topic} is a key component of mastering ${parentTopic}. In the context of "${step.title}", it helps you understand the larger problem and how this idea fits into the roadmap.`,
      `**The core idea.** At its heart, ${topic} is about recognizing the main concept and reducing it to a practical pattern. This section builds the mental model you can reuse in later steps.`,
      `**Worked example.** Imagine a common ${parentTopic} scenario where ${topic} appears. Step through the example explicitly, identify the inputs, apply the main idea, and check that the outcome matches expectations.`,
      `**Common pitfalls.** Learners often confuse ${topic} with related ideas, skip verification, or make assumptions too early. Pay attention to those traps so you can apply the concept correctly.`,
      `**Key takeaways.** Focus on the definition, when it applies, a concrete example, and the most common mistake to avoid. These are the ideas you should remember after studying this topic.`,
    ].join('\n\n'),
    keyConcepts: [
      `Definition of ${topic}`,
      `Relation to ${parentTopic}`,
      `Standard procedure for ${topic}`,
      `When ${topic} applies`,
      `Common mistakes to avoid`,
    ],
  };
}

const TOPIC_CONTENT_CACHE_VERSION = 1;

export async function getTopicExplanation(step, parentTopic) {
  const cacheKey = `${parentTopic}:${step.id}`;
  const cached = await TopicContentCache.findOne({ cacheKey, version: TOPIC_CONTENT_CACHE_VERSION });
  if (cached) {
    return cached.content;
  }

  const prompt = `Generate a clear study guide for each subtopic in the roadmap step titled "${step.title}" within the parent topic "${parentTopic}". Return JSON only in this exact shape: { "items": [{ "id": string, "title": string, "content": string, "keyConcepts": [string] }] }. Each content entry must include the following sections with bold markdown and double newlines: Overview, Core idea, Worked example, Common pitfalls, Key takeaways. One item must be returned for every topic in step.topics. Do not add extra fields.`;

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
    const fallback = step.topics.map((topic, index) => buildFallbackContent(parentTopic, step, topic, index));
    return fallback;
  }
}
