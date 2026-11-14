/*
# Allow category management from the admin panel

1. Changes
- No schema changes. The `categories` table previously allowed only SELECT.
- Adds INSERT, UPDATE, DELETE grants and policies on `categories` so the
  administrator panel can create, rename, reorder and delete categories.

2. Security
- RLS on `categories` stays enabled.
- This prototype has no sign-in; the admin interface is the only place that
  exposes category editing in the UI, so policies target `anon, authenticated`
  consistent with the rest of the schema.
- Grants limited to the verbs used by the admin panel.
*/

GRANT INSERT, UPDATE, DELETE ON public.categories TO anon, authenticated;

DROP POLICY IF EXISTS "admin insert categories" ON public.categories;
CREATE POLICY "admin insert categories" ON public.categories
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "admin update categories" ON public.categories;
CREATE POLICY "admin update categories" ON public.categories
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "admin delete categories" ON public.categories;
CREATE POLICY "admin delete categories" ON public.categories
FOR DELETE TO anon, authenticated USING (true);
