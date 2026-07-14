import { getSupabaseClient } from '@/api/supabaseClient';

export const uploadAdapterStatus = 'supabase-storage';

const DEFAULT_BUCKET = 'emy-uploads';

function getUploadBucket() {
  return import.meta.env.VITE_SUPABASE_UPLOAD_BUCKET || DEFAULT_BUCKET;
}

function sanitizeFileName(name = 'upload') {
  const normalized = String(name || 'upload')
    .normalize('NFD')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

  return normalized || 'upload';
}

function getFileExtension(file) {
  const name = file?.name || '';
  const match = String(name).match(/\.([a-zA-Z0-9]+)$/);
  if (match) return match[1].toLowerCase();

  const type = String(file?.type || '');
  if (type.includes('/')) return type.split('/').pop().toLowerCase();

  return 'bin';
}

function randomId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function uploadFile({ file, userId, folder = '' } = {}) {
  if (!file) {
    throw new Error('[uploadAdapter] file is required.');
  }

  const supabase = getSupabaseClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) throw authError;

  const ownerId = String(userId || authData?.user?.id || '').trim();

  if (!ownerId) {
    const error = new Error('Usuário não autenticado para upload.');
    error.status = 401;
    throw error;
  }

  const extension = getFileExtension(file);
  const safeName = sanitizeFileName(file.name || `upload.${extension}`);
  const cleanFolder = String(folder || '').replace(/^\/+|\/+$/g, '');
  const objectPath = [ownerId, cleanFolder, `${randomId()}-${safeName}`]
    .filter(Boolean)
    .join('/');
  const bucket = getUploadBucket();

  const { data, error } = await supabase.storage.from(bucket).upload(objectPath, file, {
    contentType: file.type || `application/${extension}`,
    upsert: false,
  });

  if (error) throw error;

  const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(data.path);
  const fileUrl = publicData?.publicUrl || null;

  return {
    bucket,
    path: data.path,
    file_url: fileUrl,
    fileUrl,
    publicUrl: fileUrl,
  };
}

export const uploadAdapter = {
  uploadFile,
  UploadFile: uploadFile,
};

export default uploadAdapter;
