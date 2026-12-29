/**
 * Global development gate for the public Eventis web app.
 *
 * While enabled, all existing web routes are hidden behind the minimal
 * "Under Development" landing view without removing any existing code.
 * Set NEXT_PUBLIC_UNDER_DEVELOPMENT=false (or change the default below)
 * to restore the full web application.
 */
export const UNDER_DEVELOPMENT =
  process.env.NEXT_PUBLIC_UNDER_DEVELOPMENT !== "false";
