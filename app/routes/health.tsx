import type { LoaderFunctionArgs } from "react-router";
import { SUPPORTED_LOCALES } from "../i18n/config";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  return Response.json(
    {
      ok: true,
      service: "freshslot",
      // Coolify injects the deployed git SHA as SOURCE_COMMIT.
      commit: process.env.SOURCE_COMMIT || "unknown",
      localeCount: SUPPORTED_LOCALES.length,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
};
