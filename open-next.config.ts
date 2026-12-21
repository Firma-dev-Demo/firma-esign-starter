// OpenNext adapter config for Cloudflare Workers (Part 7).
// This app renders every page per request, so it needs no incremental cache (no R2 bucket).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
