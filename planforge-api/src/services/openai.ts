import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface GeneratedPlanItem {
  ordinal: number;
  groupLabel: string;
  type: 'task' | 'read' | 'milestone';
  title: string;
  detail: string;
  resources: Array<{
    label: string;
    query: string;
  }>;
}

export interface GeneratedPlan {
  title: string;
  summary: string;
  durationLabel: string;
  items: GeneratedPlanItem[];
}

const PLAN_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "The overarching title of the plan." },
    summary: { type: "string", description: "A detailed summary of what the plan achieves and its methodology." },
    durationLabel: { type: "string", description: "Estimated total duration, e.g. '20 days', '4 weeks'." },
    items: {
      type: "array",
      description: "List of structured tasks, milestones, or readings.",
      items: {
        type: "object",
        properties: {
          ordinal: { type: "integer", description: "The 1-based index order of the item." },
          groupLabel: { type: "string", description: "The grouping, e.g. 'Week 1', 'Day 3', 'Phase 2'." },
          type: { type: "string", enum: ["task", "read", "milestone"], description: "The item classification." },
          title: { type: "string", description: "Short, actionable name of the item." },
          detail: { type: "string", description: "A clear description of what needs to be done or understood." },
          resources: {
            type: "array",
            description: "A list of learning resources. Avoid inventing dead URLs, instead provide search queries.",
            items: {
              type: "object",
              properties: {
                label: { type: "string", description: "Name of the article, documentation, course or book." },
                query: { type: "string", description: "Specific Google/GitHub search query to find this resource." }
              },
              required: ["label", "query"],
              additionalProperties: false
            }
          }
        },
        required: ["ordinal", "groupLabel", "type", "title", "detail", "resources"],
        additionalProperties: false
      }
    }
  },
  required: ["title", "summary", "durationLabel", "items"],
  additionalProperties: false
};

export async function generatePlanFromPrompt(
  prompt: string, 
  options?: { duration?: string; level?: string }
): Promise<GeneratedPlan> {
  const systemPrompt = `You are PlanForge, an expert plan architect and learning specialist.
Generate a structured, step-by-step plan for the user's goal.
Follow these guidelines:
- Break the plan down logically into phases, weeks, or days using group labels.
- For resources, DO NOT invent URLs. Provide a descriptive label and a precise search query (e.g. "React state management official documentation" or "Spring Boot JPA repository guide") that the user can copy-paste or search to find high-quality resources.
- Do not output markdown around the JSON. The response must conform exactly to the schema.`;

  const durationStr = options?.duration ? `Duration preference: ${options.duration}.` : '';
  const levelStr = options?.level ? `Target experience level: ${options.level}.` : '';
  const userContent = `Create a plan for the following goal: "${prompt}".
${durationStr}
${levelStr}`;

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent }
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'plan_schema',
        strict: true,
        schema: PLAN_SCHEMA as any
      }
    }
  });

  const rawJson = completion.choices[0].message.content;
  if (!rawJson) {
    throw new Error('OpenAI returned an empty response.');
  }

  return JSON.parse(rawJson) as GeneratedPlan;
}

export async function refinePlanWithInstructions(
  existingPlan: GeneratedPlan,
  instruction: string
): Promise<GeneratedPlan> {
  const systemPrompt = `You are PlanForge, an expert plan architect.
You are given an existing plan and a user instruction to modify/refine it.
Modify the plan based on the instruction. You must preserve the structure, but you can add, remove, rewrite, or reorder items.
For resources, do not invent URLs. Provide a descriptive label and a precise search query.`;

  const userContent = `Here is the current plan:
${JSON.stringify(existingPlan, null, 2)}

User request for refinement: "${instruction}"
Generate the new refined plan.`;

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent }
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'plan_schema',
        strict: true,
        schema: PLAN_SCHEMA as any
      }
    }
  });

  const rawJson = completion.choices[0].message.content;
  if (!rawJson) {
    throw new Error('OpenAI returned an empty response.');
  }

  return JSON.parse(rawJson) as GeneratedPlan;
}
