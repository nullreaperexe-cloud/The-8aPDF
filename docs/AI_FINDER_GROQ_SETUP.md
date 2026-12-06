# 8aPDF Cloudflare AI setup

Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in Vercel Production and Preview environment variables and redeploy. GitHub Actions repository secrets with the same names are only necessary for workflows using them. Never expose either in client code. The single study companion scans all published catalogue metadata, not the full PDF bytes; uploaded attachments are read separately. Cloudflare limits and Vercel function durations still apply. Verify preview before removing legacy credentials.
