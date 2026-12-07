/*
# Fix services read policy: extract expiry/category logic into functions

1. Purpose
The previous single-policy version caused "infinite recursion detected in policy
for relation services" because the policy queried the services table itself.
This migration moves the per-contractor decision into SECURITY DEFINER helper
functions that bypass RLS, eliminating recursion.

2. New functions (SECURITY DEFINER, search_path pinned)
- contractor_expired(uuid) returns boolean — true when the contractor's latest
  contractor_tariffs row has paid_until in the past.
- contractor_latest_tariff(uuid) returns uuid — the tariff_id of the
  contractor's latest contractor_tariffs row (null if none).
- tariff_has_categories(uuid) returns boolean — whether a tariff restricts
  services to specific categories (any tariff_categories rows exist).
- tariff_allows_category(uuid, uuid) returns boolean — whether a category is
  allowed by a tariff. A tariff with no category restrictions allows everything.
- contractor_first_service_allowed(uuid, uuid) returns boolean — whether a
  given service is the newest published service of its contractor (kept visible
  when the tariff expired). Uses a service security definer helper to avoid
  recursion.

3. Security changes
- Replaces the recursive "services public read" policy with one that calls the
  helpers above.
- All helpers are SECURITY DEFINER owned by postgres, with search_path pinned
  to public. EXECUTE is granted to anon and authenticated (they only compute
  visibility booleans over public-read data; no sensitive columns).
- The services visibility helper queries services as the function owner, which
  bypasses RLS and avoids infinite recursion.

4. Important notes
- No data is modified — only read visibility logic.
- The expiry rule: when a contractor's latest tariff payment is expired, end
  users still see that contractor's newest published service (the "first" one);
  the rest are hidden until the tariff is renewed.
- Category restriction: when the contractor's current tariff has category
  bindings, only services in those categories are visible to end users. A
  tariff without bindings allows all categories.
*/

CREATE OR REPLACE FUNCTION contractor_expired(p_contractor uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT ct.paid_until < now()
     FROM contractor_tariffs ct
     WHERE ct.contractor_id = p_contractor
     ORDER BY ct.payment_date DESC
     LIMIT 1),
    false
  );
$$;

CREATE OR REPLACE FUNCTION contractor_latest_tariff(p_contractor uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    SELECT ct.tariff_id
    FROM contractor_tariffs ct
    WHERE ct.contractor_id = p_contractor
    ORDER BY ct.payment_date DESC
    LIMIT 1
  );
$$;

CREATE OR REPLACE FUNCTION tariff_has_categories(p_tariff uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM tariff_categories tc WHERE tc.tariff_id = p_tariff);
$$;

CREATE OR REPLACE FUNCTION tariff_allows_category(p_tariff uuid, p_category uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT tariff_has_categories(p_tariff)
     OR  EXISTS (
       SELECT 1 FROM tariff_categories tc
       WHERE tc.tariff_id = p_tariff AND tc.category_id = p_category
     );
$$;

CREATE OR REPLACE FUNCTION svc_is_newest_published(p_contractor uuid, p_service uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max timestamptz;
BEGIN
  SELECT max(created_at) INTO v_max FROM services
  WHERE services.contractor_id = p_contractor AND services.status = 'published';
  RETURN EXISTS (
    SELECT 1 FROM services s
    WHERE s.id = p_service
      AND s.contractor_id = p_contractor
      AND s.status = 'published'
      AND s.created_at = v_max
  );
END;
$$;

CREATE OR REPLACE FUNCTION svc_visible_public(p_service uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service services;
BEGIN
  SELECT * INTO v_service FROM services WHERE id = p_service;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v_service.is_blocked OR v_service.status <> 'published' THEN
    RETURN false;
  END IF;
  IF v_service.contractor_id IS NULL THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM contractors c WHERE c.id = v_service.contractor_id AND c.is_blocked) THEN
    RETURN false;
  END IF;
  IF contractor_expired(v_service.contractor_id)
     AND NOT svc_is_newest_published(v_service.contractor_id, v_service.id) THEN
    RETURN false;
  END IF;
  IF NOT tariff_allows_category(contractor_latest_tariff(v_service.contractor_id), v_service.category_id) THEN
    RETURN false;
  END IF;
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION contractor_expired(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION contractor_latest_tariff(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION tariff_has_categories(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION tariff_allows_category(uuid, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION svc_is_newest_published(uuid, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION svc_visible_public(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION contractor_expired(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION contractor_latest_tariff(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION tariff_has_categories(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION tariff_allows_category(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION svc_is_newest_published(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION svc_visible_public(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "services public read" ON services;

CREATE POLICY "services public read"
ON services FOR SELECT
TO anon, authenticated
USING (svc_visible_public(id));

GRANT SELECT ON services TO anon, authenticated;
GRANT EXECUTE ON FUNCTION svc_visible_public(uuid) TO anon, authenticated;
