import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { setupIonicReact } from '@ionic/react';

import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import '@ionic/react/css/palettes/dark.system.css';
import './theme/tokens.css';
import './theme/app.css';

import { App } from './app/App';
import { ErrorBoundary } from './app/ErrorBoundary';
import { preparePreview } from './dev/preview';

// iOS-Darstellung überall (auch in der Vorschau am Rechner), Zurück-Wischen an.
setupIonicReact({ mode: 'ios', swipeBackEnabled: true });

const root = createRoot(document.getElementById('root')!);

preparePreview()
  .catch((err: unknown) => console.error('Vorschau konnte nicht vorbereitet werden', err))
  .finally(() => {
    root.render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    );
  });
