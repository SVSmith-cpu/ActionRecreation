/*
# Repair contractor account links and default tariffs

1. Existing data repair
- Finds every profile with role `contractor` that has no contractor record
  linked through `contractors.user_id`.
- Reuses a single existing contractor with the same email when available;
  otherwise creates a contractor profile with editable empty business fields
  and the account email.
- Adds the active free tariff `Бессрочный` when that contractor has no tariff
  history. Existing paid or other tariff history is preserved.

2. Ongoing behavior
- The previously updated `set_user_role` function continues to create the
  contractor record and default tariff whenever a user is newly changed to the
  `contractor` role.

3. Security and data safety
- No tables or columns are added or removed.
- No existing services, payments, or tariff history are deleted or changed.
- The repair is idempotent and only fills missing account links and missing
  tariff history.
*/

DO $$
DECLARE
  profile_row record;
  v_contractor_id uuid;
  default_tariff_id uuid;
BEGIN
  SELECT id INTO default_tariff_id
  FROM public.tariffs
  WHERE name = 'Бессрочный' AND status = 'active'
  ORDER BY price_per_month
  LIMIT 1;

  IF default_tariff_id IS NULL THEN
    SELECT id INTO default_tariff_id
    FROM public.tariffs
    WHERE unlimited = true AND status = 'active'
    ORDER BY price_per_month
    LIMIT 1;
  END IF;

  FOR profile_row IN
    SELECT id, email
    FROM public.profiles
    WHERE role = 'contractor'
  LOOP
    SELECT c.id INTO v_contractor_id
    FROM public.contractors AS c
    WHERE c.user_id = profile_row.id
    LIMIT 1;

    IF v_contractor_id IS NULL THEN
      SELECT c.id INTO v_contractor_id
      FROM public.contractors AS c
      WHERE lower(c.email) = lower(profile_row.email)
        AND c.user_id IS NULL
      LIMIT 1;

      IF v_contractor_id IS NOT NULL THEN
        UPDATE public.contractors
        SET user_id = profile_row.id
        WHERE id = v_contractor_id;
      ELSE
        INSERT INTO public.contractors (
          company_name, company_address, service_address, inn, phone, email, user_id
        )
        VALUES ('', '', '', '', '', coalesce(profile_row.email, ''), profile_row.id)
        RETURNING id INTO v_contractor_id;
      END IF;
    END IF;

    IF default_tariff_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1
         FROM public.contractor_tariffs AS ct
         WHERE ct.contractor_id = v_contractor_id
       ) THEN
      INSERT INTO public.contractor_tariffs (
        contractor_id, tariff_id, payment_date, paid_amount, paid_until
      )
      VALUES (v_contractor_id, default_tariff_id, CURRENT_DATE, 0, NULL);
    END IF;
  END LOOP;
END $$;
