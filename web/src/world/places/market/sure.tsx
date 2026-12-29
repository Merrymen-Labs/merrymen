/** HOW SURE THE SCOUT IS: five small lanterns, as many lit as it said. An order in which to look, and never a size. */
export function Sure({ n, said }: { n: number; said: string }) {
  return <span className="mk-sure" role="img" aria-label={said}>{[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 20 27" width={17} height={23} aria-hidden="true" focusable="false">
    <path d="M10 1.5V5M10 22V25.5" stroke="#120f12" strokeWidth={2.4} strokeLinecap="round" /><path d="M10 5C15.5 5 18 9 18 13.5C18 18 15.5 22 10 22C4.5 22 2 18 2 13.5C2 9 4.5 5 10 5Z" fill={i <= n ? "#ffc93c" : "#5a3a78"} stroke="#120f12" strokeWidth={2.4} />
    {i <= n ? <path d="M10 9C13 12 13.4 14.5 12.6 16.6C12 18.3 8 18.3 7.4 16.6C6.6 14.5 7 12 10 9Z" fill="#fff3c4" /> : null}</svg>)}</span>;
}
