import type { LoaderFunctionArgs } from "react-router";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  return Response.json(
    { ok: true, service: "freshslot" },
    { headers: { "Cache-Control": "no-store" } },
  );
};
