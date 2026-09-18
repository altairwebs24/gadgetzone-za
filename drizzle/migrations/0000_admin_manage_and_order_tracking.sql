-- Let existing admins manage the admin list
GRANT INSERT, DELETE ON public.admin_emails TO authenticated;
GRANT ALL ON public.admin_emails TO service_role;

CREATE POLICY "Admins can add admin emails"
  ON public.admin_emails FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can remove admin emails"
  ON public.admin_emails FOR DELETE TO authenticated
  USING (public.is_admin());

-- Order tracking fields
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS tracking_code text,
  ADD COLUMN IF NOT EXISTS tracking_note text,
  ADD COLUMN IF NOT EXISTS tracking_updated_at timestamptz;

-- Customer-facing lookup: order reference (last 8 chars of id, or full id) + phone
CREATE OR REPLACE FUNCTION public.track_order(_reference text, _phone text)
RETURNS TABLE (
  reference text,
  customer_name text,
  status text,
  tracking_code text,
  tracking_note text,
  total_zar integer,
  items jsonb,
  created_at timestamptz,
  tracking_updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    right(o.id::text, 8) AS reference,
    o.customer_name,
    o.status,
    o.tracking_code,
    o.tracking_note,
    o.total_zar,
    o.items,
    o.created_at,
    o.tracking_updated_at
  FROM public.orders o
  WHERE (
      lower(right(o.id::text, 8)) = lower(btrim(coalesce(_reference, '')))
      OR o.id::text = lower(btrim(coalesce(_reference, '')))
    )
    AND regexp_replace(o.phone, '\D', '', 'g') = regexp_replace(coalesce(_phone, ''), '\D', '', 'g')
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.track_order(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.track_order(text, text) TO anon, authenticated;