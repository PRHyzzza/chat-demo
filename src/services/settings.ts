import { useMemo } from 'react'
import { create } from 'zustand'
import type { TtsVoice } from './api/speech.js'
import {
  DEFAULT_PROVIDER_ID,
  findProviderPreset,
  resolveProvider,
  type ProviderConfig,
  type ProviderConnection,
} from './api/providers.js'
import { normalizeLocation, type UserLocation } from './location.js'
import { DEFAULT_PRESET_ID, findPreset } from './presets.js'

export type Locale = 'zh-CN' | 'en-US'

/** 主题偏好；默认跟随系统 */
export type ThemePreference = 'light' | 'dark' | 'system'

/**
 * 本机设置，存 localStorage：当前服务商及各服务商的连接配置、语言、主题、位置、
 * 朗读音色、AI 预设、深度思考与智能搜索开关、侧边栏收起状态。
 * apiKey 是当前服务商的 Key，切换服务商时同步。
 */
type Settings = {
  apiKey: string | null
  providerId: string
  providers: Record<string, ProviderConfig>
  locale: Locale
  themePreference: ThemePreference
  location: UserLocation | null
  ttsVoice: TtsVoice
  presetId: string
  thinking: boolean
  search: boolean
  siderCollapsed: boolean
}

const KEYS = {
  apiKey: 'chat-demo:api-key',
  providerId: 'chat-demo:provider',
  providers: 'chat-demo:providers',
  locale: 'chat-demo:locale',
  location: 'chat-demo:location',
  themePreference: 'chat-demo:theme-preference',
  ttsVoice: 'chat-demo:tts-voice',
  presetId: 'chat-demo:preset',
  thinking: 'chat-demo:thinking',
  search: 'chat-demo:search',
  siderCollapsed: 'chat-demo:sider-collapsed',
} as const

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key: string, value: string | null) => {
  try {
    if (value === null) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, value)
    }
  } catch {
    // 存储不可用时只在内存中生效
  }
}

/** 位置选择模式跟随浏览器语言，与应用内选择的界面语言无关。 */
export const isChineseBrowser = (): boolean =>
  (typeof navigator === 'undefined' ? 'zh' : navigator.language).toLowerCase().startsWith('zh')

const initialLocale = (): Locale => {
  const saved = read(KEYS.locale)
  if (saved === 'zh-CN' || saved === 'en-US') {
    return saved
  }
  return isChineseBrowser() ? 'zh-CN' : 'en-US'
}

const initialLocation = (): UserLocation | null => {
  try {
    const location = normalizeLocation(JSON.parse(read(KEYS.location) ?? 'null'))
    if (!location) {
      return null
    }
    return isChineseBrowser()
      ? location.region === 'CN' && location.province
        ? location
        : null
      : { region: location.region }
  } catch {
    return null
  }
}

/** 未保存过时跟随系统 */
const initialThemePreference = (): ThemePreference => {
  const saved = read(KEYS.themePreference)
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

/** 未保存过时使用服务端默认音色 stella（海星） */
const initialTtsVoice = (): TtsVoice => (read(KEYS.ttsVoice) === 'tide' ? 'tide' : 'stella')

/** 保存的预设可能已被删除，退回内置默认预设 */
const initialPresetId = (): string => {
  const saved = read(KEYS.presetId)
  return findPreset(saved) ? (saved as string) : DEFAULT_PRESET_ID
}

const isProviderConfig = (value: unknown): value is ProviderConfig => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const config = value as Record<string, unknown>
  return (
    (config.baseUrl === undefined || typeof config.baseUrl === 'string') &&
    (config.model === undefined || typeof config.model === 'string') &&
    (config.apiKey === undefined || config.apiKey === null || typeof config.apiKey === 'string')
  )
}

/** 读取各服务商的连接配置；损坏的条目直接丢弃 */
const initialProviders = (): Record<string, ProviderConfig> => {
  let saved: Record<string, ProviderConfig> = {}
  try {
    const parsed: unknown = JSON.parse(read(KEYS.providers) ?? 'null')
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      saved = Object.fromEntries(
        Object.entries(parsed).filter((entry): entry is [string, ProviderConfig] =>
          isProviderConfig(entry[1])
        )
      )
    }
  } catch {
    saved = {}
  }
  // 旧版本只有一个 API Key，迁移为 DeepSeek 的 Key。
  const legacyApiKey = read(KEYS.apiKey)
  if (legacyApiKey && !saved[DEFAULT_PROVIDER_ID]?.apiKey) {
    const deepseek = resolveProvider(DEFAULT_PROVIDER_ID, saved)
    saved[DEFAULT_PROVIDER_ID] = {
      baseUrl: deepseek.baseUrl,
      model: deepseek.model,
      apiKey: legacyApiKey,
    }
  }
  return saved
}

const initialProviderId = (): string => {
  const saved = read(KEYS.providerId)
  return findProviderPreset(saved) ? (saved as string) : DEFAULT_PROVIDER_ID
}

export const useSettings = create<Settings>(() => {
  const providerId = initialProviderId()
  const providers = initialProviders()
  return {
    providerId,
    providers,
    apiKey: resolveProvider(providerId, providers).apiKey,
    locale: initialLocale(),
    location: initialLocation(),
    themePreference: initialThemePreference(),
    ttsVoice: initialTtsVoice(),
    presetId: initialPresetId(),
    thinking: read(KEYS.thinking) === 'true',
    search: read(KEYS.search) === 'true',
    siderCollapsed: read(KEYS.siderCollapsed) === 'true',
  }
})

/** 当前服务商的完整连接配置（内置默认值 + 本地保存值） */
export const getProvider = (): ProviderConnection => {
  const { providerId, providers } = useSettings.getState()
  return resolveProvider(providerId, providers)
}

/** 组件里订阅当前服务商；切换服务商或修改连接配置时重新渲染 */
export const useProvider = (): ProviderConnection => {
  const providerId = useSettings((state) => state.providerId)
  const providers = useSettings((state) => state.providers)
  return useMemo(() => resolveProvider(providerId, providers), [providerId, providers])
}

const persistProviders = (providers: Record<string, ProviderConfig>) => {
  try {
    localStorage.setItem(KEYS.providers, JSON.stringify(providers))
  } catch {
    // 存储不可用时只在内存中生效
  }
}

/** 切换服务商，并同步该服务商已保存的 API Key */
export const setProvider = (providerId: string) => {
  if (!findProviderPreset(providerId)) {
    return
  }
  const { providers } = useSettings.getState()
  write(KEYS.providerId, providerId)
  useSettings.setState({
    providerId,
    apiKey: resolveProvider(providerId, providers).apiKey,
  })
}

/** 更新当前服务商的 Base URL 或模型 */
export const setProviderOptions = (patch: Partial<Pick<ProviderConfig, 'baseUrl' | 'model'>>) => {
  const { providerId, providers } = useSettings.getState()
  const current = resolveProvider(providerId, providers)
  const next = {
    ...providers,
    [providerId]: {
      baseUrl: current.baseUrl,
      model: current.model,
      apiKey: current.apiKey,
      ...patch,
    },
  }
  persistProviders(next)
  useSettings.setState({ providers: next })
}

export const setLocale = (locale: Locale) => {
  write(KEYS.locale, locale)
  useSettings.setState({ locale })
}

export const setLocation = (value: UserLocation | null) => {
  const location = normalizeLocation(value)
  write(KEYS.location, location ? JSON.stringify(location) : null)
  useSettings.setState({ location })
}

export const setThemePreference = (themePreference: ThemePreference) => {
  write(KEYS.themePreference, themePreference)
  useSettings.setState({ themePreference })
}

export const setTtsVoice = (ttsVoice: TtsVoice) => {
  write(KEYS.ttsVoice, ttsVoice)
  useSettings.setState({ ttsVoice })
}

export const setApiKey = (apiKey: string | null) => {
  const { providerId, providers } = useSettings.getState()
  const current = resolveProvider(providerId, providers)
  const next = {
    ...providers,
    [providerId]: { baseUrl: current.baseUrl, model: current.model, apiKey },
  }
  persistProviders(next)
  // 兼容旧版本：DeepSeek 的 Key 同时写入原键位。
  if (providerId === DEFAULT_PROVIDER_ID) {
    write(KEYS.apiKey, apiKey)
  }
  useSettings.setState({ apiKey, providers: next })
}

export const setPresetId = (presetId: string) => {
  write(KEYS.presetId, presetId)
  useSettings.setState({ presetId })
}

/** 切换预设时一并套用它的深度思考与智能搜索开关 */
export const selectPreset = (presetId: string) => {
  setPresetId(presetId)
  const preset = findPreset(presetId)
  if (!preset) {
    return
  }
  setThinking(preset.thinking)
  setSearch(preset.search)
}

export const setThinking = (thinking: boolean) => {
  write(KEYS.thinking, String(thinking))
  useSettings.setState({ thinking })
}

export const setSearch = (search: boolean) => {
  write(KEYS.search, String(search))
  useSettings.setState({ search })
}

export const setSiderCollapsed = (siderCollapsed: boolean) => {
  write(KEYS.siderCollapsed, String(siderCollapsed))
  useSettings.setState({ siderCollapsed })
}
