"use client";
/** SETTINGS: his tent. The form is read once and stays while one walks between its things and the mirror. */
import { useFrame } from "../../frame/frame";
import { Tented } from "./form";
import { Front } from "./front";

export default function Settings() {
  const { here } = useFrame(); void here;
  return <Tented>{(phase, look) => <Front phase={phase} look={look} />}</Tented>;
}
