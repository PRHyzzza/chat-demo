import { create } from 'zustand'

/** 预设 = 一段系统提示词 + 默认的深度思考/智能搜索开关 */
export type Preset = {
  id: string
  /** 内置预设给双语名称，自定义预设中英文都用用户输入的那个 */
  name: { zh: string; en: string }
  /** 作为请求的 system 发送 */
  systemPrompt: string
  /** 选中该预设时套用的默认开关 */
  thinking: boolean
  search: boolean
  /** 内置预设不可编辑与删除，只能复制 */
  builtin: boolean
}

/** 基础系统提示词：未选择预设或预设已被删除时使用 */
export const BASE_SYSTEM_PROMPT = '你是一个AI助手，用最聪明的方式帮助用户解决问题。'

export const DEFAULT_PRESET_ID = 'builtin-general'
export const ADULT_TRANSLATION_PRESET_ID = 'builtin-adult-translation'



/** 内置预设随版本更新，与本地保存的自定义预设分开存放 */
const BUILT_IN_PRESETS: Preset[] = [
  {
    id: DEFAULT_PRESET_ID,
    name: { zh: '通用助手', en: 'General assistant' },
    systemPrompt: BASE_SYSTEM_PROMPT,
    thinking: false,
    search: false,
    builtin: true,
  }
]

const STORAGE_KEY = 'chat-demo:presets'

const read = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

const write = (value: string | null) => {
  try {
    if (value === null) {
      localStorage.removeItem(STORAGE_KEY)
    } else {
      localStorage.setItem(STORAGE_KEY, value)
    }
  } catch {
    // 存储不可用时只在内存中生效
  }
}

const isPreset = (value: unknown): value is Preset => {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const preset = value as Record<string, unknown>
  const name = preset.name
  return (
    typeof preset.id === 'string' &&
    typeof preset.systemPrompt === 'string' &&
    typeof preset.thinking === 'boolean' &&
    typeof preset.search === 'boolean' &&
    typeof name === 'object' &&
    name !== null &&
    typeof (name as Record<string, unknown>).zh === 'string' &&
    typeof (name as Record<string, unknown>).en === 'string'
  )
}

/** 本地保存的自定义预设；损坏或缺字段的条目直接丢弃 */
const initialCustom = (): Preset[] => {
  const saved = read()
  if (!saved) {
    return []
  }
  try {
    const parsed: unknown = JSON.parse(saved)
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.filter(isPreset).map((preset) => ({ ...preset, builtin: false }))
  } catch {
    return []
  }
}

type PresetStore = {
  custom: Preset[]
}

export const usePresets = create<PresetStore>(() => ({ custom: initialCustom() }))

const persist = (custom: Preset[]) => {
  // 内置标记不入库：本地只保存自定义预设，读回时统一补 builtin: false
  write(JSON.stringify(custom.map((preset) => ({ ...preset, builtin: false }))))
  usePresets.setState({ custom })
}

/** 内置预设在前，自定义预设在后 */
export const allPresets = (): Preset[] => [...BUILT_IN_PRESETS, ...usePresets.getState().custom]

/** 组件里读取完整预设列表，自定义预设变化时重新渲染 */
export const useAllPresets = (): Preset[] => {
  const custom = usePresets((state) => state.custom)
  return [...BUILT_IN_PRESETS, ...custom]
}

export const findPreset = (id: string | null | undefined): Preset | undefined =>
  id ? allPresets().find((preset) => preset.id === id) : undefined

/** 发请求时解析 system：预设不存在（例如已被删除）时退回基础提示词 */
export const resolveSystemPrompt = (id: string | null | undefined): string =>
  findPreset(id)?.systemPrompt ?? BASE_SYSTEM_PROMPT

export const presetLabel = (preset: Preset, locale: 'zh-CN' | 'en-US'): string =>
  locale === 'zh-CN' ? preset.name.zh : preset.name.en

const createId = (): string =>
  `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export type PresetInput = {
  name: string
  systemPrompt: string
  thinking: boolean
  search: boolean
}

/** 新增自定义预设，返回新预设；名称为空或提示词为空时不写入 */
export const addPreset = (input: PresetInput): Preset | null => {
  const name = input.name.trim()
  const systemPrompt = input.systemPrompt.trim()
  if (!name || !systemPrompt) {
    return null
  }
  const preset: Preset = {
    id: createId(),
    name: { zh: name, en: name },
    systemPrompt,
    thinking: input.thinking,
    search: input.search,
    builtin: false,
  }
  persist([...usePresets.getState().custom, preset])
  return preset
}

/** 只更新自定义预设；内置预设忽略 */
export const updatePreset = (id: string, input: PresetInput): boolean => {
  const name = input.name.trim()
  const systemPrompt = input.systemPrompt.trim()
  if (!name || !systemPrompt) {
    return false
  }
  const custom = usePresets.getState().custom
  if (!custom.some((preset) => preset.id === id)) {
    return false
  }
  persist(
    custom.map((preset) =>
      preset.id === id
        ? {
            ...preset,
            name: { zh: name, en: name },
            systemPrompt,
            thinking: input.thinking,
            search: input.search,
          }
        : preset
    )
  )
  return true
}

/** 只删除自定义预设；内置预设忽略 */
export const deletePreset = (id: string): boolean => {
  const custom = usePresets.getState().custom
  if (!custom.some((preset) => preset.id === id)) {
    return false
  }
  persist(custom.filter((preset) => preset.id !== id))
  return true
}

/** 复制任意预设为可编辑的自定义预设 */
export const duplicatePreset = (id: string): Preset | null => {
  const preset = findPreset(id)
  if (!preset) {
    return null
  }
  return addPreset({
    name: `${preset.name.zh} 副本`,
    systemPrompt: preset.systemPrompt,
    thinking: preset.thinking,
    search: preset.search,
  })
}
