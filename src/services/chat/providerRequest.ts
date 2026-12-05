import { translate } from '../../i18n/index.js'
import { blobToBase64 } from '../../utils/base64.js'
import type { ChatContentPart, ChatMessage } from '../api/chatTypes.js'
import * as db from './db.js'
import { getContextRounds } from './reply.js'
import type { AssistantMessage, FileAttachment, Message, UserMessage } from './types.js'

/** 本次发送时仍在内存中的草稿原件；历史附件回退到 IndexedDB 读取 */
export type DraftBlobs = ReadonlyMap<string, Blob>

const omitted = (file: FileAttachment): ChatContentPart => ({
  type: 'text',
  text: translate('providerAttachmentOmitted', { name: file.name }),
})

/**
 * 图片转成内联 Base64；非图片附件、以及本地没有原件的图片都只留一句说明。
 * 其他服务商没有 Files API，文档解析与引用 file_id 都无法复用。
 */
const readAttachment = async (
  file: FileAttachment,
  blobs: DraftBlobs | undefined
): Promise<ChatContentPart> => {
  if (!file.isImage) {
    return omitted(file)
  }
  const blob = blobs?.get(file.id) ?? (await db.loadFile(file.id).catch(() => undefined))
  if (!blob) {
    return omitted(file)
  }
  return {
    type: 'image',
    mediaType: file.mimeType || blob.type || 'image/png',
    data: await blobToBase64(blob),
  }
}

const toUserContent = async (
  user: UserMessage,
  blobs: DraftBlobs | undefined
): Promise<ChatContentPart[]> => {
  const parts: ChatContentPart[] = []
  for (const file of user.files) {
    parts.push(await readAttachment(file, blobs))
  }
  if (user.content) {
    parts.push({ type: 'text', text: user.content })
  }
  return parts
}

/**
 * 历史回答只回传正文：思考块没有签名（其他服务商不认），
 * 服务端工具块与结果也不属于这些协议；相邻正文合并，被其他块隔开的正文用空行分开。
 */
const toAssistantText = (reply: AssistantMessage): string => {
  let text = ''
  let separated = false
  for (const block of reply.blocks) {
    if (block.type !== 'text') {
      separated = true
      continue
    }
    if (separated && text) {
      text += '\n\n'
    }
    text += block.text
    separated = false
  }
  return text
}

/**
 * 把会话转成服务商无关的 messages：
 * 历史只保留「提问 + 有回答的回复」成对的轮次；图片按 Base64 内联，
 * 不支持的文件留一句说明；续写时末尾带上 assistant 前缀（仅正文）。
 */
export const buildProviderMessages = async (
  history: Message[],
  question: UserMessage,
  prefix?: AssistantMessage,
  blobs?: DraftBlobs
): Promise<ChatMessage[]> => {
  const messages: ChatMessage[] = []
  for (const [user, reply] of getContextRounds(history)) {
    const userContent = await toUserContent(user, blobs)
    if (userContent.length === 0) {
      continue
    }
    messages.push({ role: 'user', content: userContent })
    const text = toAssistantText(reply)
    if (text) {
      messages.push({ role: 'assistant', content: [{ type: 'text', text }] })
    }
  }
  messages.push({ role: 'user', content: await toUserContent(question, blobs) })
  if (prefix) {
    const text = toAssistantText(prefix)
    if (text.trim()) {
      messages.push({ role: 'assistant', content: [{ type: 'text', text }] })
    }
  }
  return messages
}
