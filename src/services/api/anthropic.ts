import { ANTHROPIC_BROWSER_HEADER, ANTHROPIC_VERSION, ApiError, request } from './client.js'
import { readMessageEvent } from './parseEvent.js'
import { normalizeBaseUrl, type ProviderConnection } from './providers.js'
import { readServerSentEvents } from './sse.js'
import type { ChatRequest } from './chatTypes.js'
import type { MessageStreamEvent } from './types.js'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/** Anthropic 的 stop_sequence / pause_turn 对内统一按正常结束处理 */
const normalizeEvent = (value: Record<string, unknown>): unknown => {
  if (value.type !== 'message_delta' || !isRecord(value.delta)) {
    return value
  }
  if (value.delta.stop_reason === 'stop_sequence' || value.delta.stop_reason === 'pause_turn') {
    return { ...value, delta: { ...value.delta, stop_reason: 'end_turn' } }
  }
  return value
}

const toBody = (body: ChatRequest) => {
  // Anthropic 的扩展思考不支持 assistant 预填，续写时按普通请求发送。
  const prefill = body.messages.at(-1)?.role === 'assistant'
  return {
    model: body.model,
    system: body.system,
    messages: body.messages.map((message) => ({
      role: message.role,
      content: message.content.map((part) =>
        part.type === 'text'
          ? { type: 'text', text: part.text }
          : {
              type: 'image',
              source: { type: 'base64', media_type: part.mediaType, data: part.data },
            }
      ),
    })),
    max_tokens: body.maxTokens ?? 8192,
    stream: true,
    ...(body.thinking && !prefill
      ? {
          thinking: {
            type: 'enabled' as const,
            budget_tokens: Math.min(4096, (body.maxTokens ?? 8192) - 1),
          },
        }
      : {}),
  }
}

/**
 * 标准 Anthropic Messages API（stream: true）。
 * 事件格式与 DeepSeek 的兼容接口一致，直接复用同一套事件解析。
 */
export async function* streamAnthropic(
  provider: ProviderConnection,
  body: ChatRequest,
  signal: AbortSignal
): AsyncGenerator<MessageStreamEvent> {
  const baseUrl = normalizeBaseUrl(provider.baseUrl)
  if (!baseUrl) {
    throw new ApiError('protocol', 'Base URL is required')
  }
  const response = await request(`${baseUrl}/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': provider.apiKey ?? '',
      'anthropic-version': ANTHROPIC_VERSION,
      [ANTHROPIC_BROWSER_HEADER]: 'true',
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(toBody(body)),
    signal,
  })
  const contentType = response.headers.get('Content-Type') ?? ''
  if (!response.body || !contentType.includes('text/event-stream')) {
    throw new ApiError('protocol', await response.text().catch(() => ''))
  }
  for await (const { event: eventName, data } of readServerSentEvents(response.body, signal)) {
    let payload: unknown
    try {
      payload = JSON.parse(data)
    } catch {
      if (eventName !== 'error') {
        continue
      }
    }
    if (isRecord(payload) && payload.type === 'error' && isRecord(payload.error)) {
      const message = typeof payload.error.message === 'string' ? payload.error.message : data
      throw new ApiError('stream', message)
    }
    if (eventName === 'error') {
      throw new ApiError('stream', data)
    }
    const event = readMessageEvent(isRecord(payload) ? normalizeEvent(payload) : payload)
    if (!event) {
      continue
    }
    yield event
    if (event.type === 'message_stop') {
      return
    }
  }
  throw new ApiError('interrupted', '')
}
