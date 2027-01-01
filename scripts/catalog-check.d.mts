export type Source = { kind: string; match?: string }
export function extract(html: string, source: Source, today: string): string[]
export function changes(before: string[], now: string[]): { added: string[]; removed: string[] }
export function disallowed(robots: string, path: string): boolean
