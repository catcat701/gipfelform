import { useMemo, useState, type ReactNode } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/react';

import { formatNumber } from '../../core/format';
import { getFood, searchFoods, type FoodIndex } from './foodDb';
import type { FoodItem } from './foodTypes';
import { useFavoriteStats, useFoodIndex, useRecentStats, useUsage } from './foodStore';
import { FoodDetailSheet } from './FoodDetailSheet';
import { FreeTextPanel } from './FreeTextPanel';
import { BarcodePanel } from './BarcodePanel';
import { LabelPanel } from './LabelPanel';
import { CustomFoodSheet, RecipeEditor } from './RecipeEditor';
import { PhotoPanel } from './photo/PhotoPanel';
import { SOURCE_LABEL } from './sources';
import './food.css';

export type AddMode = 'suche' | 'text' | 'scan' | 'etikett' | 'foto';

interface Props {
  isOpen: boolean;
  date: string;
  meal: string;
  meals: string[];
  initialMode?: AddMode;
  onClose: () => void;
}

/** Lebensmittel erfassen: Suche, Freitext, Barcode, Etikett oder Foto. */
export function AddFoodModal({ isOpen, date, meal, meals, initialMode = 'suche', onClose }: Props) {
  const index = useFoodIndex();
  const usage = useUsage();
  const recent = useRecentStats(12);
  const favorites = useFavoriteStats();
  const [mode, setMode] = useState<AddMode>(initialMode);
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<{ item: FoodItem; grams?: number } | null>(null);
  const [sheet, setSheet] = useState<'custom' | 'recipe' | null>(null);

  const results = useMemo(() => (index && query.trim() ? searchFoods(index, query, usage, 40) : []), [index, query, usage]);

  const close = () => {
    setQuery('');
    setDetail(null);
    setMode(initialMode);
    onClose();
  };

  return (
    <IonModal isOpen={isOpen} onDidDismiss={close} className="gf-add-food">
      <IonHeader>
        <IonToolbar>
          <IonTitle>Zu „{meal}"</IonTitle>
          <IonButtons slot="end">
            <IonButton strong onClick={close}>
              Fertig
            </IonButton>
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={mode} onIonChange={(e) => setMode(e.detail.value as AddMode)} aria-label="Erfassungsart">
            <IonSegmentButton value="suche">Suche</IonSegmentButton>
            <IonSegmentButton value="foto">Foto</IonSegmentButton>
            <IonSegmentButton value="scan">Barcode</IonSegmentButton>
            <IonSegmentButton value="etikett">Etikett</IonSegmentButton>
            <IonSegmentButton value="text">Text</IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent className="gf-sheet">
        <div className="gf-add-inner mod-nutrition">
          {mode === 'suche' && (
            <>
              <IonSearchbar
                value={query}
                debounce={120}
                onIonInput={(e) => setQuery(String(e.detail.value ?? ''))}
                placeholder="Lebensmittel suchen"
                aria-label="Lebensmittel suchen"
              />
              {!index && <p className="gf-secondary">Lebensmittel-Datenbank wird geladen …</p>}
              {index && query.trim() === '' && (
                <>
                  <QuickList title="Favoriten" stats={favorites} index={index} onPick={(item, grams) => setDetail({ item, ...(grams ? { grams } : {}) })} />
                  <QuickList title="Zuletzt gegessen" stats={recent} index={index} onPick={(item, grams) => setDetail({ item, ...(grams ? { grams } : {}) })} />
                  <div className="gf-button-row">
                    <button className="gf-button secondary" onClick={() => setSheet('custom')}>
                      Eigenes Lebensmittel
                    </button>
                    <button className="gf-button secondary" onClick={() => setSheet('recipe')}>
                      Rezept anlegen
                    </button>
                  </div>
                </>
              )}
              {index && query.trim() !== '' && (
                <ResultList items={results} onPick={(item) => setDetail({ item })} empty={<NoResults onCustom={() => setSheet('custom')} />} />
              )}
            </>
          )}
          {mode === 'text' && index && <FreeTextPanel index={index} usage={usage} date={date} meal={meal} onDone={close} />}
          {mode === 'scan' && <BarcodePanel onFound={(item) => setDetail({ item })} />}
          {mode === 'etikett' && <LabelPanel onSaved={(item) => setDetail({ item })} />}
          {mode === 'foto' && index && <PhotoPanel index={index} date={date} meal={meal} onDone={close} />}
        </div>
      </IonContent>

      {detail && (
        <FoodDetailSheet
          item={detail.item}
          {...(detail.grams ? { initialGrams: detail.grams } : {})}
          date={date}
          meal={meal}
          meals={meals}
          onClose={() => setDetail(null)}
          onLogged={() => setQuery('')}
        />
      )}
      {sheet === 'custom' && <CustomFoodSheet onClose={() => setSheet(null)} onSaved={(item) => setDetail({ item })} />}
      {sheet === 'recipe' && index && <RecipeEditor index={index} onClose={() => setSheet(null)} onSaved={(item) => setDetail({ item })} />}
    </IonModal>
  );
}

function QuickList({
  title,
  stats,
  index,
  onPick,
}: {
  title: string;
  stats: { foodKey: string; name: string; lastGrams: number }[];
  index: FoodIndex;
  onPick: (item: FoodItem, grams?: number) => void;
}) {
  const items = stats.flatMap((s) => {
    const item = getFood(index, s.foodKey);
    return item ? [{ item, grams: s.lastGrams }] : [];
  });
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="gf-form-heading">{title}</h3>
      <IonList inset className="gf-form">
        {items.map(({ item, grams }) => (
          <IonItem key={item.key} button detail={false} lines="full" onClick={() => onPick(item, grams)}>
            <IonLabel>
              <h3>{item.name}</h3>
              <p>{item.brand ?? item.detail ?? SOURCE_LABEL[item.source]}</p>
            </IonLabel>
            <IonNote slot="end">
              {formatNumber(grams)} {item.liquid ? 'ml' : 'g'}
            </IonNote>
          </IonItem>
        ))}
      </IonList>
    </section>
  );
}

export function ResultList({ items, onPick, empty }: { items: FoodItem[]; onPick: (item: FoodItem) => void; empty?: ReactNode }) {
  if (items.length === 0) return <>{empty}</>;
  return (
    <IonList inset className="gf-form" aria-label="Suchergebnisse">
      {items.map((item) => (
        <IonItem key={item.key} button detail={false} lines="full" onClick={() => onPick(item)}>
          <IonLabel className="ion-text-wrap">
            <h3>{item.name}</h3>
            <p>{[item.brand, item.detail, item.source !== 'bls' ? SOURCE_LABEL[item.source] : undefined].filter(Boolean).join(' · ')}</p>
          </IonLabel>
          <IonNote slot="end" className="gf-num">
            {formatNumber(item.per100.kcal)} kcal
          </IonNote>
        </IonItem>
      ))}
    </IonList>
  );
}

function NoResults({ onCustom }: { onCustom: () => void }) {
  return (
    <div className="gf-empty">
      <p>Nichts gefunden. Versuch ein allgemeineres Wort („Joghurt" statt Markenname) – oder scanne den Barcode.</p>
      <button className="gf-button secondary" onClick={onCustom}>
        Eigenes Lebensmittel anlegen
      </button>
    </div>
  );
}
