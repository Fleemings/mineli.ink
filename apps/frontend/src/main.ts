import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch((error: unknown) => {
  if (typeof reportError === 'function') {
    reportError(error);
    return;
  }

  throw error;
});
