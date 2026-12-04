import { useEffect, useMemo, useState } from 'react';
import { IonItem, IonLabel, IonList, IonNote } from '@ionic/react';
import { flameOutline, podiumOutline, ribbonOutline } from 'ionicons/icons';

import { skiSeasonOf, todayKey } from '../../core/dates';
import { formatShortDate, formatWeekdayShort } from '../../core/format';
import { loadDayPoints, skiDataOrUndefined, useSkiDays } from './skiStore';
import { pisteCounts, seasonRecords } from './records';
import type { SkiData } from './engine/skiData';
import { pisteLabel } from './AreaPage';
import { MapAttribution, SkiMapView } from './map/SkiMapView';
import { heatCells, type HeatPoint } from './map/heat';
import { SKI_AREAS } from './areas';
import { Card } from '../../ui/Card';
import { Page } from '../../ui/Page';
import { RankedBars } from '../../ui/RankedBars';
import './ski.css';

/** Saison: Rekorde, meistgefahrene Pisten und eine Heatmap aller Skitage. */
export function SkiSeasonPage() {
  const season = skiSeasonOf(todayKey());
  const all = useSkiDays();
  const days = useMemo(() => (all ?? []).filter((d) => skiSeasonOf(d.date) === season), [all, season]);
  const [data, setData] = useState<SkiData | undefined>();
  const [heat, setHeat] = useState<{ key: string; pts: HeatPoint[] } | null>(null);
  const dates = days.map((d) => d.date).join(',');
  // Gebiet mit den meisten Skitagen zuerst zeigen
  const byArea = SKI_AREAS.map((a) => ({ a, n: days.filter((d) => d.areaId === a.id).length })).filter((x) => x.n > 0);
  const [areaPick, setAreaPick] = useState<string | undefined>();
  const areaId = areaPick ?? [...byArea].sort((x, y) => y.n - x.n)[0]?.a.id;

  useEffect(() => {
    if (all === undefined) return;
    let cancelled = false;
    void (async () => {
      const d = await skiDataOrUndefined();
      const perDay = [];
      for (const date of dates ? dates.split(',') : []) perDay.push(await loadDayPoints(date));
      const pts = heatCells(perDay);
      if (!cancelled) {
        setData(d);
        setHeat({ key: dates, pts });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [all, dates]);

  const records = seasonRecords(days);
  const counts = pisteCounts(days);
  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id, n]) => {
      const g = data?.groupById.get(id);
      return { name: g ? pisteLabel(g) : id, value: n };
    });

  return (
    <Page title="Saison" subtitle={`Skisaison ${season}`} backText="Ski">
      {days.length === 0 && <p className="gf-secondary">Noch keine Skitage in dieser Saison.</p>}
      {days.length > 0 && (
        <>
          <Card mod="mod-ski" icon={flameOutline} title="Wo du unterwegs warst">
            {byArea.length > 1 && (
              <div className="gf-area-chips" role="group" aria-label="Skigebiet">
                {byArea.map(({ a }) => (
                  <button key={a.id} className={`gf-chip${a.id === areaId ? ' selected' : ''}`} aria-pressed={a.id === areaId} onClick={() => setAreaPick(a.id)}>
                    {a.name}
                  </button>
                ))}
              </div>
            )}
            <div className="gf-map-card">
              {data && heat?.key === dates ? (
                <SkiMapView key={heat.key} data={data} heat={heat.pts} {...(areaId ? { areaId } : {})} label={`Heatmap aller ${days.length} Skitage dieser Saison`} />
              ) : (
                <div className="gf-map-placeholder" aria-hidden="true" />
              )}
            </div>
            <p className="gf-secondary gf-footnote">Je kräftiger die Farbe, desto öfter warst du dort.</p>
            <MapAttribution />
          </Card>
          <Card mod="mod-ski" icon={ribbonOutline} title="Saisonrekorde">
            <IonList inset className="gf-plain-list" aria-label="Saisonrekorde">
              {records.map((r) => (
                <IonItem key={r.def.key} lines="full">
                  <IonLabel>
                    <h3>{r.def.label}</h3>
                    <p>
                      {formatWeekdayShort(r.date)}, {formatShortDate(r.date)}
                    </p>
                  </IonLabel>
                  <IonNote slot="end" className="gf-num">
                    {r.def.format(r.value)}
                  </IonNote>
                </IonItem>
              ))}
            </IonList>
          </Card>
          {top.length > 0 && (
            <Card mod="mod-ski" icon={podiumOutline} title="Meistgefahrene Pisten">
              <RankedBars items={top} color="var(--gf-ski)" unit="Abfahrten" />
            </Card>
          )}
        </>
      )}
    </Page>
  );
}
