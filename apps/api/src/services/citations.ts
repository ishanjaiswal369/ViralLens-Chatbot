// Keeps only citations like [1] that point to a real source.
export function cleanCitations(text: string, allowed: number[]) {
  const used = new Set<number>();
  const cleaned = text
    // some models write 【1†...】 or [1, 2]: turn both into the [1][2] style
    .replace(/【(\d{1,2})[^】]*】/g, '[$1]')
    .replace(/\[(\d{1,2}(?:\s*,\s*\d{1,2})+)\]/g, (_match, list: string) =>
      list
        .split(',')
        .map((number) => `[${number.trim()}]`)
        .join(''),
    )
    .replace(/ ?\[(\d{1,2})\]/g, (match, number: string) => {
      if (!allowed.includes(Number(number))) return '';
      used.add(Number(number));
      return match;
    });

  return { text: cleaned.trim(), numbers: [...used].sort((a, b) => a - b) };
}
