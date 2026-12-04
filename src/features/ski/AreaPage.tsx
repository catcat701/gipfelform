import { useEffect, useMemo, useState } from 'react';
import { IonIcon, IonItem, IonLabel, IonList, IonNote } from '@ionic/react';
import { arrowUpOutline, checkmarkCircle, ellipseOutline, mapOutline, trailSignOutline } from 'ionicons/icons';

import { formatKm, formatMeters, formatNumber, NBSP } from '../../core/format';
import { skiSeasonOf, todayKey } from '../../core/dates';
import { useSkiDays } from './skiStore';
import { donePistes } from './records';
import { MapAttribution, SkiMapView } from './map/SkiMapView';
import { DIFFICULTY_NAMES, type Difficulty } from './types';
import { SKI_AREAS } from './areas';
import { loadSkiData, type LiftData, type LiftType, type PisteGroup, type SkiData } from './engine/skiData';
import { Card } from '../../ui/Card';
import { Page } from '../../ui/Page';
import { StatTile } from '../../ui/StatTile';
import './ski.css';

export const LIFT_TYPE_NAMES: Record<LiftType, string> = {
  cable_car: 'Pendelbahn',
  gondola: 'Kabinenbahn',
  mixed_lift: 'Kombibahn',
  chair_lift: 'Sessellift',
  drag_lift: 'Schlepplift',
  't-bar': 'Schlepplift',
  'j-bar': 'Schlepplift',
  platter: 'Tellerlift',
  rope_tow: 'Seillift',
  magic_carpet: 'Förderband',
};

const DIFF_ORDER: Difficulty[] = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride'];

export const pisteLabel = (g: Pick<PisteGroup, 'name' | 'ref'>) =>
  g.ref && g.name ? `${g.ref} · ${g.name}` : g.name ?? (g.ref ? `Piste ${g.ref}` : 'Verbindung');

/** Skigebiet: Lifte und Pisten aus OpenStreetMap, offline. */
export function AreaPage({ areaId }: { areaId: string }) {
  const area = SKI_AREAS.find((a) => a.id === areaId);
  const [data, setData] = useState<SkiData | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    loadSkiData().then(setData, () => setError(true));
  }, []);
  const season = skiSeasonOf(todayKey());
  const allDays = useSkiDays();
  const done = useMemo(() => donePistes((allDays ?? []).filter((d) => skiSeasonOf(d.date) === season)), [allDays, season]);

  const lifts = data?.file.lifts.filter((l) => l.area === areaId) ?? [];
  const pistes = (data?.file.pisteGroups.filter((p) => p.area === areaId && (p.name || p.ref)) ?? []).sort(
    (a, b) => DIFF_ORDER.indexOf(a.difficulty) - DIFF_ORDER.indexOf(b.difficulty) || (a.ref ?? a.name ?? '').localeCompare(b.ref ?? b.name ?? '', 'de', { numeric: true }),
  );
  const kmBy = (d: Difficulty[]) => pistes.filter((p) => d.includes(p.difficulty)).reduce((s, p) => s + p.lengthM, 0) / 1000;
  const doneCount = pistes.filter((p) => done.has(p.id)).length;
  const top = Math.max(0, ...lifts.map((l) => l.topEle));
  const bottom = Math.min(...lifts.map((l) => l.bottomEle));

  return (
    <Page title={area?.name ?? 'Skigebiet'} subtitle={area?.region} backText="Ski">
      {error && <p className="gf-secondary">Die Gebietsdaten konnten nicht geladen werden. Bitte einmal mit Internet öffnen.</p>}
      {data && (
        <>
          <Card mod="mod-ski" title="Überblick">
            <div className="gf-area-stats">
              <StatTile label="Lifte" value={formatNumber(lifts.length)} />
              <StatTile label="Pisten" value={formatKm(kmBy(DIFF_ORDER))} />
              <StatTile label="Höhe" value={`${formatNumber(bottom)}–${formatNumber(top)}${NBSP}m`} />
              <StatTile label="Blau" value={formatKm(kmBy(['novice', 'easy']))} />
              <StatTile label="Rot" value={formatKm(kmBy(['intermediate']))} />
              <StatTile label="Schwarz/Route" value={formatKm(kmBy(['advanced', 'expert', 'freeride']))} />
            </div>
          </Card>
          <Card mod="mod-ski" icon={mapOutline} title="Karte">
            <div className="gf-map-card">
              <SkiMapView data={data} areaId={areaId} done={done} interactive embedded label={`Karte ${area?.name ?? ''}: Pisten und Lifte, gefahrene Pisten kräftig`} />
            </div>
            <p className="gf-secondary gf-footnote">Kräftig: diese Saison gefahren · blass: noch offen.</p>
            <MapAttribution />
          </Card>
          <Card mod="mod-ski" icon={arrowUpOutline} title="Lifte">
            <IonList inset className="gf-plain-list" aria-label="Lifte">
              {lifts.map((l) => (
                <LiftRow key={l.id} lift={l} />
              ))}
            </IonList>
          </Card>
          <Card mod="mod-ski" icon={trailSignOutline} title="Pisten-Checkliste">
            <div className="gf-progress">
              <div className="gf-progress-label">
                <span>Diese Saison gefahren</span>
                <span className="gf-num">
                  {formatNumber(doneCount)} von {formatNumber(pistes.length)}
                </span>
              </div>
              <div className="gf-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={pistes.length} aria-valuenow={doneCount} aria-label="Gefahrene Pisten">
                <div className="gf-progress-fill" style={{ width: `${pistes.length ? (doneCount / pistes.length) * 100 : 0}%` }} />
              </div>
            </div>
            <IonList inset className="gf-plain-list" aria-label="Pisten">
              {pistes.map((p) => (
                <IonItem key={p.id} lines="full">
                  <IonIcon
                    slot="start"
                    icon={done.has(p.id) ? checkmarkCircle : ellipseOutline}
                    className={done.has(p.id) ? 'gf-check-done' : 'gf-check-open'}
                    aria-label={done.has(p.id) ? 'gefahren' : 'noch offen'}
                  />
                  <IonLabel>
                    <h3>
                      <span className={`gf-diff d-${p.difficulty}`} role="img" aria-label={DIFFICULTY_NAMES[p.difficulty]} />
                      {pisteLabel(p)}
                    </h3>
                    <p>
                      {DIFFICULTY_NAMES[p.difficulty]} · {formatMeters(p.topEle)} → {formatMeters(p.bottomEle)}
                    </p>
                  </IonLabel>
                  <IonNote slot="end" className="gf-num">
                    {formatKm(p.lengthM / 1000)}
                  </IonNote>
                </IonItem>
              ))}
            </IonList>
          </Card>
          <p className="gf-attrib">
            Daten: © OpenStreetMap-Mitwirkende (ODbL), Stand {new Date(data.file.osmTimestamp).toLocaleDateString('de-DE')}. Höhen:
            Copernicus DEM GLO-30. Ohne Gewähr – maßgeblich sind die Pistenpläne vor Ort.
          </p>
        </>
      )}
    </Page>
  );
}

function LiftRow({ lift }: { lift: LiftData }) {
  return (
    <IonItem lines="full">
      <IonLabel>
        <h3>{lift.name}</h3>
        <p>
          {LIFT_TYPE_NAMES[lift.type]} · {formatMeters(lift.bottomEle)} → {formatMeters(lift.topEle)}
        </p>
      </IonLabel>
      <IonNote slot="end" className="gf-num">
        +{formatMeters(lift.topEle - lift.bottomEle)}
      </IonNote>
    </IonItem>
  );
}
