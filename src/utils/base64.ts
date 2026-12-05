/** 把本地文件读成 Base64（不含 data: 前缀），用于把图片内联到其他服务商的请求。 */
export const blobToBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  // 分块拼接，避免 String.fromCharCode 的参数数量超过调用栈限制。
  const chunkSize = 0x8000
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}
