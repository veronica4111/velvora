-- STEP 2: point products at the uploaded files.
-- Run ONLY after (a) the new JavaScript is in place and (b) the images are uploaded.
-- First replace YOUR-PROJECT-REF below (copy it from your Supabase Project URL).
-- A value changes only if a file with the same name exists in the bucket. Safe to re-run.
begin;

create function pg_temp.to_url(v text) returns text language sql as $$
  select coalesce(
    (select 'https://zhgwyyrguslrxqkftazm.supabase.co/storage/v1/object/public/product-images/' || o.name
       from storage.objects o
      where o.bucket_id = 'product-images'
        and v !~* '^https?://'
        and o.name = regexp_replace(v, '^.*/', '')),
    v);
$$;

do $$
begin
  if position('YOUR-' || 'PROJECT-REF' in pg_get_functiondef('pg_temp.to_url(text)'::regprocedure))
     = 0 then return; end if;
  raise exception 'Replace YOUR-PROJECT-REF with your project reference first.';
end $$;

update public.products
   set image   = pg_temp.to_url(image),
       gallery = array(select pg_temp.to_url(g.v)
                         from unnest(gallery) with ordinality as g(v, n) order by g.n);

commit;

-- Check the result: any value without https has no uploaded file yet
select id, image, gallery from public.products order by id;