"use client";
/** SETTINGS: his tent. The form is read once and stays while one walks between its things and the mirror. */
import { useFrame } from "../../frame/frame";
import { Tented } from "./form";
import { Mirror } from "./face";
import { Front } from "./front";

export default function Settings() {
  const { here } = useFrame();
  return <Tented>{(phase, look, mine) => (here.page === "face" ? <Mirror phase={phase} mine={mine} /> : <Front phase={phase} look={look} mine={mine} />)}</Tented>;
}
