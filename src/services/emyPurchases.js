import { emyApi } from '@/api/emyBackendClient';
import {
  getPlayBillingErrorMessage,
  isPlayBillingPlatform,
  purchasePlayCredits,
  purchasePlaySubscription,
  finalizeValidatedPlayPurchase,
  queryPlayBillingProducts,
  restorePlayPurchases,
} from '@/services/playBilling';

export const SUBSCRIPTION_PRODUCT_IDS = Object.freeze({
  plus: 'emy_plus',
  premium: 'emy_premium',
  deluxe: 'emy_deluxe',
});

export const CREDIT_PRODUCT_IDS = Object.freeze({
  credits50: 'emy_credits_50',
  credits150: 'emy_credits_150',
  credits500: 'emy_credits_500_v2',
});

const CANCELLED_PURCHASE_MESSAGE = 'Compra cancelada. Nenhuma cobrança foi feita.';
const GENERIC_PURCHASE_MESSAGE = 'Não foi possível concluir a compra agora. Tente novamente.';

function getProductIdentifier(product = {}) {
  return String(
    product.productIdentifier ||
      product.productId ||
      product.identifier ||
      product.id ||
      product.sku ||
      ''
  );
}

export function getProductPrice(product = null) {
  if (!product) return '';

  return String(
    product.priceString ||
      product.localizedPrice ||
      product.price ||
      product.formattedPrice ||
      product.displayPrice ||
      ''
  ).trim();
}

export function indexProductsById(products = []) {
  return Object.fromEntries(
    (Array.isArray(products) ? products : [])
      .map((product) => [getProductIdentifier(product), product])
      .filter(([id]) => id)
  );
}

export function isAndroidPurchasePlatform() {
  return isPlayBillingPlatform();
}

export async function loadPlayStoreProducts() {
  if (!isPlayBillingPlatform()) {
    return {
      available: false,
      platformAvailable: false,
      subscriptions: {},
      credits: {},
      error: 'Compras disponíveis no app Android.',
    };
  }

  try {
    const result = await queryPlayBillingProducts();

    return {
      available: true,
      platformAvailable: true,
      subscriptions: indexProductsById(result.subscriptions),
      credits: indexProductsById(result.credits),
      error: '',
    };
  } catch (error) {
    return {
      available: false,
      platformAvailable: true,
      subscriptions: {},
      credits: {},
      error: getPlayBillingErrorMessage(error) || 'Não foi possível carregar este produto agora.',
    };
  }
}

function extractProviderTransactionId(result = {}) {
  const transaction = result.transaction || result.purchase || result;

  return String(
    transaction.purchaseToken ||
      transaction.token ||
      transaction.transactionId ||
      transaction.orderId ||
      transaction.id ||
      result.purchaseToken ||
      result.transactionId ||
      ''
  ).trim();
}

function normalizePurchaseError(error) {
  const message = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '').toLowerCase();

  if (message.includes('cancel') || code.includes('cancel')) {
    return CANCELLED_PURCHASE_MESSAGE;
  }

  return getPlayBillingErrorMessage(error) || GENERIC_PURCHASE_MESSAGE;
}

async function processPurchaseOnServer({ user, purchaseType, productId, purchaseResult }) {
  if (!user?.id) {
    throw new Error('Usuário não encontrado.');
  }

  const providerTransactionId = extractProviderTransactionId(purchaseResult);

  const response = await emyApi.functions.invoke('processPurchase', {
    userId: user.id,
    purchaseType,
    productId,
    provider: 'google_play',
    providerTransactionId,
    transaction: purchaseResult?.transaction || purchaseResult || null,
    purchaseToken: providerTransactionId || null,
  });

  const data = typeof response?.data === 'string'
    ? JSON.parse(response.data)
    : response?.data;

  if (!data?.success) {
    throw new Error(data?.error || GENERIC_PURCHASE_MESSAGE);
  }

  return data;
}

export async function buySubscription({ user, productId }) {
  try {
    const purchaseResult = await purchasePlaySubscription(productId);
    const data = await processPurchaseOnServer({
      user,
      purchaseType: 'subscription',
      productId,
      purchaseResult,
    });
    await finalizeValidatedPlayPurchase('subscription', purchaseResult);
    return data;
  } catch (error) {
    throw new Error(normalizePurchaseError(error));
  }
}

export async function buyCredits({ user, productId }) {
  try {
    const purchaseResult = await purchasePlayCredits(productId);
    const data = await processPurchaseOnServer({
      user,
      purchaseType: 'credits',
      productId,
      purchaseResult,
    });
    await finalizeValidatedPlayPurchase('credits', purchaseResult);
    return data;
  } catch (error) {
    throw new Error(normalizePurchaseError(error));
  }
}

export async function restorePurchasesForValidation() {
  try {
    return await restorePlayPurchases();
  } catch (error) {
    throw new Error(normalizePurchaseError(error));
  }
}
