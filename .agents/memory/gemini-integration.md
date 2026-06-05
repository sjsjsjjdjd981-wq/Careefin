---
name: careefin Gemini integration
description: How Gemini is wired in the career-platform Next.js app — endpoint, key, model, and service location.
---

# Gemini Integration in career-platform

## Rule
Gemini is accessed through **aicredits.in**, an OpenAI-compatible gateway — NOT the Google `@google/genai` SDK and NOT the native `generativelanguage.googleapis.com` endpoint.

**Why:** The user's key comes from aicredits.in (they top it up with funds there). That key is rejected by Google's native API ("API key not valid", 400 INVALID_ARGUMENT) because it only works against aicredits.in's own endpoint. aicredits.in speaks the OpenAI chat-completions protocol.

## How to apply
- Service file: `artifacts/career-platform/lib/gemini.ts`
- No SDK — plain `fetch` to `${BASE_URL}/chat/completions` with `Authorization: Bearer ${GEMINI_API_KEY}`.
- `BASE_URL = "https://api.aicredits.in/v1"`, `MODEL = "google/gemini-2.5-flash"` (note the `google/` prefix — required by the gateway).
- Request body is OpenAI shape: `{ model, messages: [{role:"user", content}], max_tokens, response_format?: {type:"json_object"} }`.
- Response parsed as `data.choices[0].message.content`.
- All calls are server-side only (Next.js API routes), wrapped with retry + `QuotaExceededError` on HTTP 429.
- `@google/genai` is still in package.json but no longer imported — safe to remove if cleaning up.
- "OpenAI-compatible" only refers to the request/response *format*; the model is still Gemini. Don't let this confuse the user.
