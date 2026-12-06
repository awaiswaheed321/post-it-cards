import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { firebaseConfig, recaptchaSiteKey, useEmulator } from './config';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// App Check attests requests come from the real app (anti-abuse). Browser-only,
// and only once a reCAPTCHA site key is configured — so the app keeps working
// before App Check is set up, and is protected the moment the key is provided.
if (typeof window !== 'undefined' && recaptchaSiteKey && !useEmulator) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    /* already initialized (HMR) or unavailable — ignore */
  }
}

export const auth = getAuth(app);
export const db = getFirestore(app);

// Local testing only: NEXT_PUBLIC_USE_EMULATOR=1 points everything at the
// Firebase emulators so nothing touches the real project's data.
if (useEmulator && typeof window !== 'undefined') {
  try {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  } catch {
    /* already connected (HMR) — ignore */
  }
}
