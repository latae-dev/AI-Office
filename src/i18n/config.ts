export const LOCALES = ["th", "en"] as const;
export type AppLocale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = "th";
export const LOCALE_COOKIE = "aioffice_locale";

export function isAppLocale(value: string): value is AppLocale {
  return LOCALES.includes(value as AppLocale);
}
