#!/usr/bin/env bash
set -euo pipefail

PROJECT_REF="zuwgsavelbalmubajpgx"

if ! command -v supabase >/dev/null 2>&1; then
  echo "Supabase CLI not found. Install first: https://supabase.com/docs/guides/cli"
  exit 1
fi

OPENAI_API_KEY="${OPENAI_API_KEY:-}"
if [[ -z "${OPENAI_API_KEY}" ]]; then
  echo "Missing OPENAI_API_KEY env var."
  echo "Run like:"
  echo 'OPENAI_API_KEY="sk-..." bash supabase/setup.sh'
  exit 1
fi

EDGE_TRIGGER_CONFIG_TOKEN="${EDGE_TRIGGER_CONFIG_TOKEN:-}"
if [[ -z "${EDGE_TRIGGER_CONFIG_TOKEN}" ]]; then
  if command -v openssl >/dev/null 2>&1; then
    EDGE_TRIGGER_CONFIG_TOKEN="$(openssl rand -hex 24)"
  else
    EDGE_TRIGGER_CONFIG_TOKEN="change-me-edge-token"
  fi
fi

echo "Linking to Supabase project ${PROJECT_REF}..."
supabase link --project-ref "${PROJECT_REF}"

echo "Applying DB migrations..."
supabase db push

echo "Setting Edge Function secrets..."
supabase secrets set \
  OPENAI_API_KEY="${OPENAI_API_KEY}" \
  EDGE_TRIGGER_CONFIG_TOKEN="${EDGE_TRIGGER_CONFIG_TOKEN}"

echo "Deploying Edge Function auto-trigger-config..."
supabase functions deploy auto-trigger-config

cat <<EOF

Done.

Set these in your app .env.local:
SUPABASE_EDGE_TRIGGER_CONFIG_URL=https://${PROJECT_REF}.functions.supabase.co/auto-trigger-config
SUPABASE_EDGE_TRIGGER_CONFIG_TOKEN=${EDGE_TRIGGER_CONFIG_TOKEN}

Restart your Next.js dev server after updating env vars.
EOF
