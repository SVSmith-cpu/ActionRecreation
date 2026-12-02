/*
# Assign default "Бессрочный" tariff when a user becomes a contractor

1. Modified functions
- `set_user_role(target uuid, new_role text)` — extended. After changing the
  profile role, when the new role is 'contractor':
  1) Creates a `contractors` row for the user if none exists yet
     (linked by `user_id`, company fields left empty for later editing,
     email copied from the profile).
  2) Subscribes that contractor to the default tariff "Бессрочный"
     (the seeded free, unlimited, active tariff) by inserting a
     `contractor_tariffs` row with payment_date = today, paid_amount = 0,
     paid_until = NULL (unlimited), but ONLY if the contractor has no
     subscription rows at all — existing paid subscriptions are never touched.
- Role-change permission checks and validation are unchanged: only a
  super administrator can call the function.

2. Security
- Function stays SECURITY DEFINER with a fixed search_path.
- EXECUTE grants unchanged (authenticated only).
- No new tables, columns, or policies. No data is deleted or modified
  other than the profile role update and the automated contractor +
  subscription creation described above.
*/

CREATE OR REPLACE FUNCTION public.set_user_role(target uuid, new_role text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  cid uuid;
  tid uuid;
BEGIN
  IF coalesce((SELECT role FROM public.profiles WHERE id = auth.uid()), '') <> 'super_admin' THEN
    RAISE EXCEPTION 'Только супер администратор может изменять тип учётной записи';
  END IF;
  IF new_role NOT IN ('user','contractor','admin','super_admin') THEN
    RAISE EXCEPTION 'Недопустимый тип учётной записи';
  END IF;
  UPDATE public.profiles SET role = new_role WHERE id = target;

  IF new_role = 'contractor' THEN
    SELECT id INTO cid FROM public.contractors WHERE user_id = target LIMIT 1;
    IF cid IS NULL THEN
      INSERT INTO public.contractors (company_name, company_address, service_address, inn, phone, email, user_id)
      VALUES ('', '', '', '', '',
              coalesce((SELECT email FROM public.profiles WHERE id = target), ''), target)
      RETURNING id INTO cid;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.contractor_tariffs WHERE contractor_id = cid) THEN
      SELECT id INTO tid
      FROM public.tariffs
      WHERE name = 'Бессрочный' AND status = 'active'
      ORDER BY price_per_month
      LIMIT 1;
      IF tid IS NULL THEN
        SELECT id INTO tid
        FROM public.tariffs
        WHERE unlimited = true AND status = 'active'
        ORDER BY price_per_month
        LIMIT 1;
      END IF;
      IF tid IS NOT NULL THEN
        INSERT INTO public.contractor_tariffs (contractor_id, tariff_id, payment_date, paid_amount, paid_until)
        VALUES (cid, tid, CURRENT_DATE, 0, NULL);
      END IF;
    END IF;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_user_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_role(uuid, text) TO authenticated;
