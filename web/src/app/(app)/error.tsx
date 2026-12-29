"use client";
/** A page fell over. No figure is shown from memory here: only that the money did not move because a page broke. */
import "@/world/world.css";
import "@/world/places/outside/outside.css";
import { Aside, Plate } from "@/world/kit/plate";
import { Say } from "@/world/kit/say";
import { Outside } from "@/world/places/outside/Outside";

export default function PageError({ reset }: { reset: () => void }) {
  return <Outside title="This page broke." who="startle" short>
    <Say as="p" size="m">Your money is where it was.</Say>
    <div className="o-acts"><Plate onPress={reset}>Try again</Plate><Aside href="/">Home</Aside></div>
  </Outside>;
}
