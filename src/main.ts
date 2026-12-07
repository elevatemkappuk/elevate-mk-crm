import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

const start = async (): Promise<void> => {
  if (globalThis.location?.hostname === 'localhost' || globalThis.location?.hostname === '127.0.0.1') await import('@angular/compiler');
  await bootstrapApplication(App, appConfig);
};

start()
  .catch((err) => console.error(err));
