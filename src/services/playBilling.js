import { Capacitor } from '@capacitor/core';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';

export const PLAY_BILLING_PRODUCTS = Object.freeze({
  subscriptions: Object.freeze({
    plus: 'emy_plus',
    premium: 'emy_premium',
    deluxe: 'emy_deluxe',
  }),
  credits: Object.freeze({
    emy_credits_50: 'emy_credits_50',
    emy_credits_150: 'emy_credits_150',
    emy_credits_500_v2: 'emy_credits_500_v2',
  }),
});

const CREDIT_PRODUCT_IDS = Object.freeze(Object.values(PLAY_BILLING_PRODUCTS.credits));
const SUBSCRIPTION_PRODUCT_IDS = Object.freeze(Object.values(PLAY_BILLING_PRODUCTS.subscriptions));

export class PlayBillingError extends Error {
  constructor(message, code = 'billing_error', cause) {
    super(message, { cause });
    this.name = 'PlayBillingError';
    this.code = code;
  }
}

export function isPlayBillingPlatform() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function getPlayBillingErrorMessage(error) {
  const code = String(error?.code || '').toLowerCase();
  const message = String(error?.message || '').toLowerCase();
  if (code.includes('cancel') || message.includes('cancel')) return 'Compra cancelada.';
  if (code.includes('unavailable') || message.includes('unavailable') || message.includes('not supported')) {
    return 'Compras não estão disponíveis neste dispositivo.';
  }
  if (message.includes('item') && (message.includes('unavailable') || message.includes('not found'))) {
    return 'Este produto ainda não está disponível na Google Play.';
  }
  return 'Não foi possível concluir a compra agora. Tente novamente.';
}

function ensureAllowedProduct(value, allowedValues, label) {
  if (!allowedValues.includes(value)) {
    throw new PlayBillingError(`${label} inválido.`, 'invalid_product');
  }
}

async function ensureBillingAvailable() {
  if (!isPlayBillingPlatform()) {
    throw new PlayBillingError(
      'Compras pela Google Play estão disponíveis apenas no app Android.',
      'billing_unavailable',
    );
  }
  try {
    const { isBillingSupported } = await NativePurchases.isBillingSupported();
    if (!isBillingSupported) {
      throw new PlayBillingError('Compras não estão disponíveis neste dispositivo.', 'billing_unavailable');
    }
  } catch (error) {
    if (error instanceof PlayBillingError) throw error;
    throw new PlayBillingError(getPlayBillingErrorMessage(error), error?.code, error);
  }
}

function pendingServerValidation(transaction, details) {
  return { status: 'pending_server_validation', platform: 'android', ...details, transaction };
}

export async function initializePlayBilling() {
  await ensureBillingAvailable();
  return { available: true, platform: 'android' };
}

export async function queryPlayBillingProducts() {
  await ensureBillingAvailable();
  try {
    // The native BillingClient must receive product types in separate queries.
    const { products: subscriptions } = await NativePurchases.getProducts({
      productIdentifiers: SUBSCRIPTION_PRODUCT_IDS,
      productType: PURCHASE_TYPE.SUBS,
    });
    const { products: credits } = await NativePurchases.getProducts({
      productIdentifiers: CREDIT_PRODUCT_IDS,
      productType: PURCHASE_TYPE.INAPP,
    });
    return { subscriptions, credits };
  } catch (error) {
    throw new PlayBillingError(getPlayBillingErrorMessage(error), error?.code, error);
  }
}

export async function purchasePlaySubscription(productId) {
  ensureAllowedProduct(productId, SUBSCRIPTION_PRODUCT_IDS, 'Plano de assinatura');
  await ensureBillingAvailable();
  try {
    const transaction = await NativePurchases.purchaseProduct({
      productIdentifier: productId,
      productType: PURCHASE_TYPE.SUBS,
      quantity: 1,
      // The backend must validate and acknowledge the purchase before granting Plus.
      autoAcknowledgePurchases: false,
    });
    return pendingServerValidation(transaction, {
      kind: 'subscription',
      productId,
    });
  } catch (error) {
    throw new PlayBillingError(getPlayBillingErrorMessage(error), error?.code, error);
  }
}

export async function purchasePlayCredits(productId) {
  ensureAllowedProduct(productId, CREDIT_PRODUCT_IDS, 'Pacote de créditos');
  await ensureBillingAvailable();
  try {
    const transaction = await NativePurchases.purchaseProduct({
      productIdentifier: productId,
      productType: PURCHASE_TYPE.INAPP,
      quantity: 1,
      // Keep ownership until our backend validates and grants the credits.
      // After a successful grant, consumePurchase() allows buying the pack again.
      isConsumable: false,
      autoAcknowledgePurchases: false,
    });
    return pendingServerValidation(transaction, { kind: 'credits', productId });
  } catch (error) {
    throw new PlayBillingError(getPlayBillingErrorMessage(error), error?.code, error);
  }
}

export async function finalizeValidatedPlayPurchase(purchaseType, purchaseResult) {
  const transaction = purchaseResult?.transaction || purchaseResult?.purchase || purchaseResult;
  const purchaseToken = String(transaction?.purchaseToken || transaction?.token || '').trim();
  if (!purchaseToken || !isPlayBillingPlatform()) return;

  if (purchaseType === 'credits') {
    await NativePurchases.consumePurchase({ purchaseToken });
    return;
  }

  await NativePurchases.acknowledgePurchase({ purchaseToken });
}

export async function restorePlayPurchases() {
  await ensureBillingAvailable();
  try {
    await NativePurchases.restorePurchases();
    const { purchases: subscriptions } = await NativePurchases.getPurchases({
      productType: PURCHASE_TYPE.SUBS,
      onlyCurrentEntitlements: true,
    });
    const { purchases: credits } = await NativePurchases.getPurchases({
      productType: PURCHASE_TYPE.INAPP,
      onlyCurrentEntitlements: true,
    });
    return { status: 'pending_server_validation', subscriptions, credits };
  } catch (error) {
    throw new PlayBillingError(getPlayBillingErrorMessage(error), error?.code, error);
  }
}
