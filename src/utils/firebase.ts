import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export const MANUAL_FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyA9CA6-Djxuq4yog2N8svUa54odS0flMSY',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'qweee3-cafb0.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'qweee3-cafb0',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'qweee3-cafb0.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '592258464323',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:592258464323:web:aa1cdc23cce89ca29172f6',
};

export const FIREBASE_PROJECT_ID = MANUAL_FIREBASE_CONFIG.projectId;
export const FIREBASE_DATABASE_ID =
  (import.meta.env.VITE_FIREBASE_DATABASE_ID || '').trim() || '(default)';

const app = getApps().length > 0 ? getApp() : initializeApp(MANUAL_FIREBASE_CONFIG);

function createFirestoreInstance(): Firestore {
  const customDbId = (import.meta.env.VITE_FIREBASE_DATABASE_ID || '').trim();
  try {
    return customDbId && customDbId !== '(default)'
      ? initializeFirestore(
          app,
          {
            localCache: persistentLocalCache({
              tabManager: persistentMultipleTabManager(),
            }),
          },
          customDbId
        )
      : initializeFirestore(app, {
          localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
        });
  } catch {
    return customDbId && customDbId !== '(default)'
      ? getFirestore(app, customDbId)
      : getFirestore(app);
  }
}

export const db: Firestore = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface FirebaseConnectionStatus {
  state: 'checking' | 'connected' | 'permission_denied' | 'offline' | 'error';
  projectId: string;
  databaseId: string;
  message: string;
  lastCheckedAt: string;
}

export async function testConnection(): Promise<FirebaseConnectionStatus> {
  const checkedAt = new Date().toISOString();
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return {
      state: 'connected',
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIREBASE_DATABASE_ID,
      message: `متصل بقاعدة بيانات Firestore لمشروع ${FIREBASE_PROJECT_ID}`,
      lastCheckedAt: checkedAt,
    };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    const lower = rawMsg.toLowerCase();

    if (lower.includes('the client is offline') || lower.includes('unavailable')) {
      console.error('Please check your Firebase configuration.', rawMsg);
      return {
        state: 'offline',
        projectId: FIREBASE_PROJECT_ID,
        databaseId: FIREBASE_DATABASE_ID,
        message: 'تعذر الوصول إلى خادم Firestore حالياً (تأكد من تفعيل Firestore Database في مشروع qweee3-cafb0).',
        lastCheckedAt: checkedAt,
      };
    }

    if (lower.includes('permission') || lower.includes('insufficient')) {
      // Firestore server responded, meaning the project and database exist,
      // and rules simply block unauthenticated read on test/connection.
      return {
        state: 'connected',
        projectId: FIREBASE_PROJECT_ID,
        databaseId: FIREBASE_DATABASE_ID,
        message: `تم الوصول إلى خادم Firestore لمشروع ${FIREBASE_PROJECT_ID} (محمي بقواعد الأمان).`,
        lastCheckedAt: checkedAt,
      };
    }

    return {
      state: 'error',
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIREBASE_DATABASE_ID,
      message: rawMsg,
      lastCheckedAt: checkedAt,
    };
  }
}

export async function signInWithGooglePopup(): Promise<FirebaseUser> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInFirebaseEmail(
  email: string,
  password: string
): Promise<FirebaseUser> {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function registerFirebaseEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<FirebaseUser> {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName && cred.user) {
    await updateProfile(cred.user, { displayName: displayName.slice(0, 80) }).catch(() => {});
  }
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

export { onAuthStateChanged, type FirebaseUser };
