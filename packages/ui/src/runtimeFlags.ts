// Build-time switches for the portals. Development-only switches never apply to production builds.
export interface PortalBuildEnv {
  PROD: boolean;
  VITE_AUTH_ENABLED?: string;
  VITE_DEMO_DATA?: string;
}

// Supabase sign-in is required unless a development build turns it off for the offline prototype.
export const isAuthEnabled = (env: PortalBuildEnv): boolean => env.PROD || env.VITE_AUTH_ENABLED !== "false";

// Demo catalogues and sample records are on only in development builds that ask for them.
export const isDemoDataRequested = (env: PortalBuildEnv): boolean => !env.PROD && env.VITE_DEMO_DATA === "true";
