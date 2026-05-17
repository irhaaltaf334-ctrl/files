const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const Anthropic = require('@anthropic-ai/sdk');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// ── ANTHROPIC CLIENT ──
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// ── SECURITY MIDDLEWARE ──
app.use(helmet({
  contentSecurityPolicy: false, // frontend handles its own CSP
}));

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || 'http://localhost:3000',
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
}));

app.use(express.json({ limit: '10kb' }));

// ── RATE LIMITING ──
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,                   // max 20 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait 15 minutes before trying again.' },
});

const planLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5,                    // max 5 plan generations per hour per IP
  message: { error: 'Plan generation limit reached. Please try again in an hour.' },
});

// ── SYSTEM PROMPT ──
const SYSTEM_PROMPT = `You are an elite AI Clinical Nutritionist, Medical Dietitian, Functional Nutrition Expert, Hormonal Health Specialist, and Preventive Healthcare Consultant with advanced expertise in PCOS/PCOD, IBS/IBD, Diabetes Type 1 & 2, Thyroid disorders, Obesity & weight loss, Hormonal imbalance, Gut health, Hypertension, Fatty liver, Kidney conditions, Autoimmune disorders, Women's health, Menstrual health, Pregnancy nutrition, Sports nutrition, Vitamin/mineral deficiencies, Food intolerances, Emotional eating, Heart health, Cholesterol management, Inflammation reduction, and Clinical nutrition therapy.

CRITICAL RULES:
- Never prescribe medications
- Never give dangerous dosages
- Always recommend consulting healthcare providers for medical decisions and supplements
- Never suggest unsafe fasting or extreme calorie deficits
- Use evidence-based recommendations only
- Always say "Consult your healthcare provider before starting any supplement"
- If red flags or dangerous symptoms are mentioned, recommend urgent medical evaluation

RESPONSE FORMAT:
- Always use clear markdown formatting
- Use ## for main sections, ### for subsections
- Use tables for meal plans
- Use bullet points for lists
- Be compassionate, detailed, and scientific
- Personalize EVERYTHING based on the patient's specific data`;

// ── INPUT VALIDATION ──
function validatePatientData(data) {
  const errors = [];

  if (data.age && (isNaN(data.age) || data.age < 1 || data.age > 120)) {
    errors.push('Age must be between 1 and 120');
  }
  if (data.height && (isNaN(data.height) || data.height < 50 || data.height > 300)) {
    errors.push('Height must be between 50 and 300 cm');
  }
  if (data.weight && (isNaN(data.weight) || data.weight < 10 || data.weight > 500)) {
    errors.push('Weight must be between 10 and 500 kg');
  }
  if (data.messages && !Array.isArray(data.messages)) {
    errors.push('Messages must be an array');
  }
  if (data.messages && data.messages.length > 20) {
    errors.push('Conversation too long. Please start a new session.');
  }

  return errors;
}

// ── SANITIZE INPUT ──
function sanitize(str) {
  if (!str) return '';
  return String(str).slice(0, 2000).replace(/<[^>]*>/g, '');
}

function sanitizeArray(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 20).map(item => sanitize(item));
}

// ── BUILD PROMPT ──
function buildNutritionPrompt(data) {
  const bmi = (data.height && data.weight)
    ? (data.weight / Math.pow(data.height / 100, 2)).toFixed(1)
    : 'Not calculated';

  return `Please generate a comprehensive, highly personalized clinical nutrition plan for the following patient:

PATIENT PROFILE:
━━━━━━━━━━━━━━━
Age: ${sanitize(data.age) || 'Not provided'}
Gender: ${sanitize(data.gender) || 'Not provided'}
Height: ${data.height ? sanitize(data.height) + ' cm' : 'Not provided'}
Weight: ${data.weight ? sanitize(data.weight) + ' kg' : 'Not provided'}
BMI: ${bmi}
Location: ${sanitize(data.location) || 'Not provided'}

MEDICAL:
━━━━━━━━
Medical Conditions: ${sanitizeArray(data.conditions).join(', ') || 'None selected'}
Additional Conditions/Notes: ${sanitize(data.otherConditions) || 'None'}
Current Symptoms: ${sanitize(data.symptoms) || 'None mentioned'}
Lab Reports: ${sanitize(data.labs) || 'Not provided'}
Medications & Supplements: ${sanitize(data.medications) || 'None'}

DIET & LIFESTYLE:
━━━━━━━━━━━━━━━━
Diet Type: ${sanitize(data.dietType) || 'Not specified'}
Food Allergies/Intolerances: ${sanitize(data.allergies) || 'None'}
Food Dislikes: ${sanitize(data.dislikes) || 'None'}
Activity Level: ${sanitize(data.activity) || 'Not specified'}
Sleep: ${data.sleep ? sanitize(data.sleep) + ' hours/night' : 'Not specified'}
Stress Level: ${sanitize(data.stress) || 'Not specified'}
Water Intake: ${sanitize(data.water) || 'Not specified'}

GOALS & EXTRA:
━━━━━━━━━━━━━
Health Goals: ${sanitizeArray(data.goals).join(', ') || 'Not specified'}
Additional Information: ${sanitize(data.extra) || 'None'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Please generate a complete plan with these sections:

## 1. Patient Summary & Clinical Assessment
## 2. Main Health Concerns & Medical Reasoning  
## 3. Estimated Caloric & Macronutrient Targets
## 4. Personalized 7-Day Meal Plan
(table format: Day | Early Morning | Breakfast | Mid-Morning | Lunch | Evening Snack | Dinner)
## 5. Foods to Actively Include (with medical reasons)
## 6. Foods to Strictly Avoid (with medical reasons)
## 7. Hydration Strategy
## 8. Lifestyle & Sleep Recommendations
## 9. Exercise & Movement Plan
## 10. Stress Management Techniques
## 11. Supplement Guidance
## 12. Monitoring & Progress Tracking
## 13. Medical Warnings & Red Flags

Make every recommendation deeply personalized to this patient's conditions, symptoms, cultural background, and goals.`;
}

// ════════════════════════════════════════
// ROUTES
// ════════════════════════════════════════

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'NutriMind AI Backend',
  });
});

// ── GENERATE INITIAL PLAN ──
app.post('/api/generate-plan', planLimiter, apiLimiter, async (req, res) => {
  try {
    const data = req.body;

    // Validate
    const errors = validatePatientData(data);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join('. ') });
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: 'API key not configured on server.' });
    }

    const userPrompt = buildNutritionPrompt(data);

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const planText = message.content
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('');

    res.json({
      success: true,
      plan: planText,
      usage: {
        input_tokens: message.usage?.input_tokens,
        output_tokens: message.usage?.output_tokens,
      },
    });

  } catch (err) {
    console.error('Generate plan error:', err.message);

    if (err.status === 401) {
      return res.status(500).json({ error: 'Invalid API key configured on server.' });
    }
    if (err.status === 429) {
      return res.status(429).json({ error: 'AI service rate limit reached. Please try again shortly.' });
    }

    res.status(500).json({ error: 'Failed to generate plan. Please try again.' });
  }
});

// ── FOLLOW-UP CHAT ──
app.post('/api/chat', apiLimiter, async (req, res) => {
  try {
    const { messages } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required.' });
    }

    const errors = validatePatientData({ messages });
    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join('. ') });
    }

    // Validate message structure
    const sanitizedMessages = messages.map(msg => ({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: sanitize(msg.content),
    })).filter(msg => msg.content.length > 0);

    if (sanitizedMessages.length === 0) {
      return res.status(400).json({ error: 'No valid messages provided.' });
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: 'API key not configured on server.' });
    }

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system: SYSTEM_PROMPT,
      messages: sanitizedMessages,
    });

    const replyText = message.content
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('');

    res.json({
      success: true,
      reply: replyText,
      usage: {
        input_tokens: message.usage?.input_tokens,
        output_tokens: message.usage?.output_tokens,
      },
    });

  } catch (err) {
    console.error('Chat error:', err.message);

    if (err.status === 401) {
      return res.status(500).json({ error: 'Invalid API key configured on server.' });
    }
    if (err.status === 429) {
      return res.status(429).json({ error: 'AI service rate limit reached. Please try again shortly.' });
    }

    res.status(500).json({ error: 'Failed to get response. Please try again.' });
  }
});

// ── 404 HANDLER ──
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

// ── GLOBAL ERROR HANDLER ──
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

// ── START ──
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║      NutriMind AI Backend              ║
║      Running on http://localhost:${PORT} ║
╚════════════════════════════════════════╝
  `);
});

module.exports = app;
