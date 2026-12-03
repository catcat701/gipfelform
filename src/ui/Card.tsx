import { useId, type ReactNode } from 'react';
import { IonIcon } from '@ionic/react';

interface CardProps {
  /** Modul-Klasse (mod-ski, mod-training, mod-nutrition, mod-neutral). */
  mod: string;
  icon?: string;
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}

/** Karte auf der Inhaltsebene: deckend, abgerundet, Modul-Icon in Modulfarbe. */
export function Card({ mod, icon, title, meta, children }: CardProps) {
  const id = useId();
  return (
    <section className={`gf-card ${mod}`} aria-labelledby={id}>
      <header className="gf-card-header">
        {icon && <IonIcon className="mod-icon" icon={icon} aria-hidden="true" />}
        <h2 id={id}>{title}</h2>
        {meta && <span className="gf-card-meta">{meta}</span>}
      </header>
      {children}
    </section>
  );
}
