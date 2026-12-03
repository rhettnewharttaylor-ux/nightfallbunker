import { z } from "zod";
import { CAMERA_VIEWS } from "./camera";

export const preferencesSchema = z.object({
  cameraView: z.enum(CAMERA_VIEWS).default("first"),
  fov: z.number().min(60).max(100).default(75),
  sensitivity: z.number().min(0.5).max(2.5).default(1),
  volume: z.number().min(0).max(1).default(0.35),
  renderDistance: z.number().min(24).max(80).default(48),
  quality: z.enum(["eco", "balanced", "high"]).default("balanced"),
  showCoords: z.boolean().default(false), showFps: z.boolean().default(false),
  showMobCounter: z.boolean().default(false),
  showCrosshair: z.boolean().default(true), invertLook: z.boolean().default(false),
});
export type GamePreferences = z.infer<typeof preferencesSchema>;
export const defaultPreferences = preferencesSchema.parse({});