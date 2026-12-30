// Deterministic, code-level adjustment for bottle format — NOT left to the LLM.
// Larger formats have a better wine-to-oxygen ratio in the bottle and age more
// slowly, so both the start and end of the drinking window shift later. Applied
// uniformly to every wine of a given format, in both directions, every time —
// tune the years here rather than re-prompting the model.
export const FORMAT_AGING_SHIFT_YEARS: Record<string, number> = {
  '187ml': -1.5,
  '375ml': -1.5,
  '500ml': -0.5,
  '750ml': 0,
  '1L': 0,
  '1.5L': 2.5,
  '3L': 4,
  '4.5L': 6,
  '5L': 6.5,
  '6L': 7,
  '9L': 7.5,
  '12L': 8,
  '15L': 8,
  '18L': 8,
  other: 0,
}

export function formatAgingShift(format: string | null | undefined): number {
  if (!format) return 0
  return FORMAT_AGING_SHIFT_YEARS[format] ?? 0
}

// Takes the 750ml-equivalent window the model researched and shifts it for the
// wine's actual format. Rounds to whole years since drinking windows are not
// that precise anyway.
export function applyFormatShift(
  start: number | null | undefined,
  end: number | null | undefined,
  format: string | null | undefined,
): { start: number | null; end: number | null } {
  const shift = formatAgingShift(format)
  return {
    start: start != null ? Math.round(start + shift) : null,
    end: end != null ? Math.round(end + shift) : null,
  }
}
