"use client";
/** WHAT THE DESK SAYS ABOUT THE LAST PRESS: what went wrong, or that it should wait a moment. Right where it was pressed. */
export const Told = ({ d }: { d: { error: string; notice: string } }) => <>
  {d.error && <p className="hut-bad" role="alert">{d.error}</p>}
  <div role="status" aria-live="polite">{d.notice && <p className="hut-said">{d.notice}</p>}</div>
</>;
