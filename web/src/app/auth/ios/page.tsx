import type { Metadata } from "next";
import "@/world/world.css";
import "@/world/places/outside/outside.css";
import { Outside } from "@/world/places/outside/Outside";

export const metadata: Metadata = { title: "Return to Merrymen", referrer: "no-referrer", robots: { index: false, follow: false } };

/** The iPhone takes this address out of the sign-in sheet before it is ever loaded. Whoever sees the page has come here some other way. */
export default function IosAuthPage() {
  return <Outside title="Return to Merrymen" who="call" short>
    <p>This sign-in didn’t finish. Close this window and start again in the Merrymen app.</p>
    <p><a href="/home">Open Merrymen on the web</a></p>
  </Outside>;
}
