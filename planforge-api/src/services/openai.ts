import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface GeneratedPlanItem {
  ordinal: number;
  type: 'task' | 'read' | 'milestone';
  title: string;
  detail: string;
  resources: Array<{
    label: string;
    query: string;
  }>;
}

export interface GeneratedPhase {
  ordinal: number;
  label: string;
  objective: string;
  gate: string;
  items: GeneratedPlanItem[];
}

export interface GeneratedPlan {
  title: string;
  summary: string;
  durationLabel: string;
  phases: GeneratedPhase[];
}

const PLAN_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "The overarching title of the plan." },
    summary: { type: "string", description: "A detailed summary of what the plan achieves and its methodology." },
    durationLabel: { type: "string", description: "Estimated total duration, e.g. '20 days', '4 weeks'." },
    phases: {
      type: "array",
      description: "Ordered phases of the plan. Each phase must be completable before the next one begins.",
      items: {
        type: "object",
        properties: {
          ordinal: { type: "integer", description: "The 1-based order of the phase." },
          label: { type: "string", description: "Short phase name, e.g. 'Week 1', 'Phase 2: Foundations'." },
          objective: { type: "string", description: "One sentence describing what this phase achieves." },
          gate: { type: "string", description: "The concrete exit criteria that proves this phase is done, phrased as a verifiable statement, e.g. 'You can build and deploy a basic Express server with one tested endpoint.'" },
          items: {
            type: "array",
            description: "The tasks, readings, and milestones inside this phase. The final item of a phase should usually be a milestone that demonstrates the gate criteria.",
            items: {
              type: "object",
              properties: {
                ordinal: { type: "integer", description: "The 1-based order of the item within its phase." },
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
              required: ["ordinal", "type", "title", "detail", "resources"],
              additionalProperties: false
            }
          }
        },
        required: ["ordinal", "label", "objective", "gate", "items"],
        additionalProperties: false
      }
    }
  },
  required: ["title", "summary", "durationLabel", "phases"],
  additionalProperties: false
};

export async function generatePlanFromPrompt(
  prompt: string,
  options?: { duration?: string; level?: string }
): Promise<GeneratedPlan> {
  const systemPrompt = `You are PlanForge, an expert plan architect and learning specialist.
Generate a structured, phase-gated plan for the user's goal.
Follow these guidelines:
- Break the plan into 3-6 sequential phases. Each phase has an objective and a GATE: concrete, verifiable exit criteria that prove the phase is complete before the next phase should begin.
- Each phase contains 3-7 items (tasks, readings, milestones). The last item of a phase should usually be a milestone that demonstrates the gate criteria.
- For resources, DO NOT invent URLs. Provide a descriptive label and a precise search query (e.g. "React state management official documentation") that the user can search to find high-quality resources.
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
You are given an existing phase-gated plan and a user instruction to modify/refine it.
Modify the plan based on the instruction. You must preserve the phase/gate structure, but you can add, remove, rewrite, or reorder phases and items.
IMPORTANT: Keep the titles of items that the instruction does not ask you to change EXACTLY as they are — the user's completion progress is matched by item title.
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
