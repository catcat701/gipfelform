import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error?: Error;
}

/**
 * Fängt unerwartete Fehler ab, damit nie ein leerer Bildschirm bleibt.
 * Deine Daten liegen in der Datenbank und gehen dabei nicht verloren.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = {};

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Gipfelform-Fehler', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="gf-crash" role="alert">
        <h1>Da ist etwas schiefgelaufen</h1>
        <p>Deine Einträge sind sicher gespeichert. Lade die App neu, um weiterzumachen.</p>
        <button className="gf-button mod-ski" onClick={() => location.reload()}>
          Neu laden
        </button>
        <details>
          <summary>Technische Details</summary>
          <pre>{this.state.error.message}</pre>
        </details>
      </div>
    );
  }
}
