/** THE ONE CLOCK OF THESE PAGES: how long ago something was, looked at three times a minute. */
import { useEffect, useState } from "react";

export function useMinute(): number { const [n, set] = useState(() => Date.now()); useEffect(() => { const t = setInterval(() => set(Date.now()), 20_000); return () => clearInterval(t); }, []); return n; }
