import type { ReactNode } from "react";

/** THE GROUND the words stand on: grass along its upper edge, and below, where it is torn off, the next country. */
export function Hill({ children, className, foot = true }: { children: ReactNode; className?: string; foot?: boolean }) {
  return <div className={`hill ${className ?? ""}`}><i className="turf" aria-hidden="true" /><div className="hill-in">{children}</div>{foot ? <i className="tear" aria-hidden="true" /> : null}</div>;
}
