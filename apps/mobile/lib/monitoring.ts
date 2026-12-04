import * as Sentry from "@sentry/react-native";

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment:
    process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT ||
    (__DEV__ ? "development" : "production"),
  sendDefaultPii: false,
  tracesSampleRate: 0,
  maxBreadcrumbs: 0,
  initialScope: { tags: { application: "mobile" } },
  beforeSend(event) {
    event.user = undefined;
    event.request = undefined;
    event.extra = undefined;
    event.contexts = undefined;
    event.breadcrumbs = [];
    event.message = event.message ? "Captured application error" : undefined;
    event.logentry = undefined;
    for (const exception of event.exception?.values ?? []) {
      exception.value = exception.type ?? "Error";
    }
    return event;
  },
});

export { Sentry };
