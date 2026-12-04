import type { ReactNode } from 'react';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/react';

interface PageProps {
  title: string;
  subtitle?: ReactNode;
  /** Buttons rechts in der Leiste (Aktionen für diese Ansicht). */
  actions?: ReactNode;
  /** Text des Zurück-Buttons, wenn die Seite in einen Stapel geschoben wurde. */
  backText?: string;
  children: ReactNode;
}

/**
 * Seitenrahmen im iOS-Stil: großer Titel, der beim Scrollen in die
 * durchscheinende Leiste wandert.
 */
export function Page({ title, subtitle, actions, backText, children }: PageProps) {
  return (
    <>
      <IonHeader translucent>
        <IonToolbar>
          {backText && (
            <IonButtons slot="start">
              <IonBackButton text={backText} />
            </IonButtons>
          )}
          <IonTitle>{title}</IonTitle>
          {actions && <IonButtons slot="end">{actions}</IonButtons>}
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonHeader collapse="condense">
          <IonToolbar>
            <IonTitle size="large" className={title.length > 16 ? 'gf-title-long' : undefined}>
              {title}
            </IonTitle>
          </IonToolbar>
        </IonHeader>
        <div className="gf-page-inner">
          {subtitle && <p className="gf-subtitle">{subtitle}</p>}
          {children}
        </div>
      </IonContent>
    </>
  );
}
