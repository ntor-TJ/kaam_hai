# @workspace/mobile

The Kaam Hai mobile app — Expo + expo-router + React Query. Three role stacks
(`(worker)`, `(contractor)`, `(owner)`) behind a phone-OTP onboarding.

## Run
```bash
# device/native builds need the API base URL:
EXPO_PUBLIC_API_URL=https://api.kaamhai.in pnpm --filter @workspace/mobile run dev
```
Store builds: EAS profiles in `eas.json` (development / preview / production); app id `in.kaamhai.app`.

## Layout
```
app/                 # expo-router routes
  _layout.tsx        # providers: App, PersistQueryClient (offline), Auth, Toast, PushManager
  index.tsx          # auth gate → onboarding or role stack
  onboarding.tsx     # language → role → phone → OTP
  (worker|contractor|owner)/  # role tab stacks
  edit-*.tsx, worker-attendance, worker-wallet, contractor-*, owner-*, chat/[id], rate, messages
context/             # AppContext (role/language), AuthContext (session), ToastContext
lib/                 # apiClient (base url + token + refresh), tokenStore, push, analytics
hooks/               # useTranslation (te/hi/ur/en + more), useColors
components/          # JobCard, cards, PushManager, ErrorBoundary, …
```

## Key behaviours
- **Auth**: tokens in expo-secure-store (native) / AsyncStorage (web); refresh-on-401 single-flight
  (`lib/apiClient.ts` + `context/AuthContext.tsx`).
- **Data**: the generated `@workspace/api-client-react` hooks; **offline-first** via
  `PersistQueryClientProvider` (AsyncStorage) so feeds render on poor connectivity.
- **i18n**: Telugu → Hindi → Urdu → English first (Hyderabad); strings in `hooks/useTranslation.ts`.
- **Location**: `expo-location` for the nearby feed + geo-fenced attendance check-in.
- **Push**: `components/PushManager.tsx` registers the Expo token to `POST /me/devices` on sign-in
  and deep-links on tap. Delivery needs a dev/EAS build + `eas init` project id.
- **Analytics**: `lib/analytics.ts` funnel (`signed_in`/`applied`/`hired`), provider-swappable.

Mock data (`data/mockData.ts`) remains only as UI fixtures; live screens use the API.
