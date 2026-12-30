import './styles/app.css';
import './styles/admin.css';
import { WardrobeRepository } from './data/db';
import { hideSplashSafe, isNativeMobile } from './services/nativeBridge';
import { ArmoirMobileApp } from './ui/appController';

async function bootstrap(): Promise<void> {
  const repo = new WardrobeRepository();
  const app = new ArmoirMobileApp(repo);
  await app.mount();
  await hideSplashSafe();

  // Register offline PWA Service Worker when running in mobile/desktop browser over HTTP(S)
  if (
    !isNativeMobile() &&
    'serviceWorker' in navigator &&
    (window.location.protocol === 'https:' || window.location.hostname === 'localhost')
  ) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore SW registration failure in dev environments
    });
  }
}

void bootstrap();
