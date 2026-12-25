"use client";

import { useState } from "react";
import { Outside } from "@/world/places/outside/Outside";
import { KnownSignIn } from "@/world/places/outside/SignIn";

/** The existing token + embedded-owner proof, without loading the market dashboard or tour. */
export function AndroidSignIn() {
  const [done, setDone] = useState(false);
  return <Outside title="Sign in to Merrymen" who={done ? "thumb" : "wave"} short>
    <p>Use the same email or X account to return to your agents.</p>
    {done ? <p role="status">Signed in. Returning to Merrymen…</p> : <KnownSignIn directX onDone={() => setDone(true)} />}
  </Outside>;
}
