"use client";
import { OnHill, InSky } from "../../frame/hill";
import { useFrame, useWorld } from "../../frame/frame";
import { Big, Gold, Say, Why } from "../../kit";
import { useEffect } from "react";
import { lookFrom } from "../../look";
export default function Home() {
  const world = useWorld(), { here } = useFrame();
  useEffect(() => { world.go("home", ""); world.him(lookFrom(1), { pose: "you" }); }, [world]);
  return <><InSky><Big label="Worth">$21.40</Big></InSky><OnHill label="Home" top={here.page ? "half" : "rest"}><Say as="h1">Bought <Gold href="#">$5</Gold> of <Gold href="#">PEPE</Gold> just now.</Say><Why>Volume came back after two flat days, and I still had room under the day's limit.</Why></OnHill></>;
}
