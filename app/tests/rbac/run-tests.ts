/**
 * RBAC 前端 mock 测试运行器（无第三方测试依赖）
 *
 * 用法（在 app/ 目录）：
 *   node tests/rbac/run-tests.ts            # 跑全部模块
 *   node tests/rbac/run-tests.ts menu       # 只跑文件名含 "menu" 的模块
 *
 * 原理：用仓库自带的 esbuild 把测试用例（TS，可 import src/ 真实模块、可写 JSX）
 * 打包成 ESM，在 Node 里以 --experimental-strip-types 运行；DOM 由 tests/rbac/dom.ts
 * 提供的轻量桩实现。输出结构化结果 JSON（tests/.out/results-*.json）供测试报告引用。
 */
import { build } from 'esbuild'
import { readdirSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const APP_ROOT = resolve(HERE, '..', '..')
const SRC = join(APP_ROOT, 'src')
const OUT_DIR = join(APP_ROOT, 'tests', '.build')
const RESULTS_DIR = join(APP_ROOT, 'tests', '.out')

const filter = process.argv[2]

const testFiles = readdirSync(join(HERE, 'cases'))
  .filter((f) => f.endsWith('.test.tsx') || f.endsWith('.test.ts'))
  .filter((f) => (filter ? f.includes(filter) : true))
  .sort()

if (testFiles.length === 0) {
  console.error(`没有匹配的测试用例（filter=${filter ?? '全部'}）`)
  process.exit(1)
}

mkdirSync(OUT_DIR, { recursive: true })
mkdirSync(RESULTS_DIR, { recursive: true })

interface CaseResult {
  suite: string
  name: string
  passed: boolean
  detail?: string
}

const all: { module: string; cases: CaseResult[] }[] = []
let failedTotal = 0

for (const file of testFiles) {
  const entry = join(HERE, 'cases', file)
  const bundle = join(OUT_DIR, file.replace(/\.tsx?$/, '.mjs'))
  try {
    await build({
      entryPoints: [entry],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: bundle,
      jsx: 'automatic',
      alias: { '@': SRC },
      define: { 'import.meta.env': 'globalThis.__VITE_ENV__' },
      external: ['react', 'react-dom', 'react-dom/server', 'react/jsx-runtime', 'lucide-react', 'react-router-dom', '@radix-ui/react-dropdown-menu', '@radix-ui/react-avatar', '@radix-ui/react-slot'],
      banner: { js: 'globalThis.__VITE_ENV__={VITE_USE_MOCK:"true",VITE_API_BASE:"http://x/api/v1"};' },
      logLevel: 'warning',
    })
  } catch (e) {
    console.error(`\n== ${file} 打包失败 ==\n${(e as Error).message}`)
    failedTotal++
    all.push({ module: file, cases: [{ suite: 'build', name: 'bundle', passed: false, detail: (e as Error).message }] })
    continue
  }

  // 每个模块一个干净的全局环境（localStorage 桩等）
  const child = await import(
    pathToFileURL(bundle).href + '?t=' + Date.now()
  )
  const modName = file.replace(/\.test\.tsx?$/, '')
  const cases: CaseResult[] = (await child.run()).map((c: CaseResult) => ({
    suite: modName,
    name: c.name,
    passed: c.passed,
    detail: c.detail,
  }))
  all.push({ module: modName, cases })
  const fail = cases.filter((c) => !c.passed)
  failedTotal += fail.length
  const icon = fail.length ? 'FAIL' : 'PASS'
  console.log(`\n== ${modName} [${icon}] ${cases.length - fail.length}/${cases.length} ==`)
  for (const c of cases) {
    console.log(`  ${c.passed ? '✓' : '✗'} ${c.name}${c.detail ? `\n      ↳ ${c.detail}` : ''}`)
  }
}

writeFileSync(join(RESULTS_DIR, 'results.json'), JSON.stringify({ ranAt: new Date().toISOString(), modules: all }, null, 2))

const total = all.reduce((n, m) => n + m.cases.length, 0)
console.log(`\n总计：${total - failedTotal}/${total} 通过（${all.length} 个模块）`)
if (filter) rmSync(join(OUT_DIR), { recursive: true, force: true })
process.exit(failedTotal > 0 ? 1 : 0)
