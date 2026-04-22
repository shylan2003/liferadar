/**
 * 生成唯一 ID
 * 格式：{prefix}_{时间戳}_{随机字符串}
 */
export function generateId(prefix: string = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}