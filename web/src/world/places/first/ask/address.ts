/** WHERE A QUESTION STANDS: `/create#ask` opens the talk, `/create#ask-lose` with that question. So light that every page may have it. */
/** The question an address names, null for the talk itself, undefined where it is another page. */
export function askOf(open: string | null): string | null | undefined { const m = open?.match(/^ask(?:-(\w{1,20}))?$/i); return m ? m[1]?.toLowerCase() ?? null : undefined; }
export const askHref = (id?: string | null): string => (id ? `/create#ask-${id}` : "/create#ask");
