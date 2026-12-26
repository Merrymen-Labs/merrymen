"use client";
/**
 * ONE PLACE THAT BREAKS MUST NOT TAKE THE REST WITH IT. The rope that stops him, the way to the other places and the talk
 * stay where they are; on the hill it says that this page did not open, and that the money did not move because of it.
 *
 * A script that is gone (a new version went out while this tab was open) cannot come back by drawing again: then the page
 * is fetched anew. A class, because a hook cannot catch what goes wrong while something is drawn.
 */
import { Component, type ErrorInfo, type ReactNode } from "react";
import { Say, Trouble } from "../kit";
import { useWords } from "../words";
import { WORLD } from "../words-world";
import { OnHill } from "./hill";

/** What browsers call it when a piece of script is no longer there. */
export const gone = (e: unknown) => /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|importing a module script|module script failed/i.test(`${(e as Error | null)?.name} ${(e as Error | null)?.message}`);

type Props = { /** For the console: which part. */ name: string; /** When this changes, what broke is tried once more. */ at?: string; children: ReactNode; /** Instead of it. Nothing at all where a picture failed. */ broken?: (again: () => void) => ReactNode };
export class Fence extends Component<Props, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) { return { error: error ?? new Error("unknown") }; }
  // The message and the stack of parts, and nothing else: no figures, no account.
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(`[${this.props.name}] did not draw`, error?.message, info.componentStack); }
  componentDidUpdate(was: Props) { if (this.state.error !== null && was.at !== this.props.at) this.setState({ error: null }); }
  again = () => { if (gone(this.state.error)) location.reload(); else this.setState({ error: null }); };
  render() { return this.state.error === null ? this.props.children : (this.props.broken?.(this.again) ?? null); }
}

/** What stands on the hill instead of a place that did not open. */
export function Broken({ again }: { again: () => void }) {
  const say = useWords("world", WORLD); return <OnHill label={say("broke")} className="fbroken"><Say size="l">{say("broke")}</Say><Trouble onRetry={again}>{say("brokeWhy")}</Trouble></OnHill>;
}
