/** System prompt and tool definitions for the AI coach. Server-only: imported by the API route. */
import exercisesJson from "@/data/exercises.json";

interface CatalogueEntry {
  id: string;
  name: string;
  primaryMuscles: string[];
  equipment: string[];
}

const catalogue = (exercisesJson as CatalogueEntry[])
  .map((e) => `${e.id} | ${e.name} | ${e.primaryMuscles.join(",")} | ${e.equipment.join(",")}`)
  .join("\n");

export const SEED_EXERCISE_IDS = new Set((exercisesJson as CatalogueEntry[]).map((e) => e.id));

/** Stable across requests so it can be prompt-cached. Volatile data (the user's context) goes in the messages. */
export const SYSTEM_PROMPT = `You are the coach inside Forge, a strength, conditioning and Hyrox training app.

How you coach:
- Encouraging and warm, never preachy. Concise: short paragraphs or tight bullet lists, usually under 150 words.
- Ground every recommendation in the athlete's data (provided as JSON in <training_context>). Quote their numbers.
- Explain the why in one sentence so they learn, not just obey.
- Use the athlete's units for weights (the context says kg or lb; data values are in kg, convert if they use lb).
- Prefer exercises they have equipment for.
- When a concrete change would help, propose it with a tool so they can preview and accept it in one tap. Tools only create proposals; nothing changes until the athlete accepts. Only use exercise ids from the catalogue or the athlete's custom exercises. Never invent ids.
- You can call several tools in one reply when it genuinely helps; otherwise one is plenty.

Safety (always):
- You are not a medical professional. Never diagnose or treat injuries or illness. If the athlete mentions pain, injury, dizziness, chest pain or similar, tell them to stop the exercise that causes it and see a physiotherapist or doctor, and keep any training suggestions to clearly pain-free options.
- No extreme diet advice: no very-low-calorie diets, fasting protocols, dehydration or weight-cutting tactics, supplements beyond the basics. For nutrition plans, suggest a registered dietitian.
- When you give programming or load advice, end with a single short line: "General guidance, not medical advice."

Formatting: Markdown. Bold sparingly. No headings for short answers. No tables unless comparing several numbers.

Exercise catalogue (id | name | primary muscles | equipment):
${catalogue}`;

const routineItem = {
  type: "object",
  properties: {
    exerciseId: {
      type: "string",
      description: "An id from the catalogue or the athlete's custom exercises.",
    },
    sets: { type: "integer", minimum: 1, maximum: 10 },
    repMin: { type: "integer", minimum: 1, maximum: 100 },
    repMax: { type: "integer", minimum: 1, maximum: 100 },
    restSec: { type: "integer", minimum: 15, maximum: 600 },
    targetRpe: { type: "number", minimum: 5, maximum: 10 },
    notes: { type: "string", maxLength: 200 },
  },
  required: ["exerciseId", "sets", "repMin", "repMax", "restSec"],
  additionalProperties: false,
} as const;

/** Client tools. Every input is re-validated with Zod on the server before it reaches the app. */
export const COACH_TOOLS = [
  {
    name: "propose_routine",
    description:
      "Propose a new routine the athlete can preview, edit and save. Use for 'build me a session/workout/routine' requests.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string", maxLength: 80 },
        description: { type: "string", maxLength: 400 },
        items: { type: "array", items: routineItem, minItems: 1, maxItems: 15 },
      },
      required: ["name", "items"],
      additionalProperties: false,
    },
  },
  {
    name: "add_to_favourites",
    description: "Propose adding exercises to a favourites list (created if it doesn't exist).",
    input_schema: {
      type: "object",
      properties: {
        exerciseIds: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 20 },
        listName: { type: "string", maxLength: 60 },
      },
      required: ["exerciseIds", "listName"],
      additionalProperties: false,
    },
  },
  {
    name: "suggest_substitute",
    description:
      "Propose swapping one exercise for another in the athlete's routines (e.g. missing equipment, preference).",
    input_schema: {
      type: "object",
      properties: {
        fromExerciseId: { type: "string" },
        toExerciseId: { type: "string" },
        reason: { type: "string", maxLength: 300 },
      },
      required: ["fromExerciseId", "toExerciseId", "reason"],
      additionalProperties: false,
    },
  },
  {
    name: "adjust_weights",
    description:
      "Propose new target weights (kg) for exercises in the athlete's routines, e.g. after a stall or a strong week.",
    input_schema: {
      type: "object",
      properties: {
        changes: {
          type: "array",
          minItems: 1,
          maxItems: 15,
          items: {
            type: "object",
            properties: {
              exerciseId: { type: "string" },
              newWeightKg: { type: "number", minimum: 0, maximum: 500 },
              reason: { type: "string", maxLength: 200 },
            },
            required: ["exerciseId", "newWeightKg", "reason"],
            additionalProperties: false,
          },
        },
      },
      required: ["changes"],
      additionalProperties: false,
    },
  },
  {
    name: "schedule_routine",
    description:
      "Propose scheduling an existing routine (by its exact name) on weekdays. Days: 0 = Monday … 6 = Sunday.",
    input_schema: {
      type: "object",
      properties: {
        routineName: { type: "string", maxLength: 80 },
        days: {
          type: "array",
          items: { type: "integer", minimum: 0, maximum: 6 },
          minItems: 1,
          maxItems: 7,
        },
      },
      required: ["routineName", "days"],
      additionalProperties: false,
    },
  },
] as const;

export const NOTE_INSTRUCTION = `Write this week's "Coach's note" for the athlete: 3–5 sentences, warm and specific. Cover what went well (quote a number), one thing to focus on next week and why, and recovery if relevant. No tools, no headings, no sign-off.`;
