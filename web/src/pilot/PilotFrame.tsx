import type { ReactNode } from "react";
import { Outside } from "../world/places/outside/Outside";
import type { Who } from "../world/places/outside/pictures";

/** Both pages of the paper pilot stand outside the app, in the same evening as the others. */
export function PilotFrame({ title, first, who, children }: { title: string; first: string; who: Who; children: ReactNode }) {
  return <Outside title={title} first={first} who={who} long home="/home" foot={<>
    <p>Paper Perps uses simulated funds. Requests need administrator approval. Approval does not grant trading permission.</p>
    <nav aria-label="Pilot navigation"><a href="/perps/join">Paper pilot</a> · <a href="/withdraw?wallet=perps">Withdraw &amp; recover</a></nav>
  </>}>{children}</Outside>;
}
