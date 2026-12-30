process.env.NODE_ENV ??= "test";
process.env.DATABASE_URL ??= "file:./prisma/test.sqlite";
process.env.SHOPIFY_API_KEY ??= "test-api-key";
process.env.SHOPIFY_API_SECRET ??= "test-api-secret";
process.env.SHOPIFY_APP_URL ??= "https://freshslot.example.com";
process.env.SHOPIFY_BILLING_TEST ??= "true";
process.env.SCOPES ??= "read_products,read_orders,read_content";
