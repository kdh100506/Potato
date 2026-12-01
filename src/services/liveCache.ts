// 화면 데이터 임시 보관: 다시 들어온 화면은 저장해 둔 내용을 바로 보여주고 뒤에서 새로 불러와요.
// 로그인한 계정이 바뀌면 비워요.
const cache = new Map<string, unknown>()

export const liveCache = {
  get: <T>(key: string) => cache.get(key) as T | undefined,
  set: (key: string, value: unknown) => void cache.set(key, value),
  clear: () => cache.clear(),
}
