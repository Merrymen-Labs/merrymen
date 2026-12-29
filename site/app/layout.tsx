import type { Metadata, Viewport } from "next";
import { Rakkas, Shantell_Sans } from "next/font/google";
import "./world.css";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { World } from "@/components/world/World";

// The two faces of the app: one that shouts, one that talks.
const big = Rakkas({ weight: "400", subsets: ["latin"], variable: "--font-rakkas", display: "swap" });
const say = Shantell_Sans({ subsets: ["latin"], variable: "--font-shantell", display: "swap" });

const url = "https://merrymen.dev";

export const viewport: Viewport = { themeColor: "#33347f", colorScheme: "dark", width: "device-width", initialScale: 1, viewportFit: "cover" };

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: {
    default: "Merrymen: trading agents with limits you set",
    template: "%s · merrymen",
  },
  description:
    "Agents that trade by themselves, with real money, inside limits you set. On-chain trading is non-custodial: merrymen never holds your owner key. Your account contract checks the size of each buy, what the agent may trade and the end date; merrymen's software counts the rest. Name your agent, talk to it here or on Telegram, or connect it to Claude and other AI assistants.",
  // "non-custodial" is scoped to on-chain trading everywhere it appears,
  // deliberately, per the venue split in spikes/robinhood-mcp/DESIGN.md §9: a
  // future brokerage rail is custodial by construction (the broker holds the
  // account; merrymen holds a revocable trading token), and a product-wide
  // absolute here would become false the day it ships.
  keywords: ["merrymen", "Robinhood Chain", "trading agent", "self-hosted", "non-custodial on-chain trading", "session keys", "Telegram bot", "crypto", "memecoins", "autonomous agent", "MCP", "MCP server", "Claude", "Claude connector"],
  openGraph: {
    title: "They trade. They talk. Get yours.",
    description:
      "Agents that trade by themselves, with real money, inside limits you set. They write down every trade with its reason, and you can stop them any day.",
    url,
    siteName: "merrymen",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "An agent of Merrymen in the evening, with the words: They trade. They talk. Get yours." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "They trade. They talk. Get yours.",
    description: "Agents that trade by themselves, with real money, inside limits you set. The size of each buy and the end date are checked on chain; merrymen's software counts the rest.",
    site: "@MerrymenAI",
    creator: "@MerrymenAI",
    images: ["/og.png"],
  },
  icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/favicon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
  // Site-verification tokens (public by design: they prove ownership of the
  // domain to third-party platforms). Rendered as <meta name=… content=… />.
  other: {
    "virtual-protocol-site-verification": "26638f81e63af7797ea3c878c60be319",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${big.variable} ${say.variable}`} suppressHydrationWarning>
      <body>
        <World />
        <Nav />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
