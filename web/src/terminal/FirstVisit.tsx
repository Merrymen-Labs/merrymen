"use client";

import { Compass } from "lucide-react";
import type { Screen } from "./live";
import { LanguagePicker } from "./LanguagePicker";
import { useT } from "@/lib/i18n";
import { STOPS, useTour, type TourProps } from "@/world/logic/useTour";

export { ESSENTIAL_STOP_INDICES, STOPS } from "@/world/logic/useTour";

/**
 * THE TOUR, DRAWN. Its stops, the place it keeps, what it points at and its
 * keys are in world/logic/useTour.ts.
 */

export function FirstVisit({
  tenant = null,
  ...props
}: {
  tenant?: string | null;
  layoutKey?: string;
  /** Does it open by itself for somebody who has never seen it? See useTour. */
  autoStart?: boolean;
  onScreen: (screen: Screen) => void;
  onQuestion: () => void;
  onExplore?: (section: "markets" | "agents" | "feed" | "board") => void;
}) {
  const owner = tenant?.toLowerCase() ?? null;
  return <AccountTour key={owner ?? "anonymous"} tenant={owner} {...props} />;
}

function AccountTour(props: TourProps) {
  const t = useT();
  const {
    phase, step, sequence, position, stop, last, spot, style, topicsOpen, syncFailed, rootRef, cardRef,
    finish, replay, retrySync, toggleTopics, chooseTopic, back, next,
  } = useTour(props);

  if (phase === "nothing") return null;

  if (phase === "closed") {
    return (
      <div className="tour-relaunch">
        {/*
          Beside the tour rather than inside Settings, which is five taps in
          behind an English label. A reader who cannot navigate there is exactly
          the reader the picker is for.
        */}
        <LanguagePicker />
        <button
          type="button"
          onClick={replay}
        >
          <Compass size={14} />
          {t("tour.relaunch")}
        </button>
        {syncFailed && <span role="status">{t("tour.savedLocally")} <button type="button" onClick={retrySync}>{t("tour.retrySync")}</button></span>}
      </div>
    );
  }

  return (
    <div ref={rootRef} tabIndex={-1} className="tour-root" role="dialog" aria-modal="true" aria-label={t("tour.dialogLabel")}>
      {spot ? (
        <div
          className="tour-spot"
          style={{ top: spot.top - 6, left: spot.left - 6, width: spot.width + 12, height: spot.height + 12 }}
        />
      ) : (
        <div className="tour-scrim" />
      )}
      <section ref={cardRef} className="tour-card" style={style}>
        <header>
          {/*
            ON THE FIRST SCREEN, not behind it. The picker used to live only in
            the dismissed state, so the one reader it exists for had to get past
            twenty-six stops of English prose to reach the control that would
            have let them read any of it.
          */}
          <LanguagePicker />
          <span className="tour-count">
            {position + 1} / {sequence.length}
          </span>
          <button type="button" className="tour-skip" onClick={finish}>
            {t("tour.skip")}
          </button>
        </header>
        <h2>{t(stop.titleKey)}</h2>
        <p>{t(stop.copyKey)}</p>
        <button type="button" className="tour-back" aria-expanded={topicsOpen} onClick={toggleTopics}>{t("tour.topics")}</button>
        {topicsOpen && <nav className="tour-topics" aria-label="Tutorial topics">{STOPS.map((topic, i) => <button type="button" key={topic.titleKey} aria-current={i === step ? "step" : undefined} onClick={() => chooseTopic(i)}>{i + 1}. {t(topic.titleKey)}</button>)}</nav>}
        <footer>
          <span className="tour-buttons">
            <button type="button" className="tour-back" onClick={back} disabled={position === 0}>
              {t("tour.back")}
            </button>
            <button type="button" className="tour-next" onClick={next}>
              {last ? t("tour.finish") : t("tour.next")}
            </button>
          </span>
        </footer>
      </section>
    </div>
  );
}
