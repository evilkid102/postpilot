# Operating costs, limitations and roadmap

## Monthly running costs (estimates, verify current vendor pricing)

| Stage                  | Hosting          | Database & storage | AI (optional)              | Total           |
| ---------------------- | ---------------- | ------------------ | -------------------------- | --------------- |
| Launch / demo          | Vercel Hobby: $0 | Supabase Free: $0  | $0 (Demo AI)               | **$0 + domain** |
| First paying customers | Vercel Pro: ~$20 | Supabase Pro: ~$25 | Pay per use, a few dollars | **~$45–60**     |

Main cost drivers: image storage and egress (signed media URLs fetched by clients and webhooks), and
AI generations if Claude is enabled (metered per workspace by plan). Webhook delivery and the queue
cost nothing extra.

## Known limitations

- **No native posting** to Instagram, Facebook, LinkedIn, TikTok or X. Webhook delivery or manual
  "mark as published" only. See `docs/integrations.md`.
- **Images only** (PNG, JPEG, WebP, GIF up to 8 MB). No video yet.
- **One webhook destination per brand.**
- **Analytics are imported** from CSV exports, not pulled from network APIs.
- **Rate limiting is in-memory per server instance.** Fine for one region; use Upstash/Redis for
  strict global limits at scale.
- **Scheduling precision** depends on the cron frequency (5 minutes with the included workflow).
- **Previews are approximations** of each network's layout, not pixel-perfect renders.
- **Single time zone per viewer**: times are shown in the viewer's browser zone; there is no
  per-brand time zone setting yet.
- **No email/Slack notifications** to the team on client decisions (in-app notifications only).

## Roadmap (suggested order)

1. Team notifications by email/Slack when a client approves or requests changes.
2. Per-brand time zone and best-time suggestions.
3. Video uploads (direct-to-storage signed uploads) and carousel ordering.
4. One native adapter, starting with LinkedIn or Meta, once app review is complete.
5. Multiple destinations per brand and per-channel routing.
6. Client portal: approve all, due-date reminders, comment threads with replies.
7. Analytics API pulls where available; monthly client report PDF.
