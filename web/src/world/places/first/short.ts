/** The words of others, short enough for a piece of paper beside a head: cut between two words, with a sign that there is more. */
export function short(text: string, most: number): string {
  const t = text.replace(/\s+/g, " ").trim(); if ([...t].length <= most) return t;
  const cut = [...t].slice(0, most).join(""), end = cut.lastIndexOf(" "); return `${(end > most * 0.5 ? cut.slice(0, end) : cut).replace(/[\s.,;:!?…-]+$/u, "")}…`;
}
