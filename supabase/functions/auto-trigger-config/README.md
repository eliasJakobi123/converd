## auto-trigger-config

Generates AI-based trigger rules from scraped site knowledge.

### Required secrets

Set these in Supabase project secrets (do not hardcode in source):

- `OPENAI_API_KEY`
- `EDGE_TRIGGER_CONFIG_TOKEN`

### Deploy

```bash
supabase functions deploy auto-trigger-config
```

### Invoke URL

Use the deployed function URL as:

- `SUPABASE_EDGE_TRIGGER_CONFIG_URL`
- `SUPABASE_EDGE_TRIGGER_CONFIG_TOKEN`

in your app server environment.
