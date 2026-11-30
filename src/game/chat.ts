import { z } from "zod";

export const CHAT_MAX_LENGTH = 240;
export const CHAT_COOLDOWN_MS = 1000;
export const chatBodySchema = z.string().trim().min(1).max(CHAT_MAX_LENGTH);
export function canSendChat(body: string, lastSent: number, now: number) {
  return chatBodySchema.safeParse(body).success && now - lastSent >= CHAT_COOLDOWN_MS;
}