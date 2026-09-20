import { createClient } from 'npm:@supabase/supabase-js@2.99.3';

const CREDIT_AMOUNTS: Record<string, number> = {
  emy_credits_50: 50,
  emy_credits_150: 150,
  emy_credits_500_v2: 500,
};

const PLAN_MAP: Record<string, 'plus' | 'premium' | 'deluxe'> = {
  emy_plus: 'plus',
  emy_premium: 'premium',
  emy_deluxe: 'deluxe',
};

const GOOGLE_PLAY_PACKAGE_NAME = 'com.base69acd7590b31bc48d103fbcf.app';
const GOOGLE_PLAY_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function getRequiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

function isProductionEnvironment() {
  const value = String(
    Deno.env.get('APP_ENV') ||
      Deno.env.get('ENVIRONMENT') ||
      Deno.env.get('DENO_ENV') ||
      '',
  ).toLowerCase();

  return value === 'production' || value === 'prod';
}

function isUnverifiedSandboxAllowed() {
  return Deno.env.get('ALLOW_UNVERIFIED_PURCHASES') === 'true' && !isProductionEnvironment();
}

function b64url(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function encodeB64url(value: string) {
  return b64url(new TextEncoder().encode(value));
}

function pkcs8FromPem(value: string) {
  const pem = value.replace(/\\n/g, '\n');
  const raw = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
  const binary = atob(raw);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function getGooglePlayAccessToken() {
  const account = JSON.parse(getRequiredEnv('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'));
  const tokenUri = account.token_uri || 'https://oauth2.googleapis.com/token';
  const now = Math.floor(Date.now() / 1000);
  const header = encodeB64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = encodeB64url(JSON.stringify({
    iss: account.client_email,
    scope: GOOGLE_PLAY_SCOPE,
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = header + '.' + claims;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pkcs8FromPem(account.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );
  const assertion = unsigned + '.' + b64url(new Uint8Array(signature));
  const response = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const data = await response.json();
  if (!response.ok || !data?.access_token) throw new Error('Google Play OAuth failed');
  return String(data.access_token);
}

async function sha256Hex(value: string) {
  if (!value) return '';

  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function validateGooglePlayPurchase(
  purchaseType: string,
  productId: string,
  purchaseToken: string,
) {
  if (!purchaseToken) return { valid: false, reason: 'missing_purchase_token' };
  const accessToken = await getGooglePlayAccessToken();
  let url: string;

  if (purchaseType === 'subscription') {
    url = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' +
      encodeURIComponent(GOOGLE_PLAY_PACKAGE_NAME) +
      '/purchases/subscriptionsv2/tokens/' + encodeURIComponent(purchaseToken);
  } else {
    url = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' +
      encodeURIComponent(GOOGLE_PLAY_PACKAGE_NAME) +
      '/purchases/products/' + encodeURIComponent(productId) +
      '/tokens/' + encodeURIComponent(purchaseToken);
  }

  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + accessToken },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { valid: false, reason: 'google_play_rejected', status: response.status };

  if (purchaseType === 'subscription') {
    const allowed = new Set([
      'SUBSCRIPTION_STATE_ACTIVE',
      'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
    ]);
    const items = Array.isArray(data?.lineItems) ? data.lineItems : [];
    const productMatches = items.some((item: { productId?: string }) => item?.productId === productId);
    return { valid: allowed.has(String(data?.subscriptionState || '')) && productMatches, data };
  }

  return { valid: Number(data?.purchaseState) === 0, data };
}

function buildSafePurchaseMetadata(body: Record<string, unknown>, providerTransactionHash: string) {
  return {
    provider: body?.provider || 'google_play',
    productId: body?.productId || body?.product_id || null,
    purchaseType: body?.purchaseType || body?.purchase_type || null,
    providerTransactionHash: providerTransactionHash || null,
    platform: 'android',
    validation: isUnverifiedSandboxAllowed() ? 'local_sandbox_unverified' : 'pending_server_validation',
  };
}

function createServiceClient() {
  return createClient(
    getRequiredEnv('SUPABASE_URL'),
    getRequiredEnv('SUPABASE_SERVICE_ROLE_KEY')
  );
}

async function getAuthedUser(req: Request) {
  const supabase = createClient(
    getRequiredEnv('SUPABASE_URL'),
    getRequiredEnv('SUPABASE_ANON_KEY'),
    {
      global: {
        headers: {
          Authorization: req.headers.get('Authorization') || '',
        },
      },
    },
  );
  const { data, error } = await supabase.auth.getUser();

  if (error || !data?.user) {
    const authError = new Error(error?.message || 'Unauthorized');
    authError.name = 'AuthError';
    throw authError;
  }

  return data.user;
}

async function ensureProfile(supabase: ReturnType<typeof createServiceClient>, user: { id: string; email?: string }) {
  const { data: existing, error: selectError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (selectError) throw selectError;
  if (existing) return existing;

  const { data, error } = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      email: user.email || null,
      role: 'user',
      plan: 'free',
      credits: 0,
      messages_today: 0,
      last_reset_at: new Date().toISOString(),
      metadata: {},
    })
    .select('*')
    .single();

  if (error) throw error;

  return data;
}

async function insertPurchase(
  supabase: ReturnType<typeof createServiceClient>,
  payload: Record<string, unknown>,
) {
  const { data, error } = await supabase
    .from('purchases')
    .insert(payload)
    .select('*')
    .single();

  if (error) throw error;

  return data;
}

async function findCompletedPurchase(
  supabase: ReturnType<typeof createServiceClient>,
  userId: string,
  providerTransactionId: string,
) {
  if (!providerTransactionId) return null;

  const { data, error } = await supabase
    .from('purchases')
    .select('*')
    .eq('user_id', userId)
    .eq('provider_transaction_id', providerTransactionId)
    .eq('status', 'completed')
    .maybeSingle();

  if (error) throw error;

  return data || null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed' }, 405);
  }

  try {
    const authUser = await getAuthedUser(req);
    const body = await req.json().catch(() => ({}));
    const userId = String(body?.userId || body?.user_id || '').trim();
    const purchaseType = String(body?.purchaseType || body?.purchase_type || '').trim();
    const productId = String(body?.productId || body?.product_id || '').trim();
    const providerTransactionId = String(
      body?.providerTransactionId ||
        body?.provider_transaction_id ||
        body?.purchaseToken ||
        body?.purchase_token ||
        '',
    ).trim();

    if (!userId || !purchaseType) {
      return jsonResponse(
        { success: false, error: 'Missing required fields: userId, purchaseType' },
        400,
      );
    }

    if (userId !== authUser.id) {
      return jsonResponse({ success: false, error: 'Forbidden: userId mismatch' }, 403);
    }

    const supabase = createServiceClient();
    const profile = await ensureProfile(supabase, {
      id: authUser.id,
      email: authUser.email,
    });
    const currentCredits = Number(profile?.credits || 0);
    const currentPlan = String(profile?.plan || 'free');
    const allowUnverified = isUnverifiedSandboxAllowed();
    const providerTransactionHash = await sha256Hex(providerTransactionId);

    const existingCompletedPurchase = await findCompletedPurchase(
      supabase,
      authUser.id,
      providerTransactionHash,
    );

    if (existingCompletedPurchase) {
      return jsonResponse({
        success: true,
        duplicate: true,
        user: {
          id: authUser.id,
          email: authUser.email,
          credits: currentCredits,
          plan: currentPlan,
        },
        profile,
        purchase: existingCompletedPurchase,
      });
    }

    let creditsDelta = 0;
    let nextCredits = currentCredits;
    let nextPlan = currentPlan;
    let profilePatch: Record<string, unknown> = {};

    if (purchaseType === 'credits') {
      creditsDelta = CREDIT_AMOUNTS[productId] || 0;
      if (!creditsDelta) {
        return jsonResponse(
          { success: false, error: `Unknown credits productId: ${productId}` },
          400,
        );
      }
      nextCredits = currentCredits + creditsDelta;
      profilePatch = { credits: nextCredits };
    } else if (purchaseType === 'subscription') {
      const plan = PLAN_MAP[productId];
      if (!plan) {
        return jsonResponse(
          { success: false, error: `Unknown subscription productId: ${productId}` },
          400,
        );
      }
      nextPlan = plan;
      creditsDelta = 0;
      nextCredits = currentCredits;
      profilePatch = {
        plan,
        credits: nextCredits,
        subscription_status: 'active',
        subscription_product_id: productId,
      };
    } else {
      return jsonResponse(
        { success: false, error: `Unknown purchaseType: ${purchaseType}` },
        400,
      );
    }

    let verifiedByGoogle = false;
    if (!allowUnverified) {
      const validation = await validateGooglePlayPurchase(
        purchaseType,
        productId,
        providerTransactionId,
      );
      if (!validation.valid) {
        return jsonResponse(
          { success: false, error: 'Google Play purchase validation failed' },
          402,
        );
      }
      verifiedByGoogle = true;
    }

    const purchasePayload = {
      user_id: authUser.id,
      purchase_type: purchaseType,
      product_id: productId || null,
      provider: body?.provider || 'google_play',
      provider_transaction_id: providerTransactionHash || null,
      status: 'completed',
      credits_delta: creditsDelta,
      plan: nextPlan,
      raw_payload: {
        ...buildSafePurchaseMetadata(body, providerTransactionHash),
        validation: verifiedByGoogle ? 'google_play_verified' : 'local_sandbox_unverified',
      },
    };

    const purchase = await insertPurchase(supabase, purchasePayload);

    const { data: updatedProfile, error: updateError } = await supabase
      .from('profiles')
      .update(profilePatch)
      .eq('id', authUser.id)
      .select('*')
      .single();

    if (updateError) throw updateError;

    return jsonResponse({
      success: true,
      user: {
        id: authUser.id,
        email: authUser.email,
        credits: Number(updatedProfile?.credits || 0),
        plan: updatedProfile?.plan || 'free',
      },
      profile: updatedProfile,
      purchase,
    });
  } catch (err) {
    const status = err instanceof Error && err.name === 'AuthError' ? 401 : 500;

    return jsonResponse(
      {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      },
      status,
    );
  }
});
