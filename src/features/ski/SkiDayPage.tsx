import { useEffect, useMemo, useState } from "react";
import {
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  useIonAlert,
  useIonToast,
  useIonViewDidEnter,
} from "@ionic/react";
import {
  analyticsOutline,
  arrowUpOutline,
  listOutline,
  shareOutline,
  speedometerOutline,
  timeOutline,
  trashOutline,
} from "ionicons/icons";

import {
  formatDuration,
  formatKcal,
  formatKm,
  formatKmh,
  formatLongDate,
  formatMeters,
  formatNumber,
  NBSP,
} from "../../core/format";
import type { DayKey } from "../../core/dates";
import {
  ACTIVITY_NAMES,
  DIFFICULTY_NAMES,
  type Activity,
  type LiftRide,
  type RunSummary,
} from "./types";
import { areaName } from "./areas";
import { analyzeTrack, type TrackAnalysis } from "./engine/analyze";
import {
  dayGpx,
  deleteSkiDay,
  loadDayPoints,
  recomputeSkiDay,
  skiDataOrUndefined,
  useDayTracks,
  useSkiDay,
} from "./skiStore";
import { Card } from "../../ui/Card";
import { LineChart } from "../../ui/LineChart";
import { Page } from "../../ui/Page";
import { RankedBars } from "../../ui/RankedBars";
import { StatTile } from "../../ui/StatTile";
import "./ski.css";

const time = (t: number) =>
  new Date(t).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });
const minutes = (a: number, b: number) =>
  Math.max(1, Math.round((b - a) / 60_000));

export function SkiDayPage({ date }: { date: DayKey }) {
  const day = useSkiDay(date);
  const tracks = useDayTracks(date);
  const [analysis, setAnalysis] = useState<TrackAnalysis | null>(null);
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const [entered, setEntered] = useState(false);
  const [rev, setRev] = useState(0);
  useIonViewDidEnter(() => setEntered(true));

  // Spur erst nach der Einblende-Animation auswerten (für das Höhenprofil)
  useEffect(() => {
    if (!entered) return;
    let cancelled = false;
    void (async () => {
      const [points, data] = await Promise.all([
        loadDayPoints(date),
        skiDataOrUndefined(),
      ]);
      const a = analyzeTrack(points, data);
      if (!cancelled) setAnalysis(a);
    })();
    return () => {
      cancelled = true;
    };
  }, [date, entered, tracks?.length, rev]);

  const profile = useMemo(() => {
    if (!analysis) return [];
    const { t, ele } = analysis.track;
    const step = Math.max(1, Math.floor(t.length / 240));
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < t.length; i += step)
      out.push({ x: t[i]!, y: Math.round(ele[i]!) });
    return out;
  }, [analysis]);

  if (day === undefined)
    return (
      <Page title="Skitag" backText="Ski">
        <p />
      </Page>
    );
  if (day === null) {
    return (
      <Page title="Skitag" backText="Ski">
        <p className="gf-secondary">Dieser Skitag wurde gelöscht.</p>
      </Page>
    );
  }

  const share = async () => {
    const name = `Ski ${areaName(day.areaId)} ${date}`;
    const gpx = await dayGpx(date, name);
    const file = new File([gpx], `gipfelform-ski-${date}.gpx`, {
      type: "application/gpx+xml",
    });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch {
        return; // abgebrochen
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const recompute = async () => {
    await recomputeSkiDay(date);
    setRev((r) => r + 1);
    void presentToast({
      message: "Neu ausgewertet.",
      duration: 1800,
      position: "top",
    });
  };

  const remove = () =>
    presentAlert({
      header: "Skitag löschen?",
      message: "Die Aufzeichnung und alle Werte dieses Tages werden entfernt.",
      buttons: [
        { text: "Abbrechen", role: "cancel" },
        {
          text: "Löschen",
          role: "destructive",
          handler: () => void deleteSkiDay(date),
        },
      ],
    });

  const runs = day.runList ?? [];
  const lifts = day.liftList ?? [];
  const sources = new Set(
    (tracks ?? []).map((t) =>
      t.source === "gpx"
        ? "GPX-Import"
        : t.source === "native"
          ? "App (Hintergrund)"
          : "Live",
    ),
  );
  const timeItems = (Object.keys(ACTIVITY_NAMES) as Activity[])
    .map((k) => ({ name: ACTIVITY_NAMES[k], value: day.timeMin[k] }))
    .filter((i) => i.value > 0);

  return (
    <Page
      title="Skitag"
      subtitle={`${areaName(day.areaId)} · ${formatLongDate(date)}${sources.size ? ` · ${[...sources].join(", ")}` : ""}`}
      backText="Ski"
    >
      {day.gapMin !== undefined && day.gapMin > 0 && (
        <p className="gf-gap-note">
          Die Aufzeichnung hatte Lücken ({formatDuration(day.gapMin)}).
          Bergfahrten dazwischen sind ergänzt; Strecke und Tempo können fehlen.
        </p>
      )}
      <Card mod="mod-ski" icon={speedometerOutline} title="Tageswerte">
        <div className="gf-ski-kpis-wrap">
          <div className="gf-ski-kpis">
            <StatTile label="Abfahrten" value={formatNumber(day.runs)} />
            <StatTile
              label="Höhenmeter"
              value={formatMeters(day.verticalDownM)}
              detail="bergab"
            />
            <StatTile
              label="Strecke"
              value={formatKm(day.distanceKm)}
              detail={`${formatKm(day.pisteKm)} auf Pisten`}
            />
            <StatTile label="Max-Tempo" value={formatKmh(day.maxSpeedKmh)} />
            <StatTile label="Ø Abfahrt" value={formatKmh(day.avgDownhillKmh)} />
            <StatTile
              label="Liftfahrten"
              value={formatNumber(day.lifts)}
              detail={`${formatMeters(day.verticalUpM)} bergauf`}
            />
            <StatTile
              label="Höchster Punkt"
              value={formatMeters(day.highestM)}
            />
            <StatTile
              label="Längste Abfahrt"
              value={formatKm(day.longestRunM / 1000)}
            />
            <StatTile
              label="Steilste Stelle"
              value={`${formatNumber(day.steepestPct)}${NBSP}%`}
            />
            {day.extraKcal > 0 && (
              <StatTile
                label="Mehrverbrauch"
                value={formatKcal(day.extraKcal)}
                detail="fließt ins Kalorienziel"
              />
            )}
          </div>
        </div>
      </Card>

      {timeItems.length > 0 && (
        <Card
          mod="mod-ski"
          icon={timeOutline}
          title="Zeit"
          meta={formatDuration(
            Object.values(day.timeMin).reduce((a, b) => a + b, 0),
          )}
        >
          <RankedBars items={timeItems} color="var(--gf-ski)" unit="Minuten" />
        </Card>
      )}

      {profile.length > 2 && (
        <Card mod="mod-ski" icon={analyticsOutline} title="Höhenprofil">
          <LineChart
            points={profile}
            label="Höhe über den Tag"
            formatY={(y) => `${formatNumber(y)}${NBSP}m`}
            formatX={time}
            color="var(--gf-ski)"
          />
        </Card>
      )}

      {runs.length > 0 && (
        <Card
          mod="mod-ski"
          icon={listOutline}
          title="Abfahrten"
          meta={plural2(runs.length)}
        >
          <IonList inset className="gf-plain-list" aria-label="Abfahrten">
            {runs.map((r, i) => (
              <RunItem key={r.startT} run={r} index={i + 1} />
            ))}
          </IonList>
        </Card>
      )}

      {lifts.length > 0 && (
        <Card mod="mod-ski" icon={arrowUpOutline} title="Liftfahrten">
          <IonList inset className="gf-plain-list" aria-label="Liftfahrten">
            {lifts.map((l) => (
              <LiftItem key={l.startT} lift={l} />
            ))}
          </IonList>
        </Card>
      )}

      <Card mod="mod-neutral" title="Aufzeichnung">
        <IonList inset className="gf-plain-list" aria-label="Aktionen">
          <IonItem
            button
            detail={false}
            lines="full"
            onClick={() => void share()}
          >
            <IonLabel>Als GPX teilen</IonLabel>
            <IonNote slot="end" aria-hidden="true">
              <IonIconInline icon={shareOutline} />
            </IonNote>
          </IonItem>
          <IonItem
            button
            detail={false}
            lines="full"
            onClick={() => void recompute()}
          >
            <IonLabel>Neu auswerten</IonLabel>
          </IonItem>
          <IonItem button detail={false} lines="none" onClick={remove}>
            <IonLabel color="danger">Skitag löschen</IonLabel>
            <IonNote slot="end" aria-hidden="true">
              <IonIconInline icon={trashOutline} />
            </IonNote>
          </IonItem>
        </IonList>
      </Card>
    </Page>
  );
}

const plural2 = (n: number) =>
  `${formatNumber(n)}${NBSP}${n === 1 ? "Abfahrt" : "Abfahrten"}`;

function IonIconInline({ icon }: { icon: string }) {
  return <IonIcon icon={icon} />;
}

function RunItem({ run, index }: { run: RunSummary; index: number }) {
  const name = run.pisteName ?? "Abseits markierter Pisten";
  return (
    <IonItem lines="full">
      <IonLabel>
        <h3>
          {run.difficulty && (
            <span
              className={`gf-diff d-${run.difficulty}`}
              role="img"
              aria-label={DIFFICULTY_NAMES[run.difficulty]}
            />
          )}
          {index}. {name}
        </h3>
        <p className="gf-run-meta">
          {formatKm(run.distanceM / 1000)} · {formatMeters(run.verticalM)} ·
          max.{NBSP}
          {formatKmh(run.maxKmh)} ·{" "}
          {formatDuration(minutes(run.startT, run.endT))}
        </p>
      </IonLabel>
      <IonNote slot="end" className="gf-num">
        {time(run.startT)}
      </IonNote>
    </IonItem>
  );
}

function LiftItem({ lift }: { lift: LiftRide }) {
  return (
    <IonItem lines="full">
      <IonLabel>
        <h3>{lift.liftName ?? "Lift"}</h3>
        <p className="gf-run-meta">
          +{formatMeters(lift.verticalM)} ·{" "}
          {formatDuration(minutes(lift.startT, lift.endT))}
          {lift.queueSec >= 60
            ? ` · ${formatDuration(lift.queueSec / 60)} angestanden`
            : ""}
          {lift.inferred ? " · ergänzt" : ""}
        </p>
      </IonLabel>
      <IonNote slot="end" className="gf-num">
        {time(lift.startT)}
      </IonNote>
    </IonItem>
  );
}
