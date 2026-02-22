export function toTitleCase(value: string) {
  return value
    .toLowerCase()
    .replace(/\b\w/g, c => c.toUpperCase());
}
