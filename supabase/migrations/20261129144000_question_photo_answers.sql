-- Attach real private storage objects to an open question without turning a photo into verified agronomic knowledge.
create function olivia.answer_farm_question_with_photos(p_question_id text,p_note text,p_files jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q olivia.farm_questions%rowtype; actor text:=auth.uid()::text; f jsonb; path text; object_id uuid; object_meta jsonb; mime text; sz bigint; doc_id text; ids jsonb:='[]'::jsonb; paths jsonb:='[]'::jsonb; note text:=left(trim(coalesce(p_note,'')),4000);
begin
 if actor is null or not olivia_private.is_internal_user() then raise exception 'Internal Olivia access required' using errcode='42501'; end if;
 if jsonb_typeof(p_files) is distinct from 'array' then raise exception 'Velg 1–5 bilder'; end if;
 if jsonb_array_length(p_files) not between 1 and 5 then raise exception 'Velg 1–5 bilder'; end if;
 select * into q from olivia.farm_questions where id=p_question_id for update;
 if not found then raise exception 'Spørsmålet finnes ikke'; end if;
 select jsonb_agg(x->>'path' order by x->>'path') into paths from jsonb_array_elements(p_files) x;
 if q.status='answered' and q.answer_json->>'kind'='photo_evidence' and q.answer_json->'paths'=paths then return q.answer_json; end if;
 if q.status<>'open' then raise exception 'Spørsmålet er ikke lenger åpent'; end if;
 if (select count(distinct x->>'path') from jsonb_array_elements(p_files) x)<>jsonb_array_length(p_files) then raise exception 'Bildevedlegg må være unike'; end if;
 for f in select value from jsonb_array_elements(p_files) loop
   path:=f->>'path';
   if path is null or path !~ ('^'||actor||'/question-answers/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|heic|heif)$') then raise exception 'Ugyldig bildeplassering'; end if;
   select o.id,o.metadata into object_id,object_meta from storage.objects o where o.bucket_id='olivia-farm-documents' and o.name=path and (o.owner_id=actor or o.owner::text=actor) and o.archived_at is null and not coalesce(o.is_delete_marker,false);
   if not found then raise exception 'Bildevedlegget er ikke bekreftet lastet opp'; end if;
   mime:=object_meta->>'mimetype';
   if mime is null or mime not in ('image/jpeg','image/png','image/webp','image/heic','image/heif') then raise exception 'Ugyldig bildeformat'; end if;
   if coalesce(object_meta->>'size','') !~ '^[0-9]{1,10}$' then raise exception 'Ukjent bildestørrelse'; end if;
   sz:=(object_meta->>'size')::bigint;
   if sz<1 or sz>20971520 then raise exception 'Bildet må være mellom 1 byte og 20 MB'; end if;
   doc_id:='question-photo-'||object_id::text;
   insert into olivia.farm_documents(id,title,document_kind,evidence_status,source_name,parcel_id,storage_bucket,storage_path,original_filename,mime_type,file_size_bytes,extracted_summary,review_status,notes,created_by)
   values(doc_id,'Bildesvar: '||left(q.question,180),'photo','unknown','Olivia spørsmål',q.parcel_id,'olivia-farm-documents',path,left(coalesce(f->>'filename','Bilde'),240),mime,sz,'Bilde levert som svar. Innhold og opptaksdato er ikke verifisert.','needs_review','Spørsmål: '||q.id||case when note<>'' then E'\nKommentar: '||note else '' end,actor);
   ids:=ids||jsonb_build_array(doc_id);
 end loop;
 update olivia.farm_questions set status='answered',answer='Bilder mottatt ('||jsonb_array_length(ids)||'). Avventer faglig vurdering.'||case when note<>'' then E'\nKommentar: '||note else '' end,
 answer_json=jsonb_build_object('kind','photo_evidence','document_ids',ids,'paths',paths,'review_status','needs_review','note',note),
 answered_by=actor,answered_at=now(),updated_at=now() where id=q.id returning answer_json into q.answer_json;
 return q.answer_json;
end $$;
revoke all on function olivia.answer_farm_question_with_photos(text,text,jsonb) from public,anon;
grant execute on function olivia.answer_farm_question_with_photos(text,text,jsonb) to authenticated;
notify pgrst,'reload schema';
