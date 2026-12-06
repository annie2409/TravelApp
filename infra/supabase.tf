# Supabase Auth URL configuration (Site URL + Redirect URLs) for the hosted
# project. Schema / RLS / RPCs stay in supabase/migrations/ — do not manage SQL
# through Terraform.
#
# Only the keys listed in `auth` below are sent to the Management API (PATCH),
# so providers, SMTP, rate limits and every other auth setting stay as they are
# in the dashboard. `uri_allow_list` is replaced as a whole: a URL that is live
# but missing from var.supabase_additional_redirect_urls is deleted on apply.
# scripts/supabase-auth-plan-guard.sh blocks that in CI.

# Adopt the live settings instead of creating them, so the first plan reads the
# live values and shows any difference. The import reads every settings group
# once; the first apply then narrows state to the managed keys. A no-op once
# the resource is in state.
import {
  for_each = var.enable_supabase ? toset([var.supabase_project_ref]) : toset([])

  to = supabase_settings.auth[0]
  id = each.value
}

resource "supabase_settings" "auth" {
  count = var.enable_supabase ? 1 : 0

  project_ref = var.supabase_project_ref

  auth = jsonencode({
    site_url       = var.supabase_site_url
    uri_allow_list = join(",", var.supabase_additional_redirect_urls)
  })

  lifecycle {
    prevent_destroy = true
  }
}
