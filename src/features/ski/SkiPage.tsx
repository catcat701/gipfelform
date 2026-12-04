import { useRef } from 'react';
import { IonIcon, IonItem, IonLabel, IonList, IonNavLink, IonNote, useIonToast } from '@ionic/react';
import { cloudUploadOutline, helpCircleOutline, mapOutline, radioButtonOn, snow, trophyOutline } from 'ionicons/icons';

import { useApp } from '../../app/AppContext';
import { native } from '../../core/native';
import { skiSeasonOf, todayKey } from '../../core/dates';
import { useNow } from '../../core/hooks';
import { formatDuration, formatKm, formatKmh, formatMeters, formatNumber, formatShortDate, formatWeekdayShort, plural } from '../../core/format';
import { SKI_AREAS, areaName, seasonSummary } from './areas';
import { importGpxFiles, useLiveSession, useSkiDays } from './skiStore';
import { liveTracker, useLiveTracker } from './live/liveTracker';
import { SkiDayPage } from './SkiDayPage';
import { AreaPage } from './AreaPage';
import { SkiHelpPage } from './SkiHelpPage';
import { SkiSeasonPage } from './SkiSeasonPage';
import { useForecasts, weatherText } from './weather';
import { useLiveQuery } from 'dexie-react-hooks';
import { getSetting } from '../../core/db';
import { Card } from '../../ui/Card';
import { Page } from '../../ui/Page';
import { StatTile } from '../../ui/StatTile';
import './ski.css';

export function SkiPage() {
  const { openLive } = useApp();
  const today = todayKey();
  const season = skiSeasonOf(today);
  const allDays = useSkiDays();
  const days = (allDays ?? []).filter((d) => skiSeasonOf(d.date) === season);
  const s = seasonSummary(days);
  const session = useLiveSession();
  const live = useLiveTracker();
  const now = useNow(30_000, !!session);
  const fileRef = useRef<HTMLInputElement>(null);
  const weatherOn = useLiveQuery(() => getSetting('ski.weather.enabled', true), []) ?? false;
  const { data: forecast } = useForecasts(weatherOn);
  const [presentToast] = useIonToast();

  const start = async () => {
    openLive();
    await liveTracker.start();
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    try {
      const r = await importGpxFiles([...files]);
      const msg = r.days.length
        ? `${plural(r.days.length, 'Skitag', 'Skitage')} importiert und ausgewertet.`
        : r.skipped
          ? 'Diese Aufzeichnung ist schon importiert.'
          : 'Keine verwertbaren Punkte gefunden.';
      void presentToast({ message: msg, duration: 2800, position: 'top' });
    } catch (e) {
      void presentToast({ message: e instanceof Error ? e.message : 'Import fehlgeschlagen.', duration: 3500, position: 'top', color: 'danger' });
    }
  };

  return (
    <Page title="Ski" subtitle={`Saison ${season} · Fellhorn/Kanzelwand und Nebelhorn`}>
      <Card mod="mod-ski" icon={radioButtonOn} title="Aufzeichnen">
        {session ? (
          <div className="gf-live-banner">
            <div>
              <strong>
                <span className="gf-rec-dot" aria-hidden="true" /> Aufzeichnung läuft · {formatDuration(Math.max(0, now - session.startedAt) / 60_000)}
              </strong>
              <span className="gf-secondary">
                {plural(live.summary?.runs ?? 0, 'Abfahrt', 'Abfahrten')} · {formatMeters(live.summary?.verticalDownM ?? 0)}
              </span>
            </div>
            <button className="gf-button" onClick={live.status === 'idle' ? () => void start() : openLive}>
              {live.status === 'idle' ? 'Fortsetzen' : 'Öffnen'}
            </button>
          </div>
        ) : (
          <>
            <p className="gf-secondary">
              Starte an der ersten Bahn. Lifte, Abfahrten und Pisten erkennt die App selbst – auch ohne Netz.
            </p>
            <div className="gf-button-row">
              <button className="gf-button big" onClick={() => void start()}>
                Aufzeichnung starten
              </button>
              <button className="gf-button secondary big" onClick={() => fileRef.current?.click()}>
                <IonIcon icon={cloudUploadOutline} aria-hidden="true" /> GPX importieren
              </button>
            </div>
            <input
              ref={fileRef}
              className="gf-file-input"
              type="file"
              multiple
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                void onFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </>
        )}
        {!native.isNative && (
          <IonList inset className="gf-plain-list" aria-label="Hilfe">
            <IonNavLink routerDirection="forward" component={() => <SkiHelpPage />}>
              <IonItem button detail lines="none">
                <IonIcon slot="start" icon={helpCircleOutline} className="mod-icon" aria-hidden="true" />
                <IonLabel>Aufzeichnen bei gesperrtem iPhone</IonLabel>
              </IonItem>
            </IonNavLink>
          </IonList>
        )}
      </Card>

      <Card mod="mod-ski" icon={snow} title="Diese Saison">
        <div className="gf-kpi-row">
          <StatTile label="Skitage" value={formatNumber(s.days)} />
          <StatTile label="Strecke" value={formatKm(s.distanceKm)} />
          <StatTile label="Höhenmeter" value={formatMeters(s.verticalDownM)} detail="bergab" />
        </div>
        {s.days > 0 && (
          <div className="gf-kpi-row">
            <StatTile label="Abfahrten" value={formatNumber(s.runs)} />
            <StatTile label="Max-Tempo" value={formatKmh(s.maxSpeedKmh)} />
            {s.bestVerticalDay && (
              <StatTile label="Bester Tag" value={formatMeters(s.bestVerticalDay.verticalDownM)} detail={formatShortDate(s.bestVerticalDay.date)} />
            )}
          </div>
        )}
        {s.days > 0 && (
          <IonList inset className="gf-plain-list" aria-label="Saison">
            <IonNavLink routerDirection="forward" component={() => <SkiSeasonPage />}>
              <IonItem button detail lines="none">
                <IonLabel>Rekorde, Heatmap und Lieblingspisten</IonLabel>
              </IonItem>
            </IonNavLink>
          </IonList>
        )}
      </Card>

      {days.length > 0 && (
        <Card mod="mod-ski" icon={trophyOutline} title="Skitage">
          <IonList inset className="gf-plain-list" aria-label="Skitage dieser Saison">
            {days.map((d) => (
              <IonNavLink key={d.date} routerDirection="forward" component={() => <SkiDayPage date={d.date} />}>
                <IonItem button detail lines="full">
                  <IonLabel>
                    <h3>{areaName(d.areaId)}</h3>
                    <p>
                      {formatWeekdayShort(d.date)}, {formatShortDate(d.date)} · {plural(d.runs, 'Abfahrt', 'Abfahrten')} · max.{' '}
                      {formatKmh(d.maxSpeedKmh)}
                    </p>
                  </IonLabel>
                  <IonNote slot="end" className="gf-num">
                    {formatMeters(d.verticalDownM)}
                  </IonNote>
                </IonItem>
              </IonNavLink>
            ))}
          </IonList>
        </Card>
      )}

      <Card mod="mod-ski" icon={mapOutline} title="Skigebiete" meta={weatherOn && Object.keys(forecast).length ? 'Wetter: Open-Meteo' : undefined}>
        <IonList inset className="gf-plain-list" aria-label="Skigebiete">
          {SKI_AREAS.map((a) => (
            <IonNavLink key={a.id} routerDirection="forward" component={() => <AreaPage areaId={a.id} />}>
              <IonItem button detail lines="full">
                <IonLabel>
                  <h3>{a.name}</h3>
                  <p>{a.region}</p>
                  {forecast[a.id]?.days[0] && <ForecastLine f={forecast[a.id]!.days[0]!} elevation={forecast[a.id]!.elevation} />}
                </IonLabel>
              </IonItem>
            </IonNavLink>
          ))}
        </IonList>
      </Card>
    </Page>
  );
}

function ForecastLine({ f, elevation }: { f: { code: number; tMax: number; tMin: number; snowCm: number; windMax: number }; elevation: number }) {
  return (
    <p className="gf-forecast">
      Heute auf {formatNumber(elevation)}{'\u00a0'}m: {weatherText(f.code)}, {formatNumber(f.tMin)} bis {formatNumber(f.tMax)}{'\u00a0'}°C
      {f.snowCm >= 1 ? `, ${formatNumber(Math.round(f.snowCm))}\u00a0cm Neuschnee` : ''}
      {f.windMax >= 40 ? `, Wind bis ${formatNumber(f.windMax)}\u00a0km/h` : ''}
    </p>
  );
}
