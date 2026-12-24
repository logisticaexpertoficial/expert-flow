export function limitarZoom(percentual: number) {
  return Math.max(25, Math.min(800, percentual));
}
