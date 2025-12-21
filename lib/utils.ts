import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Removes persistent 'undefined' values from an object to make it Firestore-compatible.
 * Firestore throws an error if 'undefined' is passed as a value.
 */
export function removeUndefined<T>(obj: T): T {
  // JSON.stringify removes keys with undefined values
  return JSON.parse(JSON.stringify(obj));
}

export function sanitizeFetched(obj: any): any {
  if (obj === null || obj === undefined) return undefined;
  if (typeof obj !== "object") return obj;

  const newObj: any = Array.isArray(obj) ? [] : {};
  for (const key in obj) {
    const value = obj[key];
    if (value === null) {
      // Convert null to undefined for our TS interfaces not expecting null
      // newObj[key] = undefined; // Actually better to just not set it?
    } else if (typeof value === "object") {
      newObj[key] = sanitizeFetched(value);
    } else {
      newObj[key] = value;
    }
  }
  return newObj;
}
