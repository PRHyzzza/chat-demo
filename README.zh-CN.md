# chat

[English](README.md) | 简体中文

静态聊天示例，支持 DeepSeek、Anthropic Claude、OpenAI、OpenRouter、Ollama 以及任意 OpenAI / Anthropic 兼容服务。无需应用后端，浏览器直接请求配置的 API 服务。

点击 [在线体验](https://deepseek-ai.github.io/chat-demo/) 即可使用，也可以前往 [Releases](https://github.com/deepseek-ai/deepseek-chat-demo/releases) 下载压缩包，解压后双击 `index.html` 在本地使用，无需安装或构建。首次使用时，请在设置中填写 API Key。

## 运行

准备 Node.js 22.12+ 和 pnpm：

```sh
git clone https://github.com/PRHyzzza/chat.git
cd chat
pnpm install
pnpm dev
```

打开 http://localhost:8090 。

生成静态产物：

```sh
pnpm build
```

产物位于 `dist/`，可部署到静态服务器，也可直接打开 `dist/index.html`。直接打开时，浏览器和 API 服务需允许 `file://` 页面的存储与跨域请求。

## 功能

- 多会话、自动标题、重命名与删除；编辑提问、重新生成和切换消息分支。
- 在设置中选择服务商并配置 Base URL、模型与 API Key，每个服务商分别保存连接配置。
- 流式回答、深度思考、智能搜索、链接阅读与来源引用；支持停止和符合条件的继续生成。
- 附件上传、粘贴与拖拽，语音输入和回复朗读；移动端录音时输入框首行显示实时频谱。
- 资料检索、语音、文档解析、服务端标题与链接阅读仅 DeepSeek 支持；其他服务商支持文本与图片对话，浏览器直连需服务商允许跨域。
- Markdown、代码高亮、KaTeX 公式和 Mermaid 图表。
- 简体中文与英文、浅色与深色主题、移动端布局、位置设置、历史导入导出。

## 数据

API Key 和设置保存在浏览器 localStorage，会话及附件原件保存在 IndexedDB，本地数据按浏览器用户配置和站点源（origin）隔离。发送对话、上传附件和使用语音功能时，相应内容会提交给配置的 API 服务。

设置中的历史导入导出使用 ZIP 格式。导入会在确认并校验成功后替换全部本地会话和附件；导出包含会话与本地可用的图片原件，不包含 API Key、设置或非图片附件原件。格式与保留范围见[历史导入导出](src/services/chat/history/README.md)。

设置 → 数据管理 → 删除所有对话，会在确认后清空全部本地会话、附件原件和未发送的草稿，停止正在生成的回复并回到新对话。API Key 和其他设置保留，已上传到 API 服务的文件不受影响。

## 开发

| 命令          | 用途                |
| ------------- | ------------------- |
| `pnpm dev`    | 启动开发服务器      |
| `pnpm build`  | 构建到 `dist/`      |
| `pnpm type`   | TypeScript 类型检查 |
| `pnpm lint`   | oxlint 检查         |
| `pnpm format` | oxfmt 格式化        |

[rspack.config.ts](rspack.config.ts) 默认连接 `https://api.deepseek.com`。`createConfig({ apiOrigin, devServer })` 支持自定义 API 地址和开发服务器代理。

本地服务（如 `http://127.0.0.1:3425`）不返回 CORS / OPTIONS 响应头时，浏览器会拦截直连请求。可在项目根目录新建 `.env`（参考 [.env.example](.env.example)）设置 `PROVIDER_PROXY_TARGET=http://127.0.0.1:3425`，再运行 `pnpm dev`；开发服务器会把 `/local-provider/*` 转发到该地址。随后在设置中把该服务商的 Base URL 填为 `http://127.0.0.1:8090/local-provider/v1` 即可。该代理仅在 `pnpm dev` 下生效，静态构建产物仍需服务端自行允许跨域。

聊天默认使用 `deepseek-flash`。DeepSeek 通过 Anthropic 兼容的 Messages / Files API 通信，请求使用搜索、链接阅读、标题和 `latest_reminder` 等扩展，接入服务需支持相应能力。其他服务商使用标准 Anthropic Messages API 或 OpenAI Chat Completions API；图片以 Base64 内联发送。语音使用 DeepSeek 的 ASR / TTS 接口。附件实际支持的格式以服务端校验为准。

```text
src/
  app/                 应用布局、主题与全局样式
  components/          聊天、设置、Markdown 等界面组件
  i18n/                中英文文案
  services/
    api/               API 请求、SSE 与协议类型
    chat/              会话、消息分支、本地存储与历史导入导出
    markdown/          Markdown 解析、代码高亮与图表
    speech/            录音与朗读
  utils/               通用工具
```

## 许可证

[MIT](LICENSE)。构建会将许可证复制到 `dist/LICENSE`，分发时请一并保留；第三方依赖遵循各自的许可证。
