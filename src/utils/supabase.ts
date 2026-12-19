import { createClient, type SupabaseClient, type User as RawSupabaseUser } from '@supabase/supabase-js';

export const SUPABASE_PROJECT_ID =
  (import.meta.env.VITE_SUPABASE_PROJECT_ID || '').trim() || 'rujxqwdeedpktdtqkapn';

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL || '').trim() ||
  `https://${SUPABASE_PROJECT_ID}.supabase.co`;

const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 15,
        },
      },
    })
  : null;

export interface SupabaseUser {
  uid: string;
  id: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

function mapRawUser(raw: RawSupabaseUser | null | undefined): SupabaseUser | null {
  if (!raw) return null;
  const meta = (raw.user_metadata || {}) as Record<string, unknown>;
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (typeof meta.display_name === 'string' && meta.display_name) ||
    null;
  const photoURL =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null;
  return {
    uid: raw.id,
    id: raw.id,
    email: raw.email ?? null,
    displayName,
    photoURL,
    emailVerified: Boolean(raw.email_confirmed_at || raw.confirmed_at),
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface SupabaseErrorInfo {
  error: string;
  operationType: OperationType;
  table: string | null;
}

export function handleSupabaseError(
  error: unknown,
  operationType: OperationType,
  table: string | null
): never {
  const errInfo: SupabaseErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    table,
  };
  console.error('Supabase Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface SupabaseConnectionStatus {
  state: 'checking' | 'connected' | 'not_configured' | 'permission_denied' | 'offline' | 'error';
  projectId: string;
  databaseId: string;
  message: string;
  lastCheckedAt: string;
}

export async function testSupabaseConnection(): Promise<SupabaseConnectionStatus> {
  const checkedAt = new Date().toISOString();
  if (!supabase) {
    return {
      state: 'not_configured',
      projectId: SUPABASE_PROJECT_ID,
      databaseId: 'postgres (public)',
      message: `تم ربط المشروع بمعرّف Supabase (${SUPABASE_PROJECT_ID}). أضف مفتاح VITE_SUPABASE_ANON_KEY في متغيرات البيئة لتفعيل المزامنة السحابية.`,
      lastCheckedAt: checkedAt,
    };
  }

  try {
    const { error } = await supabase.from('gifts').select('id', { head: true, count: 'exact' }).limit(1);
    if (!error) {
      return {
        state: 'connected',
        projectId: SUPABASE_PROJECT_ID,
        databaseId: 'postgres (public)',
        message: `متصل بقاعدة بيانات Supabase لمشروع ${SUPABASE_PROJECT_ID}`,
        lastCheckedAt: checkedAt,
      };
    }

    const msg = error.message || '';
    const lower = msg.toLowerCase();
    if (error.code === '42P01' || lower.includes('relation') || lower.includes('does not exist')) {
      return {
        state: 'permission_denied',
        projectId: SUPABASE_PROJECT_ID,
        databaseId: 'postgres (public)',
        message: `تم الوصول إلى Supabase (${SUPABASE_PROJECT_ID}) — يرجى تنفيذ ملف supabase/schema.sql في SQL Editor لإنشاء الجداول.`,
        lastCheckedAt: checkedAt,
      };
    }
    if (lower.includes('permission') || lower.includes('rls') || error.code === '42501') {
      return {
        state: 'permission_denied',
        projectId: SUPABASE_PROJECT_ID,
        databaseId: 'postgres (public)',
        message: `قاعدة بيانات Supabase (${SUPABASE_PROJECT_ID}) ترفض الوصول — تحقق من سياسات RLS في supabase/schema.sql.`,
        lastCheckedAt: checkedAt,
      };
    }
    if (lower.includes('fetch') || lower.includes('network')) {
      return {
        state: 'offline',
        projectId: SUPABASE_PROJECT_ID,
        databaseId: 'postgres (public)',
        message: `تعذر الوصول إلى خادم Supabase (${SUPABASE_PROJECT_ID}) حالياً.`,
        lastCheckedAt: checkedAt,
      };
    }
    return {
      state: 'error',
      projectId: SUPABASE_PROJECT_ID,
      databaseId: 'postgres (public)',
      message: msg || 'خطأ في الاتصال بـ Supabase.',
      lastCheckedAt: checkedAt,
    };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    return {
      state: 'offline',
      projectId: SUPABASE_PROJECT_ID,
      databaseId: 'postgres (public)',
      message: rawMsg || `تعذر الوصول إلى خادم Supabase (${SUPABASE_PROJECT_ID}).`,
      lastCheckedAt: checkedAt,
    };
  }
}

export function onSupabaseAuthStateChange(
  callback: (user: SupabaseUser | null) => void
): () => void {
  if (!supabase) {
    callback(null);
    return () => {};
  }

  let active = true;
  void supabase.auth
    .getSession()
    .then(({ data }) => {
      if (active) {
        callback(mapRawUser(data.session?.user));
      }
    })
    .catch(() => {
      if (active) callback(null);
    });

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    if (active) {
      callback(mapRawUser(session?.user));
    }
  });

  return () => {
    active = false;
    subscription.unsubscribe();
  };
}

export async function getCurrentSupabaseUser(): Promise<SupabaseUser | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getUser();
    return mapRawUser(data.user);
  } catch {
    return null;
  }
}

export async function signInWithGoogleSupabase(): Promise<void> {
  if (!supabase) {
    throw new Error(
      `مفتاح VITE_SUPABASE_ANON_KEY غير مضبوط بعد لمشروع Supabase (${SUPABASE_PROJECT_ID}).`
    );
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function signInSupabaseEmail(
  email: string,
  password: string
): Promise<SupabaseUser | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    throw new Error(error.message);
  }
  return mapRawUser(data.user);
}

export async function registerSupabaseEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<SupabaseUser | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: displayName ? { display_name: displayName.slice(0, 80), full_name: displayName.slice(0, 80) } : undefined,
    },
  });
  if (error) {
    throw new Error(error.message);
  }
  return mapRawUser(data.user);
}

export interface SupabaseAdminLinkResult {
  ok: boolean;
  user?: SupabaseUser;
  created?: boolean;
  emailVerified?: boolean;
  verificationSent?: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export async function ensureSupabaseAdminAuth(
  email: string,
  password: string,
  displayName?: string
): Promise<SupabaseAdminLinkResult> {
  if (!supabase) {
    return {
      ok: false,
      errorCode: 'not-configured',
      errorMessage: `مفتاح VITE_SUPABASE_ANON_KEY غير مضبوط لمشروع ${SUPABASE_PROJECT_ID}.`,
    };
  }
  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    return { ok: false, errorCode: 'invalid-input', errorMessage: 'البريد أو كلمة المرور فارغة.' };
  }

  try {
    const existing = await getCurrentSupabaseUser();
    if (existing && (existing.email || '').trim().toLowerCase() === cleanEmail.toLowerCase()) {
      return {
        ok: true,
        user: existing,
        emailVerified: existing.emailVerified,
        created: false,
        verificationSent: false,
      };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (!error && data.user) {
      const mapped = mapRawUser(data.user)!;
      return {
        ok: true,
        user: mapped,
        created: false,
        emailVerified: mapped.emailVerified,
        verificationSent: false,
      };
    }

    const lowerMsg = (error?.message || '').toLowerCase();
    if (lowerMsg.includes('invalid login') || lowerMsg.includes('user not found')) {
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            display_name: (displayName || 'مدير التطبيق').slice(0, 80),
            full_name: (displayName || 'مدير التطبيق').slice(0, 80),
          },
        },
      });
      if (!signUpErr && signUpData.user) {
        const mapped = mapRawUser(signUpData.user)!;
        return {
          ok: true,
          user: mapped,
          created: true,
          emailVerified: mapped.emailVerified,
          verificationSent: !mapped.emailVerified,
        };
      }
      return {
        ok: false,
        errorCode: signUpErr?.name || 'signup-failed',
        errorMessage: signUpErr?.message || 'تعذر ربط حساب المدير بـ Supabase.',
      };
    }

    return {
      ok: false,
      errorCode: error?.name || 'signin-failed',
      errorMessage: error?.message || 'تعذر تسجيل الدخول في Supabase.',
    };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'network-error',
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function updateSupabaseAdminPasswordIfSignedIn(newPassword: string): Promise<boolean> {
  if (!supabase || !newPassword || newPassword.length < 6) return false;
  try {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return false;
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return !error;
  } catch {
    return false;
  }
}

export async function resendSupabaseVerificationEmail(): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!supabase) {
    return { ok: false, message: 'مفتاح VITE_SUPABASE_ANON_KEY غير مضبوط بعد.' };
  }
  const user = await getCurrentSupabaseUser();
  if (!user || !user.email) {
    return { ok: false, message: 'لم يتم تسجيل الدخول في Supabase بعد.' };
  }
  if (user.emailVerified) {
    return { ok: true, message: 'بريدك الإلكتروني موثّق بالفعل في Supabase.' };
  }
  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: user.email,
    });
    if (error) {
      return { ok: false, message: error.message };
    }
    return {
      ok: true,
      message: `تم إرسال رابط التفعيل إلى ${user.email}. افتح بريدك واضغط الرابط ثم اضغط تحديث الحالة.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'تعذر إرسال رابط التفعيل.',
    };
  }
}

export async function reloadSupabaseUser(): Promise<SupabaseUser | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.refreshSession();
    if (data.user) return mapRawUser(data.user);
    return await getCurrentSupabaseUser();
  } catch {
    return null;
  }
}

export async function getSupabaseAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || null;
  } catch {
    return null;
  }
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export const SUPABASE_MEDIA_BUCKET = 'app-media';

export async function uploadMediaToSupabaseStorage(
  blob: Blob,
  folder: 'avatars' | 'moments' | 'gifts' | 'store' | 'emotes' | 'banners' | 'backgrounds' | 'media',
  fileName: string,
  contentType?: string
): Promise<string | null> {
  if (!supabase || !blob || blob.size === 0) return null;
  try {
    const safeName = fileName
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/\.{2,}/g, '.')
      .slice(0, 96);
    const objectPath = `${folder}/${Date.now()}_${safeName || 'file'}`;
    const { error } = await supabase.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .upload(objectPath, blob, {
        contentType: contentType || blob.type || 'application/octet-stream',
        cacheControl: '31536000',
        upsert: true,
      });
    if (error) {
      return null;
    }
    const { data } = supabase.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(objectPath);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const match = dataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return null;
    const mime = match[1];
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}
