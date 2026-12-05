/**
 * 模型服务商与接口协议。
 *
 * - deepseek：DeepSeek 的 Anthropic 兼容接口，额外支持资料检索、语音、文档解析与标题生成；
 * - anthropic：标准 Anthropic Messages API（官方 Claude 或兼容实现）；
 * - openai：OpenAI Chat Completions 兼容接口（OpenAI、OpenRouter、Ollama、LM Studio 等）。
 *
 * 浏览器直连需要服务商允许跨域；官方 OpenAI 接口通常不允许，需改用支持 CORS 的代理。
 */
export type ApiProtocol = 'deepseek' | 'anthropic' | 'openai'

export type ProviderPreset = {
  id: string
  /** 内置服务商给双语名称 */
  name: { zh: string; en: string }
  protocol: ApiProtocol
  /** DeepSeek 的地址由构建期 API 地址决定，此处为空 */
  baseUrl: string
  model: string
  /** 常用模型，仅作输入提示 */
  models: string[]
}

/** 本地保存的连接配置；未写过的字段使用内置默认值 */
export type ProviderConfig = {
  baseUrl?: string
  model?: string
  apiKey?: string | null
}

export type ProviderConnection = ProviderPreset & {
  apiKey: string | null
}

export const DEFAULT_PROVIDER_ID = 'deepseek'

export const PROVIDER_PRESETS: readonly ProviderPreset[] = [
  {
    id: DEFAULT_PROVIDER_ID,
    name: { zh: 'DeepSeek', en: 'DeepSeek' },
    protocol: 'deepseek',
    baseUrl: '',
    model: 'deepseek-flash',
    models: ['deepseek-flash', 'deepseek-v4-pro'],
  },
  {
    id: 'anthropic',
    name: { zh: 'Anthropic Claude', en: 'Anthropic Claude' },
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-sonnet-5-5',
    models: ['claude-fable-5-2', 'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
  },
  {
    id: 'openai',
    name: { zh: 'OpenAI', en: 'OpenAI' },
    protocol: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4.1-mini',
    models: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o-mini', 'gpt-4o'],
  },
  {
    id: 'openrouter',
    name: { zh: 'OpenRouter', en: 'OpenRouter' },
    protocol: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    models: [],
  },
  {
    id: 'ollama',
    name: { zh: 'Ollama（本地）', en: 'Ollama (local)' },
    protocol: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    model: '',
    models: [],
  },
  {
    id: 'custom-openai',
    name: { zh: '自定义（OpenAI 兼容）', en: 'Custom (OpenAI-compatible)' },
    protocol: 'openai',
    baseUrl: '',
    model: '',
    models: [],
  },
  {
    id: 'custom-anthropic',
    name: { zh: '自定义（Anthropic 兼容）', en: 'Custom (Anthropic-compatible)' },
    protocol: 'anthropic',
    baseUrl: '',
    model: '',
    models: [],
  },
]

export const findProviderPreset = (id: string | null | undefined): ProviderPreset | undefined =>
  id ? PROVIDER_PRESETS.find((provider) => provider.id === id) : undefined

/** DeepSeek 预设恒定存在，作为未知 ID 的兜底 */
const DEFAULT_PRESET: ProviderPreset = PROVIDER_PRESETS[0]

/** 合并内置默认值与本地保存的配置；未知 ID 退回 DeepSeek */
export const resolveProvider = (
  id: string,
  configs: Readonly<Record<string, ProviderConfig | undefined>>
): ProviderConnection => {
  const preset = findProviderPreset(id) ?? DEFAULT_PRESET
  const config = configs[preset.id]
  return {
    ...preset,
    baseUrl: config?.baseUrl ?? preset.baseUrl,
    model: config?.model ?? preset.model,
    apiKey: config?.apiKey ?? null,
  }
}

export const providerLabel = (provider: ProviderPreset, locale: 'zh-CN' | 'en-US'): string =>
  locale === 'zh-CN' ? provider.name.zh : provider.name.en

/** DeepSeek 专属能力（资料检索、语音、文档解析、服务端标题、latest_reminder） */
export const hasDeepseekFeatures = (protocol: ApiProtocol): boolean => protocol === 'deepseek'

/** 去掉末尾斜杠，避免拼出 `//messages` */
export const normalizeBaseUrl = (url: string): string => url.trim().replace(/\/+$/, '')

/** 单次请求的输出上限：Anthropic 要求必填；OpenAI 兼容接口交给服务端默认值 */
export const providerMaxOutputTokens = (protocol: ApiProtocol): number | undefined => {
  if (protocol === 'deepseek') {
    return 393216
  }
  if (protocol === 'anthropic') {
    return 8192
  }
  return undefined
}
