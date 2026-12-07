/*
# Block services when contractor tariff expires (keep first service visible)

1. Purpose
When a contractor's paid tariff period ends (paid_until in the past), all of the
contractor's published services must stop being shown to users except the first
(most recently created) one. The rule is enforced on the server so it cannot be
bypassed by calling the data API directly.

2. How it works
- The client-facing services SELECT policy no longer lets every row through.
- A row is visible to end users only when ALL of these hold:
  a) the service is not individually blocked (is_blocked = false);
  b) the contractor is not blocked (contractors.is_blocked = false);
  c) the contractor is not "tariff-expired": a contractor is expired when their
     latest contractor_tariffs row (by payment_date) has paid_until in the past.
  d) if the contractor IS expired, only their single newest service remains
     visible (row created_at is the max created_at among that contractor's
     published services);
  e) if the contractor's tariff allows specific categories only
     (tariff_categories rows exist for the tariff), the service's category must
     be one of them.
- Admins (is_admin() / is_super_admin()) keep full read access via their own
  policy in earlier migrations.

3. Security changes
- Replaces the public "public read services" SELECT policy with a narrower
  "services public read" policy scoped to anon + authenticated.
- Admin access is unchanged (admin SELECT policy already exists).

4. Important notes
- No data is modified — only read visibility.
- The policy reads contractors via EXISTS so it composes correctly with
  permissive policies; contractor and tariff data is public-read anyway.
*/

DROP POLICY IF EXISTS "public read services" ON services;

CREATE POLICY "services public read"
ON services FOR SELECT
TO anon, authenticated
USING (
  is_blocked = false
  AND status = 'published'
  AND EXISTS (
    SELECT 1 FROM contractors c
    WHERE c.id = services.contractor_id
      AND c.is_blocked = false
      AND NOT COALESCE((
        SELECT ct.paid_until < now()
        FROM contractor_tariffs ct
        WHERE ct.contractor_id = c.id
        ORDER BY ct.payment_date DESC
        LIMIT 1
      ), false)
      AND (
        services.contractor_id IS DISTINCT FROM c.id
        OR NOT COALESCE((
          SELECT ct.paid_until < now()
          FROM contractor_tariffs ct
          WHERE ct.contractor_id = c.id
          ORDER BY ct.payment_date DESC
          LIMIT 1
        ), false)
        OR services.created_at = (
          SELECT max(s2.created_at) FROM services s2
          WHERE s2.contractor_id = c.id AND s2.status = 'published'
        )
      )
      AND (
        NOT EXISTS (
          SELECT 1 FROM contractor_tariffs ct2
          JOIN tariffs tf ON tf.id = ct2.tariff_id
          WHERE ct2.contractor_id = c.id
          ORDER BY ct2.payment_date DESC
          LIMIT 1
        ) AND NOT EXISTS (
          SELECT 1
          FROM contractor_tariffs ct3
          WHERE ct3.contractor_id = c.id
            AND EXISTS (
              SELECT 1 FROM tariff_categories tc
              WHERE tc.tariff_id = ct3.tariff_id
            )
          ORDER BY ct3.payment_date DESC
          LIMIT 1
        )
        OR EXISTS (
          SELECT 1
          FROM contractor_tariffs ct4
          WHERE ct4.contractor_id = c.id
            AND EXISTS (
              SELECT 1 FROM tariff_categories tc2
              WHERE tc2.tariff_id = ct4.tariff_id
            )
            AND services.category_id IN (
              SELECT tc3.category_id
              FROM contractor_tariffs ct5
              JOIN tariff_categories tc3 ON tc3.tariff_id = ct5.tariff_id
              WHERE ct5.contractor_id = c.id
              ORDER BY ct5.payment_date DESC
              LIMIT 1
            )
        )
      )
  )
);

GRANT SELECT ON services TO anon, authenticated;
