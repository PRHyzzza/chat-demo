/** 服务商无关的对话内容；请求适配层再转换成各家的协议格式。 */

export type ChatTextPart = { type: 'text'; text: string }

/** 图片以 Base64 内联，供不支持 Files API 的服务商使用 */
export type ChatImagePart = { type: 'image'; mediaType: string; data: string }

export type ChatContentPart = ChatTextPart | ChatImagePart

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: ChatContentPart[]
}

export type ChatRequest = {
  model: string
  system: string
  messages: ChatMessage[]
  /** 是否请求扩展思考；仅部分协议支持 */
  thinking: boolean
  maxTokens?: number
}
