import './src/openai.js';
import { generateRoadmap } from './src/services/roadmapGenerator.js';

try {
  const result = await generateRoadmap('Machine Learning', 'beginner', 'academics');
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  console.error('ROADMAP ERROR:', err);
}
