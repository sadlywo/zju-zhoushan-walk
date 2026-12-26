// The single-file distribution substitutes local Blob URLs before startup.
export function asset(path) {
  return globalThis.campusAssets?.[path] ?? (import.meta.env?.BASE_URL ?? './') + path
}
