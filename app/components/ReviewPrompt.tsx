import { useEffect, useRef } from "react";
import { useFetcher, useSearchParams } from "react-router";
import { REVIEW_PROMPT_PARAM } from "../utils/review-prompt";

type ReviewRequester = {
  reviews: {
    request: () => Promise<{ success: boolean }>;
  };
};

function reviewRequester(): ReviewRequester | null {
  const host = globalThis as typeof globalThis & { shopify?: ReviewRequester };
  return host.shopify?.reviews ? host.shopify : null;
}

export function ReviewPrompt({
  autoRequest = false,
}: {
  autoRequest?: boolean;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const fetcher = useFetcher();
  const requested = useRef(false);
  const shouldAsk =
    autoRequest || searchParams.get(REVIEW_PROMPT_PARAM) === "1";
  const markSubmitted = useRef(false);

  useEffect(() => {
    if (!shouldAsk || requested.current) return;

    let cancelled = false;
    let attempts = 0;

    const ask = () => {
      if (cancelled || requested.current) return;

      const shopify = reviewRequester();
      if (!shopify) {
        attempts += 1;
        if (attempts < 40) window.setTimeout(ask, 50);
        return;
      }

      requested.current = true;
      const next = new URLSearchParams(searchParams);
      next.delete(REVIEW_PROMPT_PARAM);
      setSearchParams(next, { replace: true });

      void shopify.reviews
        .request()
        .catch(() => {
          // Shopify decides whether the modal can appear.
        })
        .finally(() => {
          if (!markSubmitted.current) {
            markSubmitted.current = true;
            fetcher.submit(
              { intent: "review-prompted" },
              { method: "post", action: "/app" },
            );
          }
        });
    };

    ask();
    return () => {
      cancelled = true;
    };
  }, [autoRequest, fetcher, searchParams, setSearchParams, shouldAsk]);

  return null;
}
