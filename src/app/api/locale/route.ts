import { cookies } from "next/headers";
import { jsonError, jsonOk } from "@/lib/http";
import { isAppLocale, LOCALE_COOKIE } from "@/i18n/config";
import { AppError } from "@/lib/errors";
import { readRequestJsonObject, requireString } from "@/lib/validation";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readRequestJsonObject(request);
    const locale = requireString(body, "locale", 2, 8);
    if (!isAppLocale(locale)) {
      throw new AppError(400, "errors.invalidField", { field: "locale" });
    }

    const store = await cookies();
    store.set(LOCALE_COOKIE, locale, {
      path: "/",
      sameSite: "lax",
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 365,
    });

    return jsonOk({ locale });
  } catch (error) {
    return jsonError(error);
  }
}
