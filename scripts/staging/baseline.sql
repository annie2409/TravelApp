-- Compare the catalog affected by the four historical WanderSync migrations.
-- Callers set search_path=pg_catalog so deparsed expressions and signatures are portable.
WITH app_tables AS (
  SELECT c.* FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p','v','m','f','S')
    AND c.relname <> '_prisma_migrations'
    AND NOT EXISTS (SELECT FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e')
), app_functions AS (
  SELECT p.* FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
    AND NOT EXISTS (SELECT FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
), app_types AS (
  SELECT t.* FROM pg_type t WHERE t.typnamespace = 'public'::regnamespace AND t.typtype = 'e'
), acl(kind, identity, acl) AS (
  SELECT 'relation', c.relname::text, COALESCE(c.relacl, acldefault(CASE WHEN c.relkind='S' THEN 's' ELSE 'r' END::"char", c.relowner)) FROM app_tables c
  UNION ALL SELECT 'column', format('%I.%I', c.relname,a.attname), a.attacl FROM pg_attribute a JOIN app_tables c ON c.oid=a.attrelid WHERE a.attnum>0 AND NOT a.attisdropped
  UNION ALL SELECT 'function', p.oid::regprocedure::text, COALESCE(p.proacl, acldefault('f',p.proowner)) FROM app_functions p
  UNION ALL SELECT 'enum', t.typname, COALESCE(t.typacl, acldefault('T',t.typowner)) FROM app_types t
), catalog(category, key, definition) AS (
  SELECT 'relations', c.relname::text, jsonb_build_array(c.relkind,c.relrowsecurity,c.relforcerowsecurity,
    c.relpersistence,c.relreplident,pg_get_userbyid(c.relowner),c.reloptions,c.relispartition,
    CASE WHEN c.relkind IN ('v','m') THEN pg_get_viewdef(c.oid) END)
    FROM app_tables c
  UNION ALL SELECT 'columns', format('%I.%I',c.relname,a.attname),
    jsonb_build_array(a.attnum,format_type(a.atttypid,a.atttypmod),a.attnotnull,a.attidentity,a.attgenerated,
      a.attcollation::regcollation::text,pg_get_expr(d.adbin,d.adrelid))
    FROM app_tables c JOIN pg_attribute a ON a.attrelid=c.oid
    LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum WHERE a.attnum>0 AND NOT a.attisdropped
  UNION ALL SELECT 'constraints', format('%I.%I',c.relname,k.conname), jsonb_build_array(pg_get_constraintdef(k.oid),k.convalidated)
    FROM app_tables c JOIN pg_constraint k ON k.conrelid=c.oid
  UNION ALL SELECT 'indexes', i.indexrelid::regclass::text, jsonb_build_array(pg_get_indexdef(i.indexrelid),i.indisvalid,i.indisready,i.indisreplident)
    FROM app_tables c JOIN pg_index i ON i.indrelid=c.oid
  UNION ALL SELECT 'functions', p.oid::regprocedure::text, jsonb_build_array(pg_get_functiondef(p.oid),pg_get_userbyid(p.proowner))
    FROM app_functions p
  UNION ALL SELECT 'triggers', format('%I.%I',c.relname,t.tgname), jsonb_build_array(pg_get_triggerdef(t.oid),t.tgenabled)
    FROM app_tables c JOIN pg_trigger t ON t.tgrelid=c.oid WHERE NOT t.tgisinternal
  UNION ALL SELECT 'foreign key triggers', jsonb_build_array(k.conrelid::regclass::text,k.conname,
      t.tgrelid::regclass::text,t.tgfoid::regprocedure::text,t.tgtype)::text,to_jsonb(t.tgenabled)
    FROM pg_trigger t JOIN pg_constraint k ON k.oid=t.tgconstraint
    WHERE t.tgisinternal AND k.conrelid IN (SELECT oid FROM app_tables)
  UNION ALL SELECT 'schema access', format('%I.%I',s.nspname,r.rolname),
    jsonb_build_array(has_schema_privilege(r.oid,s.oid,'USAGE'),has_schema_privilege(r.oid,s.oid,'CREATE'))
    FROM pg_namespace s CROSS JOIN pg_roles r WHERE s.nspname IN ('public','realtime') AND r.rolname IN ('anon','authenticated')
  UNION ALL SELECT 'realtime access', r.rolname, jsonb_build_array(
      has_table_privilege(r.oid,c.oid,'SELECT'),has_table_privilege(r.oid,c.oid,'INSERT'))
    FROM pg_class c CROSS JOIN pg_roles r
    WHERE c.oid=to_regclass('realtime.messages') AND r.rolname IN ('anon','authenticated')
  UNION ALL SELECT 'enums', t.typname, jsonb_build_array(pg_get_userbyid(t.typowner),jsonb_agg(e.enumlabel ORDER BY e.enumsortorder))
    FROM app_types t JOIN pg_enum e ON e.enumtypid=t.oid GROUP BY t.typname,t.typowner
  UNION ALL SELECT 'policies', format('%s.%I',p.polrelid::regclass,p.polname),
    jsonb_build_array(p.polcmd,p.polpermissive,
      ARRAY(SELECT CASE WHEN role=0 THEN 'PUBLIC' ELSE pg_get_userbyid(role) END FROM unnest(p.polroles) role ORDER BY 1),
      pg_get_expr(p.polqual,p.polrelid),pg_get_expr(p.polwithcheck,p.polrelid))
    FROM pg_policy p WHERE p.polrelid IN (SELECT oid FROM app_tables) OR p.polrelid=to_regclass('realtime.messages')
  UNION ALL SELECT 'realtime', 'messages', jsonb_build_array(c.relrowsecurity,c.relforcerowsecurity)
    FROM pg_class c WHERE c.oid=to_regclass('realtime.messages')
  UNION ALL SELECT 'grants', jsonb_build_array(kind,identity,pg_get_userbyid(x.grantor),
      CASE WHEN x.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee) END,x.privilege_type)::text,
      to_jsonb(x.is_grantable) FROM acl CROSS JOIN LATERAL aclexplode(acl.acl) x
), grouped AS (
  SELECT category,jsonb_object_agg(key,definition) AS entries FROM catalog GROUP BY category
)
SELECT jsonb_object_agg(category,encode(sha256(convert_to(entries::text,'UTF8')),'hex'))::text FROM grouped
