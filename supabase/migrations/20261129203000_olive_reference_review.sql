-- General reviewed references are deliberately separate from farm-specific facts.
create table olivia.olive_reference_reviews (
 id uuid primary key default gen_random_uuid(),
 source_url text not null unique check(length(source_url)<=1000 and source_url ~ '^https://[A-Za-z0-9][A-Za-z0-9.-]+/[^[:space:]]*$'),
 title text not null check(length(btrim(title)) between 3 and 500),
 topic text not null check(topic in ('water','health','cultivation','oil','table','organic','operations')),
 source_date text not null default '' check(length(source_date)<=30),
 status text not null default 'pending' check(status in ('pending','approved','rejected','withdrawn')),
 summary text not null default '' check(length(summary)<=2000),
 relevance text not null default '' check(length(relevance)<=1000),
 limitations text not null default '' check(length(limitations)<=1500),
 review_note text not null default '' check(length(review_note)<=1000),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 reviewed_by uuid,
 reviewed_at timestamptz,
 withdrawn_at timestamptz,
 check(status<>'approved' or (reviewed_by is not null and reviewed_at is not null and length(btrim(summary))>=20 and length(btrim(relevance))>=10 and length(btrim(limitations))>=10))
);
alter table olivia.olive_reference_reviews enable row level security;
revoke all on olivia.olive_reference_reviews from public,anon,authenticated;
grant select on olivia.olive_reference_reviews to authenticated;
grant all on olivia.olive_reference_reviews to service_role;
create policy olive_reference_internal_read on olivia.olive_reference_reviews for select to authenticated using ((select olivia_private.is_internal_user()));
create index olive_reference_review_topic_idx on olivia.olive_reference_reviews(topic,reviewed_at desc) where status='approved';

create function olivia.submit_olive_reference(p_url text,p_title text,p_topic text,p_source_date text)
returns olivia.olive_reference_reviews language plpgsql security definer set search_path='' as $$
declare r olivia.olive_reference_reviews;
begin
 if auth.uid() is null or not olivia_private.is_internal_user() then raise exception 'Internal Olivia access required' using errcode='42501';end if;
 insert into olivia.olive_reference_reviews(source_url,title,topic,source_date,created_by)
 values(btrim(p_url),btrim(p_title),p_topic,btrim(coalesce(p_source_date,'')),auth.uid())
 on conflict(source_url) do nothing returning * into r;
 if not found then select * into r from olivia.olive_reference_reviews where source_url=btrim(p_url);end if;
 return r;
end $$;
create function olivia.review_olive_reference(p_id uuid,p_decision text,p_summary text,p_relevance text,p_limitations text,p_review_note text,p_read_source boolean)
returns olivia.olive_reference_reviews language plpgsql security definer set search_path='' as $$
declare r olivia.olive_reference_reviews;
begin
 if auth.uid() is null or not olivia_private.is_internal_user() then raise exception 'Internal Olivia access required' using errcode='42501';end if;
 select * into r from olivia.olive_reference_reviews where id=p_id for update;
 if not found then raise exception 'Kilden finnes ikke';end if;
 if p_decision='withdrawn' then
   if r.status<>'approved' then raise exception 'Bare godkjente referanser kan trekkes tilbake';end if;
   if length(btrim(coalesce(p_review_note,'')))<5 then raise exception 'Oppgi hvorfor referansen trekkes tilbake';end if;
   update olivia.olive_reference_reviews set status='withdrawn',withdrawn_at=now(),review_note=btrim(p_review_note) where id=p_id returning * into r;
 elsif p_decision='approved' or p_decision='rejected' then
   if r.status<>'pending' then raise exception 'Kilden er allerede vurdert';end if;
   if p_decision='approved' and p_read_source is distinct from true then raise exception 'Bekreft at kilden er lest';end if;
   if p_decision='rejected' and length(btrim(coalesce(p_review_note,'')))<5 then raise exception 'Oppgi avslagsgrunn';end if;
   update olivia.olive_reference_reviews set status=p_decision,summary=btrim(coalesce(p_summary,'')),relevance=btrim(coalesce(p_relevance,'')),limitations=btrim(coalesce(p_limitations,'')),review_note=btrim(coalesce(p_review_note,'')),reviewed_at=now(),reviewed_by=auth.uid() where id=p_id returning * into r;
 else raise exception 'Ugyldig vurdering';
 end if;
 return r;
end $$;
revoke all on function olivia.submit_olive_reference(text,text,text,text) from public,anon,authenticated;
revoke all on function olivia.review_olive_reference(uuid,text,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function olivia.submit_olive_reference(text,text,text,text) to authenticated;
grant execute on function olivia.review_olive_reference(uuid,text,text,text,text,text,boolean) to authenticated;
notify pgrst,'reload schema';
