import { IonItem, IonLabel, IonList, IonNote } from '@ionic/react';
import { mapOutline, snow, trophyOutline } from 'ionicons/icons';

import { skiSeasonOf, todayKey } from '../../core/dates';
import { formatKm, formatKmh, formatMeters, formatNumber, formatShortDate, formatWeekdayShort, plural } from '../../core/format';
import { useHistory } from '../../core/store';
import { SKI_AREAS, areaName, seasonSummary } from './areas';
import { Card } from '../../ui/Card';
import { Page } from '../../ui/Page';
import { StatTile } from '../../ui/StatTile';

export function SkiPage() {
  const today = todayKey();
  const season = skiSeasonOf(today);
  const history = useHistory(today, 400);
  const days = (history?.skiDays ?? []).filter((d) => skiSeasonOf(d.date) === season);
  const s = seasonSummary(days);

  return (
    <Page title="Ski" subtitle={`Saison ${season} · Fellhorn/Kanzelwand und Nebelhorn`}>
      <Card mod="mod-ski" icon={snow} title="Diese Saison">
        <div className="gf-kpi-row">
          <StatTile label="Skitage" value={formatNumber(s.days)} />
          <StatTile label="Strecke" value={formatKm(s.distanceKm)} />
          <StatTile label="Höhenmeter" value={formatMeters(s.verticalDownM)} detail="bergab" />
        </div>
        {s.days > 0 && (
          <div className="gf-kpi-row">
            <StatTile label="Abfahrten" value={formatNumber(s.runs)} />
            <StatTile label="Max-Speed" value={formatKmh(s.maxSpeedKmh)} />
            {s.bestVerticalDay && (
              <StatTile label="Bester Tag" value={formatMeters(s.bestVerticalDay.verticalDownM)} detail={formatShortDate(s.bestVerticalDay.date)} />
            )}
          </div>
        )}
      </Card>

      {days.length > 0 && (
        <Card mod="mod-ski" icon={trophyOutline} title="Skitage">
          <IonList inset className="gf-plain-list" aria-label="Skitage dieser Saison">
            {[...days].reverse().map((d) => (
              <IonItem key={d.id} lines="full">
                <IonLabel>
                  <h3>{areaName(d.areaId)}</h3>
                  <p>
                    {formatWeekdayShort(d.date)}, {formatShortDate(d.date)} · {plural(d.runs, 'Abfahrt', 'Abfahrten')} · max.{'\u00a0'}
                    {formatKmh(d.maxSpeedKmh)}
                  </p>
                </IonLabel>
                <IonNote slot="end" className="gf-num">
                  {formatMeters(d.verticalDownM)}
                </IonNote>
              </IonItem>
            ))}
          </IonList>
        </Card>
      )}

      <Card mod="mod-ski" icon={mapOutline} title="Skigebiete">
        <IonList inset className="gf-plain-list" aria-label="Skigebiete">
          {SKI_AREAS.map((a) => (
            <IonItem key={a.id} lines="full">
              <IonLabel>
                <h3>{a.name}</h3>
                <p>{a.region}</p>
              </IonLabel>
            </IonItem>
          ))}
        </IonList>
      </Card>

      <Card mod="mod-ski" title="Aufzeichnung">
        <p className="gf-secondary">
          Live-Tracking mit großen Zahlen und der GPX-Import kommen mit dem Ski-Update. Für den ganzen Tag bei gesperrtem
          iPhone: Installiere schon jetzt die kostenlose App „Open GPX Tracker“ und probier einmal aus, ob sie bei
          gesperrtem Bildschirm weiter aufzeichnet (10 Minuten spazieren reicht).
        </p>
      </Card>
    </Page>
  );
}
