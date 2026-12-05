import { z } from 'zod';
import type { VideoProject, Scene } from '../src/types.js';
const inputSchema = z.object({ idea: z.string(), duration: z.number(), aspectRatio: z.enum(['9:16','16:9','1:1','4:5']) });
const planSchema = z.object({ title: z.string().min(2), script: z.string().min(20), visualBible: z.string().min(10), scenes: z.array(z.object({ title: z.string(), start: z.number(), duration: z.number(), narration: z.string(), visual: z.string(), camera: z.string(), onScreenText: z.string(), color: z.string().optional(), transition: z.string().optional() })).min(2).max(12) });
export function makePlanPrompt(input: z.infer<typeof inputSchema>): string {
  return `You are a documentary production planner, not a research browser. Do not invent citations or claim facts are verified. Return only JSON with keys title, script, visualBible, scenes. Create a useful ${input.duration}-second ${input.aspectRatio} storyboard for this idea: ${input.idea}. Keep narration concise and time the scenes to cover the complete duration without overlap. Each scene needs title, start (seconds), duration (seconds), narration, visual, camera, onScreenText, color (hex), transition. Use restrained and narratively motivated motion. Mark uncertain factual claims in the visualBible or narration as requiring source verification. No markdown fences.`;
}
export function parsePlan(raw: string, input: z.infer<typeof inputSchema>): VideoProject {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  let data: unknown;
  try { data = JSON.parse(cleaned); } catch { throw new Error('The model response was not valid JSON. No project was created; retry or select another model.'); }
  const plan = planSchema.safeParse(data);
  if (!plan.success) throw new Error('The model returned an incomplete or invalid scene plan. No project was created.');
  const scenes: Scene[] = plan.data.scenes.map((scene,index) => ({ id: `scene-${index+1}-${crypto.randomUUID().slice(0,8)}`, title: scene.title.slice(0,100), start: Math.max(0,Math.min(input.duration,scene.start)), duration: Math.max(1,Math.min(input.duration,scene.duration)), narration: scene.narration.slice(0,1500), visual: scene.visual.slice(0,500), camera: scene.camera.slice(0,80), onScreenText: scene.onScreenText.slice(0,120), color: /^#[0-9a-f]{6}$/i.test(scene.color??'')?scene.color!:'#b69a66', transition: (scene.transition??'Cross dissolve').slice(0,80) }));
  return { schemaVersion:1, id:crypto.randomUUID(), title:plan.data.title.slice(0,100), idea:input.idea, duration:input.duration, aspectRatio:input.aspectRatio, engine:'cinematic-code', visualBible:plan.data.visualBible.slice(0,3000), script:plan.data.script.slice(0,12000), scenes, updatedAt:new Date().toISOString() };
}
