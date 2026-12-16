export const MAX_AI_INPUT_CHARS = 6000;

// 按 Unicode 码点计数，与服务端 MaxLength 和数据库 char_length 一致。
export function countInputChars(text: string) {
  return [...text].length;
}
