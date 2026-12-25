// A metadata-only stub: (app)/layout.tsx mounts the app and reads the address. It exists so that /money survives a
// refresh and a shared link.
export const metadata = { title: "Money · Merrymen" };
export const dynamic = "force-dynamic";
export default function Page() { return null; }
