# chat

English | [简体中文](README.zh-CN.md)

A static chat demo that works with DeepSeek, Anthropic Claude, OpenAI, OpenRouter, Ollama, and any OpenAI- or Anthropic-compatible service. No application backend is required: the browser connects directly to the configured API service.

You can [try the app online](https://deepseek-ai.github.io/chat-demo/) or download the archive from [Releases](https://github.com/deepseek-ai/deepseek-chat-demo/releases), extract it, and double-click `index.html` to use it locally without installation or a build. Enter your API key in Settings before your first chat.

## Getting started

Install Node.js 22.12+ and pnpm, then run:

```sh
git clone https://github.com/PRHyzzza/chat.git
cd chat
pnpm install
pnpm dev
```

Open http://localhost:8090.

To build the static site:

```sh
pnpm build
```

The output is written to `dist/`. Deploy it to a static web server or open `dist/index.html` directly. Opening the file directly requires browser support for storage on `file://` pages and an API service that permits their cross-origin requests.

## Features

- Multiple conversations with automatic titles, renaming, and deletion; edit prompts, regenerate replies, and switch between message branches.
- Choose a provider in Settings and configure its Base URL, model, and API key; each provider keeps its own connection settings.
- Streaming replies, deep thinking, smart search, link reading, and source citations; stop generation or continue eligible replies.
- Upload, paste, or drag and drop attachments; use voice input and read replies aloud. A live audio spectrum appears in the first row of the input area while recording on mobile.
- Lookup, voice, document parsing, server-generated titles, and link reading are DeepSeek-only. Other providers support text and image chat; browsers must be allowed by the provider's CORS policy.
- Markdown, syntax highlighting, KaTeX math, and Mermaid diagrams.
- Simplified Chinese and English, light and dark themes, mobile layouts, location settings, and chat history import and export.

## Data and storage

Your API key and settings are stored in the browser's localStorage. Conversations and original attachments are stored in IndexedDB. Local data is isolated by browser profile and site origin. Sending messages, uploading attachments, and using speech features sends the relevant content to the configured API service.

History import and export in Settings use ZIP archives. After confirmation and successful validation, importing replaces all local conversations and attachments. Exports include conversations and locally available original images, but exclude API keys, settings, and original non-image attachments. See the [history import/export documentation (Chinese)](src/services/chat/history/README.md) for the archive format and preservation details.

Settings → Data → Delete all chats clears all local conversations, original attachments, and unsent drafts after confirmation. It stops ongoing replies and returns to a new chat. Your API key and settings are preserved; files already uploaded to the API service are not deleted.

## Development

| Command       | Description                  |
| ------------- | ---------------------------- |
| `pnpm dev`    | Start the development server |
| `pnpm build`  | Build into `dist/`           |
| `pnpm type`   | Run TypeScript type checks   |
| `pnpm lint`   | Lint with oxlint             |
| `pnpm format` | Format with oxfmt            |

[rspack.config.ts](rspack.config.ts) uses `https://api.deepseek.com` by default. Use `createConfig({ apiOrigin, devServer })` to customize the API origin and development server proxy.

If a local service (e.g. `http://127.0.0.1:3425`) does not send CORS / OPTIONS headers, the browser blocks direct requests. Create a `.env` file (see [.env.example](.env.example)) with `PROVIDER_PROXY_TARGET=http://127.0.0.1:3425` before running `pnpm dev`; the dev server proxies `/local-provider/*` to that target. Then set the provider Base URL to `http://127.0.0.1:8090/local-provider/v1`. This proxy only works with `pnpm dev`; a static build still requires the service itself to allow CORS.

Chat uses `deepseek-flash` by default. DeepSeek requests go through Anthropic-compatible Messages / Files APIs and include extensions for search, link reading, titles, and `latest_reminder`, so the configured service must support them. Other providers use the standard Anthropic Messages API or OpenAI Chat Completions API. Speech features use DeepSeek ASR / TTS endpoints. Supported attachment formats are determined by server-side validation; non-DeepSeek providers receive images inline as Base64.

```text
src/
  app/                 Application layout, themes, and global styles
  components/          Chat, settings, Markdown, and other UI components
  i18n/                English and Chinese translations
  services/
    api/               API requests, SSE, and protocol types
    chat/              Conversations, message branches, storage, and history import/export
    markdown/          Markdown parsing, syntax highlighting, and diagrams
    speech/            Audio recording and read-aloud playback
  utils/               Shared utilities
```

## License

[MIT](LICENSE). The build copies the license to `dist/LICENSE`; include it when distributing the app. Third-party dependencies are subject to their own licenses.
