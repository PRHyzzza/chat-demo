import { streamAnthropic } from './anthropic.js'
import { streamOpenAI } from './openai.js'
import type { ProviderConnection } from './providers.js'
import type { ChatRequest } from './chatTypes.js'
import type { MessageStreamEvent } from './types.js'

/** 按服务商的接口协议选择流式适配器；DeepSeek 仍由 client.ts 的专用客户端处理。 */
export function streamProviderMessage(
  provider: ProviderConnection,
  request: ChatRequest,
  signal: AbortSignal
): AsyncGenerator<MessageStreamEvent> {
  return provider.protocol === 'anthropic'
    ? streamAnthropic(provider, request, signal)
    : streamOpenAI(provider, request, signal)
}
