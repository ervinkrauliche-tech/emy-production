# Google Play Billing

The Android app includes Google Play Billing through `@capgo/native-purchases`.

## Products

- Subscription: `emy_plus`
  - Base plan: `monthly`
  - Base plan: `yearly`
- One-time products: `credits_50`, `credits_150`, `emy_credits_500`

These IDs must be created and activated in Google Play Console before they are returned by product queries.

## Required server validation

The frontend purchase service intentionally returns `pending_server_validation`. It never changes the user's plan or credit balance.

Before enabling real purchases in the UI, add an authenticated backend endpoint that:

1. Receives the product ID, purchase token, and authenticated Supabase user ID.
2. Validates the token with the Google Play Developer API for this Android package.
3. Checks product ID, purchase state, package, and subscription/base-plan status.
4. Stores the Google order/token idempotently so the same purchase cannot be granted twice.
5. Grants the subscription or credits only after successful validation.
6. Acknowledges subscriptions and consumes credit products only after the grant succeeds.

Google service-account credentials belong only in backend secrets. Never bundle them in React, Capacitor, Gradle resources, or the APK/AAB.
