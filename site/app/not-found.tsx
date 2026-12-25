import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/world/Page";

export const metadata: Metadata = { title: "There is no such page", robots: { index: false } };

/** An address nobody lives at. Somebody waves from where people are. */
export default function NotFound() {
  return (
    <Page title="Nobody lives here." who="a68" says="Over here!" plain
      lead="There is no page at this address. It may have moved, or it was typed wrong.">
      <div className="ways">
        <Link className="board" href="/">To the start</Link>
        <a className="look" href="https://app.merrymen.dev/home">Look around in the app</a>
      </div>
    </Page>
  );
}
