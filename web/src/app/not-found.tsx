import "@/world/world.css";
import "@/world/places/outside/outside.css";
import { Plate } from "@/world/kit/plate";
import { Say } from "@/world/kit/say";
import { Outside } from "@/world/places/outside/Outside";

export default function NotFound() {
  return <Outside title="This page isn’t here." who="lantern" short>
    <Say as="p" size="m">The link may have changed. Head back home to keep exploring.</Say>
    <div className="o-acts"><Plate href="/">Back to Home</Plate></div>
  </Outside>;
}
