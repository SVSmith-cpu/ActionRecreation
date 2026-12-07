/*
# Make "first service" tie-break deterministic

1. Purpose
All seeded services share the same created_at timestamp, so "the newest
published service" was ambiguous and every tied row stayed visible. This
migration makes the kept service unique: among the contractor's published
services, the one with the greatest (created_at, id) pair is kept visible when
the tariff expires.

2. Modified functions
- svc_is_newest_published(uuid, uuid): compares the given service's
  (created_at, id) pair against the top row of the contractor's published
  services ordered by created_at DESC, id DESC. Logic otherwise unchanged.

3. Security changes
- None: same SECURITY DEFINER function, same grants.

4. Important notes
- No data is modified.
*/

CREATE OR REPLACE FUNCTION svc_is_newest_published(p_contractor uuid, p_service uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM services s
    WHERE s.id = p_service
      AND s.contractor_id = p_contractor
      AND s.status = 'published'
      AND s.created_at = (
        SELECT s2.created_at FROM services s2
        WHERE s2.contractor_id = p_contractor AND s2.status = 'published'
        ORDER BY s2.created_at DESC, s2.id DESC
        LIMIT 1
      )
      AND s.id = (
        SELECT s2.id FROM services s2
        WHERE s2.contractor_id = p_contractor AND s2.status = 'published'
        ORDER BY s2.created_at DESC, s2.id DESC
        LIMIT 1
      )
  );
$$;
