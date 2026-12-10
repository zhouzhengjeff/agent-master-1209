/**
 * 极简 DOM 桩：为 Node 端组件渲染测试提供 document/Element/事件模型。
 * 只实现 react-dom/server + react-test-renderer 语义所需的最小集合。
 *
 * 用法（测试用例内）：
 *   import { installDom, resetDom } from '../dom'
 *   installDom()
 *   const el = document.getElementById('x')
 */

class NodeStub {
  children: NodeStub[] = []
  parentNode: NodeStub | null = null
  attributes = new Map<string, string>()
  listeners = new Map<string, ((ev: unknown) => void)[]>()
  textContent = ''
  _removed = false

  constructor() {}

  addEventListener(type: string, fn: (ev: unknown) => void) {
    const arr = this.listeners.get(type) ?? []
    arr.push(fn)
    this.listeners.set(type, arr)
  }
  removeEventListener(type: string, fn: (ev: unknown) => void) {
    const arr = this.listeners.get(type)
    if (!arr) return
    const i = arr.indexOf(fn)
    if (i >= 0) arr.splice(i, 1)
  }
  dispatch(type: string, ev: unknown = {}) {
    ;(this.listeners.get(type) ?? []).slice().forEach((fn) => fn(ev))
  }
  setAttribute(k: string, v: string | number | boolean) {
    if (v === false || v === null) this.attributes.delete(k)
    else this.attributes.set(k, String(v))
  }
  getAttribute(k: string): string | null {
    return this.attributes.has(k) ? (this.attributes.get(k) as string) : null
  }
  removeAttribute(k: string) {
    this.attributes.delete(k)
  }
  set style(_s: unknown) {
    /* no-op */
  }
  get style() {
    return {}
  }
  get classList() {
    const self = this
    return {
      contains(c: string) {
        return (self.attributes.get('class') ?? '').split(/\s+/).includes(c)
      },
      add(c: string) {
        const cls = (self.attributes.get('class') ?? '').split(/\s+/).filter(Boolean)
        if (!cls.includes(c)) cls.push(c)
        self.setAttribute('class', cls.join(' '))
      },
      remove(c: string) {
        const cls = (self.attributes.get('class') ?? '').split(/\s+/).filter((x) => x !== c)
        self.setAttribute('class', cls.join(' '))
      },
    }
  }
  appendChild(child: NodeStub): NodeStub {
    child.parentNode = this
    this.children.push(child)
    return child
  }
  insertBefore(child: NodeStub, _ref: NodeStub | null): NodeStub {
    child.parentNode = this
    this.children.push(child)
    return child
  }
  removeChild(child: NodeStub): NodeStub {
    child._removed = true
    const i = this.children.indexOf(child)
    if (i >= 0) this.children.splice(i, 1)
    child.parentNode = null
    return child
  }
  get innerHTML() {
    // 粗略序列化：文本 + 关键属性
    return this.textContent
  }
}

function collectText(n: NodeStub): string {
  let out = n.textContent
  for (const c of n.children) out += collectText(c)
  return out
}

function allNodes(root: NodeStub): NodeStub[] {
  const out: NodeStub[] = []
  const walk = (n: NodeStub) => {
    out.push(n)
    for (const c of n.children) walk(c)
  }
  walk(root)
  return out
}

class DocumentStub {
  root = new NodeStub()
  constructor() {}
  createElement(_tag: string): NodeStub {
    return new NodeStub()
  }
  createTextNode(text: string): NodeStub & { textContent: string } {
    const n = new NodeStub()
    n.textContent = text
    return n
  }
  getElementById(id: string): NodeStub | null {
    for (const n of allNodes(this.root)) {
      if (n.attributes.get('id') === id) return n
    }
    return null
  }
  querySelector(_sel: string): NodeStub | null {
    // 本测试集只用 getElementById 与 React DOM 查找，querySelector 返回 null
    return null
  }
  addEventListener() {}
  removeEventListener() {}
  get body() {
    return this.root
  }
  get documentElement() {
    return this.root
  }
  createComment(): NodeStub {
    return new NodeStub()
  }
  createDocumentFragment(): NodeStub {
    return new NodeStub()
  }
}

let installed = false

export function installDom() {
  const g = globalThis as Record<string, unknown>
  const doc = new DocumentStub()
  g.document = doc
  g.window = g
  g.localStorage = makeStorage()
  g.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false } })
  g.requestAnimationFrame = (fn: (t: number) => void) => setTimeout(() => fn(Date.now()), 16)
  g.cancelAnimationFrame = (id: number) => clearTimeout(id)
  g.requestIdleCallback = (fn: (t: { timeRemaining: () => number }) => void) => setTimeout(() => fn({ timeRemaining: () => 0 }), 0)
  g.cancelIdleCallback = (id: number) => clearTimeout(id)
  g.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  g.HTMLElement = class HTMLElement {
    attachShadow() {
      return { body: new NodeStub(), innerHTML: '', getElementById: () => null, querySelector: () => null }
    }
  }
  g.Element = g.HTMLElement
  g.Node = NodeStub
  g.SVGElement = class {}
  g.getComputedStyle = () => ({ getPropertyValue: () => '' })
  installed = true
}

export function resetDom() {
  const g = globalThis as Record<string, unknown>
  const doc = new DocumentStub()
  g.document = doc
  g.localStorage = makeStorage()
  installed = false
  void installDom
}

function makeStorage() {
  const store = new Map<string, string>()
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k) : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v))
    },
    removeItem: (k: string) => {
      store.delete(k)
    },
    clear: () => store.clear(),
  }
}

export function getRootText(): string {
  return collectText(((globalThis as Record<string, unknown>).document as DocumentStub).root)
}
