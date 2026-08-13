# Apply device push tokens (manual)

Migration: `20260804120000_device_push_tokens.sql`

## Steps

1. Supabase → SQL → New query
2. Paste full migration contents
3. Run once
4. Verify:

```sql
select tablename from pg_tables
where schemaname = 'public'
  and tablename in ('device_push_tokens', 'push_delivery_logs');
```

Admin dashboard reads these tables with the service role only.
Do not expose service role keys to the browser.
