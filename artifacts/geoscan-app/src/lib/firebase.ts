import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  setPersistence, 
  browserLocalPersistence 
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyAW5SSKsCCJoEZoBaWYlktdk_1wan1oorc",
  authDomain: "rydex-6d344.firebaseapp.com",
  projectId: "rydex-6d344",
  storageBucket: "rydex-6d344.firebasestorage.app",
  messagingSenderId: "103288200287",
  appId: "1:103288200287:web:cb98f2e9878ab677dc8fea"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

setPersistence(auth, browserLocalPersistence)
  .then(() => {
    console.log('✅ Firebase: Oturum kalıcılığı aktif.');
  })
  .catch((error) => {
    console.error('❌ Persistence hatası:', error);
  });

if (import.meta.env.DEV) {
  console.log("🛠️ Geliştirme modu aktif: Firebase bağlantısı kuruldu.");
}

export { app };
