import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const baseline = fs.readFileSync('supabase/schema/production-baseline.sql', 'utf8');
const hardening = fs.readFileSync(
  'supabase/migrations/20261111081909_harden_software_publication_and_rls_access.sql',
  'utf8',
);

test('admin membership remains protected by RLS default-deny', () => {
  assert.ok(baseline.includes('ALTER TABLE public.admin_members ENABLE ROW LEVEL SECURITY;'));
  const adminMemberPolicies = baseline.split('\n').filter(line =>
    line.includes('CREATE POLICY') && line.includes('ON public.admin_members'),
  );
  assert.equal(adminMemberPolicies.length, 0);
});

test('anonymous article reads are limited to published content', () => {
  assert.ok(baseline.includes("CREATE POLICY \"Public can read published articles\" ON public.articles AS PERMISSIVE FOR SELECT TO public USING (((status = 'published'::text) AND (published_at <= now())));"));
});

test('article management policies require authenticated admin or editor claims', () => {
  assert.ok(baseline.includes("CREATE POLICY \"Admins manage articles\" ON public.articles AS PERMISSIVE FOR ALL TO authenticated USING (is_owenfx_admin()) WITH CHECK (is_owenfx_admin());"));
  assert.ok(baseline.includes("CREATE POLICY \"Editors manage articles\" ON public.articles AS PERMISSIVE FOR ALL TO authenticated USING (is_owenfx_content_editor()) WITH CHECK (is_owenfx_content_editor());"));
});

test('profile writes are scoped to the authenticated user identity', () => {
  assert.ok(baseline.includes("CREATE POLICY \"Users update own profile\" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((id = auth.uid())) WITH CHECK ((id = auth.uid()));"));
});

test('admin-only download-link and support-setting policies target authenticated users', () => {
  assert.match(
    hardening,
    /ALTER POLICY "Admins manage software download links"\s+ON public\.software_download_links\s+TO authenticated;/i,
  );
  assert.match(
    hardening,
    /ALTER POLICY "Admins manage support settings"\s+ON public\.support_settings\s+TO authenticated;/i,
  );
});
