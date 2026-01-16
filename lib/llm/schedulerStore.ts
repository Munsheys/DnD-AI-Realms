import { AIScheduler } from "./aiScheduler";

/**
 * Shared in-memory store for active schedulers.
 * Moving this out of route.ts files to prevent Next.js build errors 
 * regarding "requested export not found".
 */
export const activeSchedulers = new Map<string, AIScheduler>();
