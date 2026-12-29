import type { Metadata } from "next";
import { fetchPlans } from "../../lib/developer-gateway";
import { Page } from "@/components/world/Page";
import { DeveloperConsole } from "./DeveloperConsole";
import "./developer.css";

const description = "Create your Merrymen API key, start on the Free plan, download the browser SDK, and build agent creation and chat into your app.";
const image = { url: "/og.png", width: 1200, height: 630, alt: "An agent of Merrymen in the evening, with the words: They trade. They talk. Get yours." };

export const metadata: Metadata = {
  title: "Developers: API and SDK",
  description,
  openGraph: {
    title: "Merrymen API: build agents into your app",
    description,
    url: "https://merrymen.dev/api",
    siteName: "merrymen",
    type: "website",
    images: [image],
  },
  twitter: {
    card: "summary_large_image",
    title: "Merrymen API: build agents into your app",
    description,
    site: "@MerrymenAI",
    images: [image],
  },
};
// The Plans section is rendered here from GET /plans and reused for a minute
// (PLANS_REVALIDATE_SEC); the static table stands in when the gateway cannot answer.
export const revalidate = 60;
const TOC = [["", [["api-keys", "Your keys"], ["plans", "Plans"], ["quickstart", "The first steps"], ["reference", "Every address"], ["essentials", "Good to know"]]]] as const;

export default async function ApiPage() {
  return <Page title="An agent in your app." who="a56" says="You there. Build something." toc={TOC}
    lead="Create agents, set their limits, talk with them. One API, and the whole setup happens inside your app."
    tool={<div className="ways" style={{ margin: 0 }}><a className="board" href="#api-keys">Get a key</a><a className="look" href="/api/developer/sdk">Download the browser SDK</a></div>}>
    <DeveloperConsole initialPlans={await fetchPlans()} />
  </Page>;
}
