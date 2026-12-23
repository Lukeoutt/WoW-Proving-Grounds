// Only build configuration and tests read the file system. Keep the browser project
// independent of the full Node type definitions.
declare module 'node:fs' {
  export function existsSync(path: string): boolean
  export function readFileSync(path: string, encoding: 'base64'): string
}
