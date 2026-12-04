import { useEffect, useMemo, useState } from 'react';
import { IonIcon, IonItem, IonLabel, IonList, IonNote, IonSpinner, useIonAlert, useIonToast } from '@ionic/react';
import {
  analyticsOutline,
  arrowUpOutline,
  documentOutline,
  imageOutline,
  listOutline,
  mapOutline,
  ribbonOutline,
  speedometerOutline,
  timeOutline,
  trashOutline,
} from 'ionicons/icons';
import { useLiveQuery } from 'dexie-react-hooks';

import { db } from '../../core/db';
import { skiSeasonOf, type DayKey } from '../../core/dates';
import { formatDuration, formatKcal, formatKm, formatKmh, formatLongDate, formatMeters, formatNumber, NBSP, plural } from '../../core/format';
import { ACTIVITY_NAMES, DIFFICULTY_NAMES, type Activity, type LiftRide, type RunSummary } from './types';
import { areaName } from './areas';
import { analyzeTrack, type TrackAnalysis } from './engine/analyze';
import type { SkiData } from './engine/skiData';
import { dayGpx, deleteSkiDay, loadDayPoints, recomputeSkiDay, skiDataOrUndefined, useDayTracks, useSkiDay } from './skiStore';
import { newRecordsOn } from './records';
import { renderShareImage, shareFile } from './shareImage';
import { MapAttribution, SkiMapView, SpeedLegend } from './map/SkiMapView';
import { ReplayModal } from './map/ReplayModal';
import { Card } from '../../ui/Card';
import { LineChart } from '../../ui/LineChart';
import { Page } from '../../ui/Page';
import { RankedBars } from '../../ui/RankedBars';
import { StatTile } from '../../ui/StatTile';
import './ski.css';

const time = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const minutes = (a: number, b: number) => Math.max(1, Math.round((b - a) / 60_000));

export function SkiDayPage({ date }: { date: DayKey }) {
  const day = useSkiDay(date);
  const tracks = useDayTracks(date);
  const seasonDays = useLiveQuery(async () => (await db.skiDays.toArray()).filter((d) => skiSeasonOf(d.date) === skiSeasonOf(date)), [date]);
  const [loaded, setLoaded] = useState<{ analysis: TrackAnalysis; data: SkiData | undefined } | null>(null);
  const [replay, setReplay] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();
  const [rev, setRev] = useState(0);

  // Spur erst nach der Einblende-Animation auswerten (für Karte und Höhenprofil)
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        const [points, data] = await Promise.all([loadDayPoints(date), skiDataOrUndefined()]);
        const analysis = analyzeTrack(points, data);
        if (!cancelled) setLoaded({ analysis, data });
      })();
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [date, tracks?.length, rev]);

  const analysis = loaded?.analysis;
  const profile = useMemo(() => {
    if (!analysis) return [];
    const { t, ele } = analysis.track;
    const step = Math.max(1, Math.floor(t.length / 240));
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < t.length; i += step) out.push({ x: t[i]!, y: Math.round(ele[i]!) });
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

  const title = `${areaName(day.areaId)} · ${formatLongDate(date)}`;
  const records = seasonDays ? newRecordsOn(day, seasonDays) : [];

  const shareGpx = async () => {
    const name = `Ski ${areaName(day.areaId)} ${date}`;
    const gpx = await dayGpx(date, name);
    await shareFile(new File([gpx], `gipfelform-ski-${date}.gpx`, { type: 'application/gpx+xml' }), name);
  };

  const shareImage = async () => {
    if (!analysis) return;
    setSharing(true);
    try {
      const blob = await renderShareImage({
        ...(loaded?.data ? { data: loaded.data } : {}),
        track: analysis.track,
        summary: { ...day, ...(analysis.summary.maxSpeedIdx !== undefined ? { maxSpeedIdx: analysis.summary.maxSpeedIdx } : {}) },
        areaName: areaName(day.areaId),
        dateLabel: new Date(`${date}T12:00`).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        dark: matchMedia('(prefers-color-scheme: dark)').matches,
      });
      await shareFile(new File([blob], `gipfelform-skitag-${date}.png`, { type: 'image/png' }), title);
    } finally {
      setSharing(false);
    }
  };

  const recompute = async () => {
    await recomputeSkiDay(date);
    setRev((r) => r + 1);
    void presentToast({ message: 'Neu ausgewertet.', duration: 1800, position: 'top' });
  };

  const remove = () =>
    presentAlert({
      header: 'Skitag löschen?',
      message: 'Die Aufzeichnung und alle Werte dieses Tages werden entfernt.',
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        { text: 'Löschen', role: 'destructive', handler: () => void deleteSkiDay(date) },
      ],
    });

  const runs = day.runList ?? [];
  const lifts = day.liftList ?? [];
  const sources = new Set((tracks ?? []).map((t) => (t.source === 'gpx' ? 'GPX-Import' : t.source === 'native' ? 'App (Hintergrund)' : 'Live')));
  const timeItems = (Object.keys(ACTIVITY_NAMES) as Activity[]).map((k) => ({ name: ACTIVITY_NAMES[k], value: day.timeMin[k] })).filter((i) => i.value > 0);

  return (
    <Page title="Skitag" subtitle={`${title}${sources.size ? ` · ${[...sources].join(', ')}` : ''}`} backText="Ski">
      {records.length > 0 && (
        <section className="gf-record-banner" aria-label="Neue Saisonrekorde">
          <IonIcon icon={ribbonOutline} aria-hidden="true" />
          <div>
            <strong>{records.length === 1 ? 'Neuer Saisonrekord' : `${formatNumber(records.length)} neue Saisonrekorde`}</strong>
            <span>{records.map((r) => `${r.def.label}: ${r.def.format(r.value)}`).join(' · ')}</span>
          </div>
        </section>
      )}
      {day.gapMin !== undefined && day.gapMin > 0 && (
        <p className="gf-gap-note">
          Die Aufzeichnung hatte Lücken ({formatDuration(day.gapMin)}). Bergfahrten dazwischen sind ergänzt; Strecke und Tempo können
          fehlen.
        </p>
      )}

      <Card mod="mod-ski" icon={mapOutline} title="Karte">
        <div className="gf-map-card">
          {analysis && loaded?.data ? (
            <>
              <SkiMapView
                data={loaded.data}
                track={analysis.track}
                {...(analysis.summary.maxSpeedIdx !== undefined ? { maxSpeedIdx: analysis.summary.maxSpeedIdx } : {})}
                maxSpeedKmh={analysis.summary.maxSpeedKmh}
                label={`Karte des Skitags: ${plural(runs.length, 'Abfahrt', 'Abfahrten')}, nach Tempo eingefärbt`}
              />
              <button className="gf-map-tap" onClick={() => setReplay(true)} aria-label="Karte im Vollbild öffnen" />
              <button className="gf-button gf-map-open" onClick={() => setReplay(true)}>
                Wiedergabe
              </button>
            </>
          ) : (
            <div className="gf-map-placeholder" aria-hidden="true" />
          )}
        </div>
        <SpeedLegend />
        <MapAttribution />
      </Card>

      <Card mod="mod-ski" icon={speedometerOutline} title="Tageswerte">
        <div className="gf-ski-kpis-wrap">
          <div className="gf-ski-kpis">
            <StatTile label="Abfahrten" value={formatNumber(day.runs)} />
            <StatTile label="Höhenmeter" value={formatMeters(day.verticalDownM)} detail="bergab" />
            <StatTile label="Strecke" value={formatKm(day.distanceKm)} detail={`${formatKm(day.pisteKm)} auf Pisten`} />
            <StatTile label="Max-Tempo" value={formatKmh(day.maxSpeedKmh)} />
            <StatTile label="Ø Abfahrt" value={formatKmh(day.avgDownhillKmh)} />
            <StatTile label="Liftfahrten" value={formatNumber(day.lifts)} detail={`${formatMeters(day.verticalUpM)} bergauf`} />
            <StatTile label="Höchster Punkt" value={formatMeters(day.highestM)} />
            <StatTile label="Längste Abfahrt" value={formatKm(day.longestRunM / 1000)} />
            <StatTile label="Steilste Stelle" value={`${formatNumber(day.steepestPct)}${NBSP}%`} />
            {day.extraKcal > 0 && <StatTile label="Mehrverbrauch" value={formatKcal(day.extraKcal)} detail="fließt ins Kalorienziel" />}
          </div>
        </div>
      </Card>

      {timeItems.length > 0 && (
        <Card mod="mod-ski" icon={timeOutline} title="Zeit" meta={formatDuration(Object.values(day.timeMin).reduce((a, b) => a + b, 0))}>
          <RankedBars items={timeItems} color="var(--gf-ski)" unit="Minuten" />
        </Card>
      )}

      {profile.length > 2 && (
        <Card mod="mod-ski" icon={analyticsOutline} title="Höhenprofil">
          <LineChart points={profile} label="Höhe über den Tag" formatY={(y) => `${formatNumber(y)}${NBSP}m`} formatX={time} color="var(--gf-ski)" />
        </Card>
      )}

      {runs.length > 0 && (
        <Card mod="mod-ski" icon={listOutline} title="Abfahrten" meta={plural(runs.length, 'Abfahrt', 'Abfahrten')}>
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

      <Card mod="mod-neutral" title="Teilen und Verwalten">
        <IonList inset className="gf-plain-list" aria-label="Aktionen">
          <IonItem button detail={false} lines="full" onClick={() => void shareImage()} disabled={!analysis || sharing}>
            <IonIcon slot="start" icon={imageOutline} aria-hidden="true" />
            <IonLabel>Als Bild teilen</IonLabel>
            {sharing && <IonSpinner slot="end" name="crescent" />}
          </IonItem>
          <IonItem button detail={false} lines="full" onClick={() => void shareGpx()}>
            <IonIcon slot="start" icon={documentOutline} aria-hidden="true" />
            <IonLabel>Als GPX-Datei teilen</IonLabel>
          </IonItem>
          <IonItem button detail={false} lines="full" onClick={() => void recompute()}>
            <IonIcon slot="start" icon={analyticsOutline} aria-hidden="true" />
            <IonLabel>Neu auswerten</IonLabel>
          </IonItem>
          <IonItem button detail={false} lines="none" onClick={remove}>
            <IonIcon slot="start" icon={trashOutline} color="danger" aria-hidden="true" />
            <IonLabel color="danger">Skitag löschen</IonLabel>
          </IonItem>
        </IonList>
      </Card>

      {analysis && loaded?.data && (
        <ReplayModal isOpen={replay} onClose={() => setReplay(false)} data={loaded.data} analysis={analysis} summary={day} title={title} />
      )}
    </Page>
  );
}

function RunItem({ run, index }: { run: RunSummary; index: number }) {
  const name = run.pisteName ?? 'Abseits markierter Pisten';
  return (
    <IonItem lines="full">
      <IonLabel>
        <h3>
          {run.difficulty && <span className={`gf-diff d-${run.difficulty}`} role="img" aria-label={DIFFICULTY_NAMES[run.difficulty]} />}
          {index}. {name}
        </h3>
        <p className="gf-run-meta">
          {formatKm(run.distanceM / 1000)} · {formatMeters(run.verticalM)} · max.{NBSP}
          {formatKmh(run.maxKmh)} · {formatDuration(minutes(run.startT, run.endT))}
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
        <h3>{lift.liftName ?? 'Lift'}</h3>
        <p className="gf-run-meta">
          +{formatMeters(lift.verticalM)} · {formatDuration(minutes(lift.startT, lift.endT))}
          {lift.queueSec >= 60 ? ` · ${formatDuration(lift.queueSec / 60)} angestanden` : ''}
          {lift.inferred ? ' · ergänzt' : ''}
        </p>
      </IonLabel>
      <IonNote slot="end" className="gf-num">
        {time(lift.startT)}
      </IonNote>
    </IonItem>
  );
}
