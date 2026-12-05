# Cinematic AI Studio

An incremental, local-first foundation for a cinematic video production workspace. The current build prioritizes an editable Scene IR project, an actual server-side text-generation path, encrypted local provider credentials, and explicit capability boundaries over pretending that a video render or research job occurred.

## Run locally

- Node.js 20 or newer
- `npm install`
- Copy `.env.example` to `.env` and set `API_MASTER_KEY` to a private random secret of at least 32 characters before saving API keys
- `npm run dev`
- Open the Vite URL (normally `http://localhost:5173`)
- `npm test` and `npm run build`

The API listens on port `8787`. Set `GEMINI_API_KEY`, `OPENAI_API_KEY`, or `GLM_API_KEY` on the server to use environment-managed credentials instead. Provider keys entered in Settings are AES-256-GCM encrypted in `data/provider-credentials.enc`; the master key is never returned to the browser. Keep `.env`, `data/`, and backups private. Rotate credentials if the encryption key is lost; encrypted credentials cannot be recovered without it.

Ollama is supported only when the backend can reach the Ollama service. For local self-hosting, configure `OLLAMA_BASE_URL` and `OLLAMA_MODEL`. A hosted backend cannot reach a user's computer through `localhost`; no browser bridge is included.

## Current capabilities and boundaries

- The Antikythera starting project is an editable storyboard/demo art-direction board, not sourced archival footage or a rendered film. Its historical copy is illustrative and needs research verification.
- Scene fields, camera direction, format, duration, and a four-track timing view update the actual project and autosave to this browser. Downloading exports project JSON, not MP4.
- “Generate production plan” makes a real server-side Gemini request when configured. It validates structured output before replacing the project. Internal credits are a small server-local ledger and are distinct from provider billing. This is a single-user development setup, not an authenticated or multi-tenant quota service.
- OpenAI and GLM credentials have independent adapters and connection tests. The initial workflow currently routes plan generation through Gemini; a provider/model router is not yet implemented.
- HyperFrames, Remotion, Firebase, user authentication, external source research, asset licensing, audio/TTS, background render workers, FFmpeg exports, QC, roles, and multi-user credit reservations are not implemented in this initial foundation. The UI does not report those operations as successful.
- Do not expose this unauthenticated development API to the public internet. Production use requires authenticated user/project authorization, HTTPS, origin policy, rate limiting, robust secret lifecycle, durable transactional storage, isolated render workers, and security review. The development API's key-entry route is intended for a trusted local machine only.

## Project shape

- `src/`: React/TypeScript editor, project schema, local project persistence.
- `server/`: Express API, independent provider calls, encrypted local credentials, local internal-credit ledger, validated production-plan parsing.
- `tests/`: structured plan validation tests.

## Provider defaults

Model IDs are configurable with `GEMINI_MODEL`, `OPENAI_MODEL`, and `GLM_MODEL`; defaults are starting values and must be confirmed against the provider account/API availability. GLM's API base is configurable with `GLM_BASE_URL`. Set provider timeout via `PROVIDER_TIMEOUT_MS`.
