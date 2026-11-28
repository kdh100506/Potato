/**
 * 한국어 줄바꿈 다듬기
 *
 * CSS 의 word-break: keep-all 은 띄어쓰기마다 줄을 바꿀 수 있어서
 * "끌 / 수 있어요", "할 / 때" 처럼 한 덩어리 말이 갈라질 수 있어요.
 * 이런 덩어리 사이의 띄어쓰기를 줄바꿈 없는 공백(\u00a0)으로 바꿔서 함께 넘어가게 해요.
 *
 * 화면의 글자(텍스트 노드)를 지켜보다가 바뀔 때마다 자동으로 처리하므로
 * 문구마다 따로 손댈 필요가 없어요.
 */
const NBSP = '\u00a0'

// 앞말과 붙어 다니는 말 (의존 명사 · 보조 용언 등)
const RULES: [RegExp, string][] = [
  // ~할 수 있어요 / 없어요 / 있게 …
  [/(\S) 수 (있|없)/g, `$1${NBSP}수${NBSP}$2`],
  // ~인 것 같아요 / ~한 것이에요
  [/(\S) 것(이|을|은|도|만| 같)/g, `$1${NBSP}것$2`],
  // ~할 때 / ~할 줄 / ~할 뿐 / ~한 듯 / ~할 만큼
  [/([가-힣]) (때|줄|뿐|듯|만큼|동안|대로)(?=[\s.,!?)]|$)/g, `$1${NBSP}$2`],
  // 숫자 + 단위 (예: 5 분, 2 명)
  [/(\d) (분|초|시간|명|팀|개|곳|건|점|번|일|km|m)(?=[\s.,!?)·]|$)/g, `$1${NBSP}$2`],
  // 짧은 꾸밈말이 다음 말과 떨어지지 않게 (예: "더 이상", "다시 한 번")
  [/(^|\s)(더|안|못|잘|꼭|곧|또|한) (?=[가-힣])/g, `$1$2${NBSP}`],
]

function fix(text: string) {
  let out = text
  for (const [re, to] of RULES) out = out.replace(re, to)
  return out
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE'])

function fixNode(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const parent = node.parentElement
    if (!parent || SKIP.has(parent.tagName) || parent.isContentEditable) return
    const value = node.nodeValue ?? ''
    if (!value.includes(' ')) return
    const next = fix(value)
    if (next !== value) node.nodeValue = next
    return
  }
  if (node.nodeType === Node.ELEMENT_NODE && !SKIP.has((node as Element).tagName)) {
    node.childNodes.forEach(fixNode)
  }
}

/** root 아래의 글자를 처리하고, 이후 바뀌는 글자도 계속 처리 */
export function startKoreanWrap(root: HTMLElement) {
  fixNode(root)
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') fixNode(r.target)
      else r.addedNodes.forEach(fixNode)
    }
  })
  observer.observe(root, { childList: true, subtree: true, characterData: true })
  return () => observer.disconnect()
}
