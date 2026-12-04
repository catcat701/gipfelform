import { Card } from '../../ui/Card';
import { Page } from '../../ui/Page';
import { lockClosedOutline, phonePortraitOutline } from 'ionicons/icons';

/** Hilfe: Wie zeichne ich einen ganzen Tag auf, wenn das iPhone gesperrt in der Tasche ist? */
export function SkiHelpPage() {
  return (
    <Page title="Bei gesperrtem iPhone" backText="Ski">
      <Card mod="mod-ski" icon={phonePortraitOutline} title="Live in Gipfelform">
        <p>
          Webapps dürfen auf dem iPhone nur aufzeichnen, solange sie sichtbar sind. Deshalb hält die Live-Ansicht den Bildschirm
          an. Tipp auf <strong>Taschenmodus</strong>: Der Bildschirm wird schwarz (spart Strom) und reagiert nur noch auf langes
          Drücken – so löst die Jackentasche nichts aus.
        </p>
        <p className="gf-secondary">
          Rutscht das iPhone doch in die Sperre, pausiert die Aufzeichnung. Beim Entsperren läuft sie weiter, und die App ergänzt
          Bergfahrten, die in der Lücke lagen. Nimm für lange Tage eine Powerbank mit.
        </p>
      </Card>
      <Card mod="mod-ski" icon={lockClosedOutline} title="Mit gesperrtem iPhone (GPX)">
        <ol className="gf-steps">
          <li>
            Lade die kostenlose App <strong>„Open GPX Tracker“</strong> aus dem App Store (Open Source, ohne Konto).
          </li>
          <li>Starte dort morgens an der ersten Bahn die Aufzeichnung und sperre das iPhone ganz normal.</li>
          <li>
            Abends: Aufzeichnung beenden, speichern und über <strong>Teilen → In Dateien sichern</strong> ablegen.
          </li>
          <li>
            In Gipfelform: <strong>Ski → GPX importieren</strong> und die Datei wählen. Lifte, Abfahrten und Pisten werden genauso
            erkannt wie bei der Live-Aufzeichnung.
          </li>
        </ol>
        <p className="gf-secondary">Probier es vor dem ersten Skitag einmal aus: 10 Minuten spazieren mit gesperrtem iPhone reichen.</p>
      </Card>
    </Page>
  );
}
