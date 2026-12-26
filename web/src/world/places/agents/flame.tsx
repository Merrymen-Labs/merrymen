"use client";
/** A FLAME TO LIKE BY. Dark until it is lit; the number stands beside it only when somebody counted it. Who cannot like is told why in the row, not by a dead picture. */
import { useEffect, useRef, useState } from "react";
import { Art, play } from "../../kit";
import { Touch, buzz, cx } from "../../kit/touch";
import type { NewsRow } from "../../logic/news-rows";
import { useWords } from "../../words";
import { AGENTS } from "./words";

export function Flame({ like, of, onLike, onCannot }: { like: NonNullable<NewsRow["like"]>; /** Whose words. */ of: string; onLike: ((postId: string, on: boolean) => void) | null; onCannot: () => void }) {
  const say = useWords("agents", AGENTS), lit = like.mine === true, was = useRef(lit), [up, setUp] = useState(0);
  // It flares up under the finger, and only when it was lit here and now.
  useEffect(() => { if (lit && !was.current) setUp((n) => n + 1); was.current = lit; }, [lit]);
  const press = () => { if (!onLike) { onCannot(); return; } if (!lit) { buzz(12); play("tick", 0.8); } onLike(like.postId, !lit); };
  return <Touch className={cx("ag-flame", lit && "ag-flame-lit")} onPress={press} pressed={onLike ? lit : undefined} label={say(like.count === null ? "like" : like.count === 1 ? "like1" : "likes", { name: of, n: like.count ?? 0 })}>
    <span className="ag-flame-i" key={up} data-up={up || undefined}><Art name={lit ? "flame" : "flameOff"} size={30} />{up > 0 && [0, 1, 2, 3, 4].map((i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</span>
    {like.count ? <b>{like.count}</b> : null}
  </Touch>;
}
