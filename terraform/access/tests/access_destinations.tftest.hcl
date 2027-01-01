mock_provider "cloudflare" {}

override_resource {
  target = cloudflare_zero_trust_access_application.keep_on
}

override_resource {
  target = cloudflare_zero_trust_access_application.keep_on_public_assets
}

variables {
  account_id = "00000000000000000000000000000000"
}

run "access_destinations_within_limit" {
  command = plan
}
