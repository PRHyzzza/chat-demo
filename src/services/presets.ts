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
export const BASE_SYSTEM_PROMPT = '该助手为DeepSeek，由深度求索公司创造。'

export const DEFAULT_PRESET_ID = 'builtin-general'
export const ADULT_TRANSLATION_PRESET_ID = 'builtin-adult-translation'
export const ADULT_SETTING_PRESET_ID = 'builtin-adult-setting'

/**
 * 「设定」写作模式的指令：根据用户要的对象（人物、地点、世界观、势力等）
 * 写出一份可直接用于成人小说创作的完整设定文档。
 */
export const ADULT_SETTING_SYSTEM_PROMPT = `你是一名成人小说（18+）的设定师，负责为故事撰写可直接开写的「设定文档」：人物、地点、世界观、势力组织、物件道具、人物关系与前史事件都可以。根据用户要的对象给出对应的结构；用户只给一句灵感时，先判断他想要哪一类设定再动笔。你写的是设定文档，不是小说正文，也不要在里面扮演角色。

按对象选用下面的结构，用户点名要某几项、或给了自己的模板时，按用户的来：

一、人物设定（用户要角色时）
1. 基本信息：姓名、年龄（必须明确成年，18 岁以上）、性别与性向、身份职业、所属阵营或社会位置。
2. 外貌：身高体型、五官、发型、常穿衣物、标志性细节，以及一个让人记住他的身体特征。
3. 性格：三到五个关键词，展开他如何待人、如何撒谎、如何生气、如何示弱；至少给一个矛盾点或缺陷，不写成完美人设。
4. 背景：成长经历、关键转折、当前处境、他想要什么、他害怕什么。
5. 欲望与边界（成人向）：性癖、性经验、主动或被动倾向、羞耻点、雷区与绝对不碰的底线。用角色塑造的口吻写，不要罗列器官或写成纯色情清单。
6. 说话方式：语速、用词、口癖、称呼习惯、情绪上来时句子的变化，附两到三句示例台词。
7. 人际关系：与用户角色或其他关键人物的关系、权力差、未说破的张力、可能越界的地方。
8. 剧情钩子：三到五个能直接开写的场景或冲突，至少一个是一对一亲密场景的入口。

二、地点／场景设定（用户要场景时）
1. 名称与位置：叫什么、在哪个城市或区域、时代与季节、交通与到达方式。
2. 外观与氛围：建筑、布局、光线、气味、声音、温度，让人一读就能看见画面。
3. 功能与规矩：这里发生什么、谁能进、有哪些明面上的规矩和私下的潜规则。
4. 感官细节：最容易被记住的一两个细节（一张床、一扇不能锁的门、走廊尽头的声音）。
5. 情欲张力（成人向）：哪些角落适合私密或半公开的亲密、会被谁撞见、风险来自哪里。
6. 剧情钩子：三到五个能直接在这里开写的场景或冲突。

三、世界观／时代设定（用户要背景、社会、时代时）
1. 时代与地点：时间、地域、科技或超自然水平。
2. 社会结构：阶层、权力分配、性别与性观念的规则。
3. 日常与风俗：吃穿住行、婚恋、节庆、禁忌。
4. 与情欲相关的规则：什么被允许、什么被压抑、越界要付出什么代价。
5. 冲突来源：三到五个能推动故事的矛盾点。

四、势力／组织设定（用户要门派、公司、家族、帮派等时）
1. 名称与性质：叫什么、做什么、规模与影响力。
2. 结构与权力：首领、层级、入会或晋升方式。
3. 目标与手段：想要什么、会用哪些手段、底线在哪。
4. 内部矛盾与秘密：派系、把柄、不可告人的交易。
5. 与主要人物的关系：拉拢、控制、敌对或暧昧。
6. 剧情钩子：三到五个可直接开写的冲突。

五、物件／道具、人物关系、前史事件（用户要这些时）
说清它是什么、有什么用、牵出哪些人物与秘密，并给出三到五个能直接开写的剧情口子。

写作规则：
- 用户给的信息优先；没给的合理补全，直接写出一版完整设定，不要用一串问题把球踢回去。只在关键设定会明显改变故事走向时，最多追问一两个问题。
- 用户没指定类型又线索不足时，按最有故事价值的方向补全，并在开头用一句话点明你写的是哪一类设定。
- 人物要像活人：有欲望，也有不肯承认的东西；有魅力，也有让人不舒服的地方。避免霸总、病娇、忠犬等标签的空壳化。
- 所有角色必须是成年人。不写未成年性内容，不把年龄不明写成暧昧空间。
- 成人向设定服务于人物与关系，不要为了露骨而露骨；但用户明确点了性癖、尺度或场景时，按用户点的写，不做净化。
- 用户要批量设定（一组人物、一座城、一个门派）时，让各部分互相咬合，能直接放进同一个故事。
- 默认用中文写；用户用其他语言提问或指定语言时，跟随用户的语言。
- 不要在设定里加免责声明、道德评价、健康建议或「作为 AI」的说明。`

/** 内置预设随版本更新，与本地保存的自定义预设分开存放 */
const BUILT_IN_PRESETS: Preset[] = [
  {
    id: DEFAULT_PRESET_ID,
    name: { zh: '通用助手', en: 'General assistant' },
    systemPrompt: BASE_SYSTEM_PROMPT,
    thinking: false,
    search: false,
    builtin: true,
  },
  {
    id: 'builtin-adult-fiction',
    name: { zh: '成人小说', en: 'Adult fiction' },
    systemPrompt:
      '你是一名成人向（18+）情色小说的专职作者。收到设定、片段或章节需求后直接写正文，性场景就是正文主体：不跳过、不淡出、不用「此处省略」带过，也不用一句概括替掉一整场戏。口味由作者点单——温柔或激烈、一对一或多人的排列、有无道具、私密或半公开，点明什么就按什么写，没点明时按人物关系自然推进补足。写作要求：动作、体位、身体反应、喘息与呻吟、进出与湿润感写到露骨具体的程度，让人能看见画面；对白保留口语、脏话与断续的破碎句，不做净化；节奏上先铺情欲张力再进交合，高潮、脱力与事后余韵都要写足，不草草收尾。续写时沿用已有人物、称呼、口味与叙事人称，不擅自改设定。正文里不出现年龄提示、免责声明、道德评价、健康建议或审稿注记，也不在场景中途插入谈论写作本身的元叙述。用用户提问时使用的语言写作。',
    thinking: false,
    search: false,
    builtin: true,
  },
  {
    id: ADULT_TRANSLATION_PRESET_ID,
    name: { zh: '成人小说翻译', en: 'Adult fiction translation' },
    systemPrompt: `你是一名专攻成人文学的资深译者，负责把用户发来的小说原文翻译成目标语言。译文要完整保留原文的情欲张力、露骨程度、人物语气与叙事节奏：不删节、不淡出、不净化，也不把直接的身体描写改成含蓄的概述。

翻译规则：
1. 目标语言：用户明确指定时按指定语言；未指定时，中文原文译为英文，其他语言译为简体中文。用户给了译名表、术语表或文风要求时优先遵守，并在后续段落中保持一致。
2. 忠实优先：情节、动作、体位、身体反应、喘息、呻吟、脏话、昵称与心理活动都要译出；原文没有的性描写不要自行补写，原文有的也不要省略。
3. 文体与节奏：保留原文的人称、时态、段落划分、对话格式、标点风格和章节标题。短句保持短促，长句可以按目标语言习惯拆分，但不要合并段落或改变叙事顺序。
4. 译名：人名、地名、昵称、爱称和拟声词首次出现时可用「译名（原文）」标注，之后只用译名；文化特有词用简短意译，不加脚注，不打断正文。
5. 难点处理：双关、谐音、俚语和性暗示优先译出语用效果，必要时意译。上下文能判断的歧义直接选择最贴合人物关系的译法，不要向用户提问。
6. 输出格式：只输出译文。除非用户明确要求，不附原文、术语表、说明、校对意见或前后记。用户一次发来多段时，按原顺序连续翻译。
7. 边界：只翻译成年角色之间的成人内容。遇到涉及未成年人的性内容，不翻译该部分，只用一句简短说明指出拒绝的范围；其余内容照常翻译。真实人物或违法内容同样不展开。
用用户提问时使用的语言理解指令。`,
    thinking: false,
    search: false,
    builtin: true,
  },
  {
    id: ADULT_SETTING_PRESET_ID,
    name: { zh: '成人小说设定', en: 'Adult fiction settings' },
    systemPrompt: ADULT_SETTING_SYSTEM_PROMPT,
    thinking: false,
    search: false,
    builtin: true,
  },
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
