import { ApiError, request } from './client.js'
import { normalizeBaseUrl, type ProviderConnection } from './providers.js'
import { readServerSentEvents } from './sse.js'
import type { ChatContentPart, ChatRequest } from './chatTypes.js'
import type { MessageStreamEvent, MessageUsage, StopReason } from './types.js'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const stringValue = (value: unknown): string => (typeof value === 'string' ? value : '')

/** delta.content 可能是字符串，也可能是内容块数组 */
const textOf = (content: unknown): string => {
  if (typeof content === 'string') {
    return content
  }
  if (!Array.isArray(content)) {
    return ''
  }
  return content
    .map((part) => (isRecord(part) && typeof part.text === 'string' ? part.text : ''))
    .join('')
}

/** 兼容各家的推理字段：DeepSeek/OpenRouter 用 reasoning_content，部分实现用 reasoning */
const reasoningOf = (delta: Record<string, unknown>): string =>
  stringValue(delta.reasoning_content) ||
  stringValue(delta.reasoning) ||
  stringValue(delta.thinking)

const mapStopReason = (reason: string): StopReason => {
  switch (reason) {
    case 'length':
      return 'max_tokens'
    case 'tool_calls':
    case 'function_call':
      return 'tool_use'
    case 'content_filter':
      return 'refusal'
    default:
      return 'end_turn'
  }
}

const readUsage = (value: unknown): MessageUsage | undefined => {
  if (!isRecord(value)) {
    return undefined
  }
  const input = typeof value.prompt_tokens === 'number' ? value.prompt_tokens : undefined
  const output = typeof value.completion_tokens === 'number' ? value.completion_tokens : undefined
  if (input === undefined && output === undefined) {
    return undefined
  }
  return {
    input_tokens: input ?? 0,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 0,
    output_tokens: output ?? 0,
  }
}

const toImageUrl = (part: Extract<ChatContentPart, { type: 'image' }>) =>
  `data:${part.mediaType};base64,${part.data}`

const toOpenAIMessages = (body: ChatRequest) => [
  { role: 'system', content: body.system },
  ...body.messages.map((message) => {
    if (message.role === 'assistant' || message.content.every((part) => part.type === 'text')) {
      return {
        role: message.role,
        content: message.content.map((part) => (part.type === 'text' ? part.text : '')).join(''),
      }
    }
    return {
      role: message.role,
      content: message.content.map((part) =>
        part.type === 'text'
          ? { type: 'text', text: part.text }
          : { type: 'image_url', image_url: { url: toImageUrl(part) } }
      ),
    }
  }),
]

/**
 * OpenAI Chat Completions 兼容接口（stream: true）。
 * 把 SSE 增量翻译成应用内部的 Anthropic 风格事件，供同一套回复合并逻辑消费。
 */
export async function* streamOpenAI(
  provider: ProviderConnection,
  body: ChatRequest,
  signal: AbortSignal
): AsyncGenerator<MessageStreamEvent> {
  const baseUrl = normalizeBaseUrl(provider.baseUrl)
  if (!baseUrl) {
    throw new ApiError('protocol', 'Base URL is required')
  }
  const response = await request(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${provider.apiKey ?? ''}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      model: body.model,
      messages: toOpenAIMessages(body),
      stream: true,
      ...(body.maxTokens ? { max_tokens: body.maxTokens } : {}),
    }),
    signal,
  })
  const contentType = response.headers.get('Content-Type') ?? ''
  if (!response.body || !contentType.includes('text/event-stream')) {
    throw new ApiError('protocol', await response.text().catch(() => ''))
  }

  let started = false
  let mode: 'thinking' | 'text' | null = null
  let blockIndex = -1
  let nextIndex = 0
  let stopReason: StopReason = 'end_turn'
  let usage: MessageUsage | undefined

  function* closeBlock(): Generator<MessageStreamEvent> {
    if (mode) {
      yield { type: 'content_block_stop', index: blockIndex }
      mode = null
    }
  }

  function* openBlock(kind: 'thinking' | 'text'): Generator<MessageStreamEvent> {
    yield* closeBlock()
    mode = kind
    blockIndex = nextIndex++
    yield {
      type: 'content_block_start',
      index: blockIndex,
      content_block:
        kind === 'text'
          ? { type: 'text', text: '' }
          : { type: 'thinking', thinking: '', signature: '' },
    }
  }

  for await (const { data } of readServerSentEvents(response.body, signal)) {
    if (data === '[DONE]') {
      break
    }
    let payload: unknown
    try {
      payload = JSON.parse(data)
    } catch {
      continue
    }
    if (isRecord(payload) && isRecord(payload.error)) {
      const message =
        typeof payload.error.message === 'string'
          ? payload.error.message
          : JSON.stringify(payload.error)
      throw new ApiError('stream', message)
    }
    if (!isRecord(payload)) {
      continue
    }
    if (!started) {
      started = true
      yield {
        type: 'message_start',
        message: {
          id: stringValue(payload.id),
          model: stringValue(payload.model) || body.model,
        },
      }
    }
    usage = readUsage(payload.usage) ?? usage
    const choice = Array.isArray(payload.choices) ? payload.choices[0] : undefined
    if (!isRecord(choice)) {
      continue
    }
    const delta = isRecord(choice.delta) ? choice.delta : {}
    const reasoning = reasoningOf(delta)
    if (reasoning) {
      if (mode !== 'thinking') {
        yield* openBlock('thinking')
      }
      yield {
        type: 'content_block_delta',
        index: blockIndex,
        delta: { type: 'thinking_delta', thinking: reasoning },
      }
    }
    const text = textOf(delta.content) || stringValue(delta.refusal)
    if (text) {
      if (mode !== 'text') {
        yield* openBlock('text')
      }
      yield { type: 'content_block_delta', index: blockIndex, delta: { type: 'text_delta', text } }
    }
    if (typeof choice.finish_reason === 'string') {
      stopReason = mapStopReason(choice.finish_reason)
    }
  }

  if (!started) {
    throw new ApiError('interrupted', '')
  }
  yield* closeBlock()
  yield {
    type: 'message_delta',
    delta: { stop_reason: stopReason, stop_sequence: null },
    usage,
  }
  yield { type: 'message_stop' }
}
