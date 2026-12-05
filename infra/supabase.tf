# Optional Supabase project settings. Schema / RLS / RPCs stay in
# supabase/migrations/ — do not manage SQL through Terraform.
#
# Auth payload is serialised JSON for the management API. Import existing
# settings before enabling so hashed provider secrets are preserved in state.
# Google OAuth client secrets stay in the Supabase dashboard only.

resource "supabase_settings" "auth" {
  count = var.enable_supabase && var.supabase_access_token != "" ? 1 : 0

  project_ref = var.supabase_project_ref

  auth = jsonencode({
    site_url       = var.supabase_site_url
    uri_allow_list = join(",", var.supabase_additional_redirect_urls)
  })

  lifecycle {
    prevent_destroy = true
  }
}
