import { z } from 'zod';
import { createLLMResponse } from '../llm.js';

const QuizQuestionSchema = z.object({
  id: z.number().int(),
  question: z.string(),
  options: z.array(z.string()).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string(),
});

const QuizResponseSchema = z.object({
  items: z.array(QuizQuestionSchema).length(5),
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
    console.log('[QuizGenerator] Ollama response detected:', response.response.substring(0, 200));
    const parsed = parseJsonCandidate(response.response);
    if (parsed) {
      console.log('[QuizGenerator] Successfully parsed Ollama response');
      return parsed;
    }
    console.log('[QuizGenerator] Failed to parse Ollama response');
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
  return QuizResponseSchema.parse(parsed);
}

function fallbackQuiz(step, parentTopic) {
  const base = step.title.replace(/^.+?:\s*/, '');
  return [
    {
      id: 1,
      question: `In the context of ${parentTopic}, what is the main goal of the step titled \"${base}\"?`,
      options: [
        'Memorize definitions without applying them',
        'Build a structured understanding you can use later',
        'Skip practice and focus only on theory',
        'Only read about the topic once',
      ],
      correctIndex: 1,
      explanation: 'The step exists to build a usable layer of understanding that supports later material, not just rote memorization.',
    },
    {
      id: 2,
      question: `Which habit best supports learning ${parentTopic} effectively?`,
      options: [
        'Passive reading without reflection',
        'Active practice with feedback',
        'Waiting until the last minute to review',
        'Copying answers without understanding',
      ],
      correctIndex: 1,
      explanation: 'Active practice and reflection help you internalize concepts far more reliably than passive review.',
    },
    {
      id: 3,
      question: `When you see a new problem in ${parentTopic}, the first step should be to:`,
      options: [
        'Start solving immediately without planning',
        'Identify the underlying concept first',
        'Search for the exact answer online',
        'Ignore it until later',
      ],
      correctIndex: 1,
      explanation: 'Recognizing the underlying concept helps you apply the correct approach instead of guessing blindly.',
    },
    {
      id: 4,
      question: `What is the most useful thing to remember about the step \"${base}\"?`,
      options: [
        'It can be skipped if you already know the topic',
        'It unlocks later, more advanced ideas',
        'It is only for beginners and not relevant later',
        'It is mostly trivia and not practical',
      ],
      correctIndex: 1,
      explanation: 'Each step is designed to unlock the next set of concepts, so it is important for long-term progress.',
    },
    {
      id: 5,
      question: `Which of the following is a common mistake when studying ${parentTopic}?`,
      options: [
        'Checking your understanding with examples',
        'Focusing only on one example and assuming it always applies',
        'Exploring the topic from multiple angles',
        'Reviewing the key ideas after practice',
      ],
      correctIndex: 1,
      explanation: 'Relying on a single example can lead to shallow understanding because most concepts appear in varied forms.',
    },
  ];
}

export async function generateQuiz(step, parentTopic) {
  const prompt = `Generate 5 multiple-choice questions about the roadmap step titled "${step.title}" in the context of ${parentTopic}. Each question must have exactly 4 options, one correct answer with correctIndex 0-3, and a 1-2 sentence explanation. Return JSON only in this exact shape: { "items": [{ "id": number, "question": string, "options": [string, string, string, string], "correctIndex": number, "explanation": string }] }. Do not include extra fields.`;

  try {
    const response = await createLLMResponse({
      temperature: 0.5,
      prompt,
    });

    const parsed = safeParseResponse(response);
    return parsed.items;
  } catch (error) {
    console.error('Quiz generation failed:', error.message);
    return fallbackQuiz(step, parentTopic);
  }
}
