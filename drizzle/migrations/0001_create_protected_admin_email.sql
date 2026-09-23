CREATE OR REPLACE FUNCTION public.protect_admin_email()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF lower(OLD.email) = 'altairwebs24@gmail.com' THEN
    RAISE EXCEPTION 'This admin email is protected and cannot be removed';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS protect_admin_email_delete ON public.admin_emails;
CREATE TRIGGER protect_admin_email_delete
BEFORE DELETE ON public.admin_emails
FOR EACH ROW EXECUTE FUNCTION public.protect_admin_email();

INSERT INTO public.admin_emails (email)
VALUES ('altairwebs24@gmail.com')
ON CONFLICT DO NOTHING;