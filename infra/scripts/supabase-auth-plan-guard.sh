#!/usr/bin/env bash
# Reads `terraform show -json <planfile>` on stdin and reports what the plan
# does to the live Supabase Auth settings Terraform manages.
#
# Exits 1 when the plan would remove a live redirect URL, change any other
# managed key (site_url today), or write auth settings without having read the
# live values first. SUPABASE_AUTH_ALLOW_DESTRUCTIVE=true turns removals and
# changes into a warning for an intended edit.
#
# On the first plan after import the Terraform diff lists every unmanaged auth
# key as removed. Those keys only leave Terraform state; the API call sends the
# managed keys alone. This report covers what reaches the live project.
set -euo pipefail

ADDRESS='supabase_settings.auth[0]'

report="$(jq -r --arg address "$ADDRESS" '
  def urls: (. // "") | split(",") | map(gsub("^\\s+|\\s+$"; "")) | map(select(. != ""));
  def bullets: if length == 0 then "  (none)" else map("  - " + .) | join("\n") end;

  ([.resource_changes[]? | select(.address == $address)] | first) as $rc
  | if $rc == null then
      "STATUS=skip\nSupabase auth settings are not part of this plan (enable_supabase=false)."
    elif ($rc.change.after == null) then
      "STATUS=skip\nSupabase auth settings leave Terraform state in this plan. The live project is not modified."
    elif ($rc.change.before == null or $rc.change.before.auth == null) then
      "STATUS=unread\nThe plan would write Supabase auth settings without reading the live values first.\nImport the settings (see the import block in infra/supabase.tf) so the plan can compare."
    else
      ($rc.change.before.auth | fromjson) as $live
      | ($rc.change.after.auth | fromjson) as $code
      | ($live.uri_allow_list | urls) as $live_urls
      | ($code.uri_allow_list | urls) as $code_urls
      | ($live_urls - $code_urls) as $removed
      | ($code_urls - $live_urls) as $added
      | ($live_urls != $code_urls and ($removed + $added | length) == 0) as $reordered
      | [ $code | keys[] | select(. != "uri_allow_list") | select($live[.] != $code[.]) ] as $changed
      | (if ($removed | length) > 0 or ($changed | length) > 0 then "destructive"
         elif ($added | length) > 0 or $reordered then "additive"
         else "unchanged" end) as $status
      | "STATUS=\($status)",
        "Supabase auth settings managed by Terraform (\($rc.change.actions | join(", "))\(if $rc.change.importing then ", import" else "" end)):",
        ( $code | keys[] | select(. != "uri_allow_list")
          | if $live[.] == $code[.] then "\(.): unchanged (\($code[.] | tojson))"
            else "\(.): CHANGES \($live[.] | tojson) -> \($code[.] | tojson)" end ),
        "uri_allow_list: \($live_urls | length) live, \($code_urls | length) in code\(if $reordered then " (same URLs, order differs)" else "" end)",
        "Redirect URLs removed from the live project:", ($removed | bullets),
        "Redirect URLs added to the live project:", ($added | bullets)
    end
' )"

status="$(sed -n '1s/^STATUS=//p' <<<"$report")"
body="$(sed '1d' <<<"$report")"

echo "$body"
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  {
    echo '### Supabase auth plan'
    echo
    echo '```text'
    echo "$body"
    echo '```'
  } >>"$GITHUB_STEP_SUMMARY"
fi

case "$status" in
  skip | unchanged | additive)
    exit 0
    ;;
  destructive)
    if [ "${SUPABASE_AUTH_ALLOW_DESTRUCTIVE:-}" = "true" ]; then
      echo "::warning title=Supabase auth::Removal or change of live auth settings allowed by SUPABASE_AUTH_ALLOW_DESTRUCTIVE."
      exit 0
    fi
    echo "::error title=Supabase auth::This plan removes a live redirect URL or changes a managed auth setting. Mirror the live values in infra/variables.tf, or set the Actions variable SUPABASE_AUTH_ALLOW_DESTRUCTIVE=true for an intended change."
    exit 1
    ;;
  *)
    echo "::error title=Supabase auth::The live auth settings could not be compared with the plan."
    exit 1
    ;;
esac
