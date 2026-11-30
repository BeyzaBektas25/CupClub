
BEGIN;

WITH ranked_products AS (
    SELECT
        bp."id",
        ROW_NUMBER() OVER (
            PARTITION BY bp."branch_id"
            ORDER BY random()
        ) AS row_num
    FROM "BranchProducts" bp
    JOIN "Products" p ON p."id" = bp."product_id"
    WHERE p."is_active" = true
)
UPDATE "BranchProducts" bp
SET "is_in_stock" = (ranked_products.row_num > 10)
FROM ranked_products
WHERE bp."id" = ranked_products."id";

COMMIT;
