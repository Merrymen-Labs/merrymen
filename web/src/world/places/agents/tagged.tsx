"use client";
/** A LITTLE LABEL AT SOMEBODY'S FEET, for whoever was touched at the fire: who that is, how they are, and the way to them. */
import type { ReactNode } from "react";
import { Pin } from "../../frame/hill";

export function Tagged({ id, children }: { id: string; children: ReactNode }) {
  return <Pin at={id} dy={150} keep={26} className="ag-tie" else={{ x: 0.5, y: 0.8 }}><span className="ag-tie-in">{children}</span></Pin>;
}
