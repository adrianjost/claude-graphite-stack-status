import hljs from 'highlight.js/lib/common'
import { diffLines, diffWordsWithSpace } from 'diff'
import DOMPurify from 'dompurify'

const token = new URLSearchParams(location.search).get('t') ?? ''
const $ = selector => document.querySelector(selector)
const esc = text =>
  String(text ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])

const ICONS = {
  chevron: '<svg class="chevron" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M12.78 5.22a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L3.22 6.28a.75.75 0 0 1 1.06-1.06L8 8.94l3.72-3.72a.75.75 0 0 1 1.06 0Z"/></svg>',
  unfold: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="m8.177.677 2.896 2.896a.25.25 0 0 1-.177.427H8.75v1.25a.75.75 0 0 1-1.5 0V4H5.104a.25.25 0 0 1-.177-.427L7.823.677a.25.25 0 0 1 .354 0ZM7.25 10.75a.75.75 0 0 1 1.5 0V12h2.146a.25.25 0 0 1 .177.427l-2.896 2.896a.25.25 0 0 1-.354 0l-2.896-2.896A.25.25 0 0 1 5.104 12H7.25v-1.25Zm-5-2a.75.75 0 0 0 0-1.5h-.5a.75.75 0 0 0 0 1.5h.5ZM6 8a.75.75 0 0 1-.75.75h-.5a.75.75 0 0 1 0-1.5h.5A.75.75 0 0 1 6 8Zm2.25.75a.75.75 0 0 0 0-1.5h-.5a.75.75 0 0 0 0 1.5h.5ZM12 8a.75.75 0 0 1-.75.75h-.5a.75.75 0 0 1 0-1.5h.5A.75.75 0 0 1 12 8Zm2.25.75a.75.75 0 0 0 0-1.5h-.5a.75.75 0 0 0 0 1.5h.5Z"/></svg>',
  down: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M8.177 14.323a.25.25 0 0 1-.354 0l-2.896-2.896A.25.25 0 0 1 5.104 11H7.25V7.75a.75.75 0 0 1 1.5 0V11h2.146a.25.25 0 0 1 .177.427ZM2.25 5a.75.75 0 0 1 0-1.5h11.5a.75.75 0 0 1 0 1.5Z"/></svg>',
  copy: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>',
  foldUp: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M7.823 1.677a.25.25 0 0 1 .354 0l2.896 2.896A.25.25 0 0 1 10.896 5H8.75v3.25a.75.75 0 0 1-1.5 0V5H5.104a.25.25 0 0 1-.177-.427ZM13.75 11a.75.75 0 0 1 0 1.5H2.25a.75.75 0 0 1 0-1.5Z"/></svg>',
  up: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3.47 7.78a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0l4.25 4.25a.751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018L9 4.81v7.44a.75.75 0 0 1-1.5 0V4.81L4.53 7.78a.75.75 0 0 1-1.06 0Z"/></svg>',
  github: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>',
  graphite: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.2 13.9 4.6v6.8L8 14.8 2.1 11.4V4.6Z"/><path d="M8 4.6 10.95 6.3v3.4L8 11.4 5.05 9.7V6.3Z" fill="currentColor" stroke="none"/></svg>',
  comment: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M1 2.75C1 1.784 1.784 1 2.75 1h10.5c.966 0 1.75.784 1.75 1.75v7.5A1.75 1.75 0 0 1 13.25 12H9.06l-2.573 2.573A1.458 1.458 0 0 1 4 13.543V12H2.75A1.75 1.75 0 0 1 1 10.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h4.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg>',
  downArrow: '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M13.03 8.22a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L3.47 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018l2.97 2.97V3.75a.75.75 0 0 1 1.5 0v7.44l2.97-2.97a.75.75 0 0 1 1.06 0Z"/></svg>',
}

const LANGUAGES = {
  ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  vue: 'xml', svelte: 'xml', html: 'xml', svg: 'xml', xml: 'xml',
  json: 'json', css: 'css', scss: 'scss', less: 'less', md: 'markdown', yml: 'yaml', yaml: 'yaml',
  sh: 'bash', bash: 'bash', zsh: 'bash', py: 'python', go: 'go', rs: 'rust', rb: 'ruby',
  java: 'java', kt: 'kotlin', swift: 'swift', sql: 'sql', graphql: 'graphql', gql: 'graphql',
  php: 'php', c: 'c', h: 'c', cpp: 'cpp', toml: 'ini', ini: 'ini', diff: 'diff', patch: 'diff',
}

const stored = (key, fallback) => {
  try {
    const value = localStorage.getItem(key)
    return value === null ? fallback : JSON.parse(value)
  } catch {
    return fallback
  }
}
const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+'
const kbd = keys => `<kbd aria-hidden="true">${keys.replace('⌘', MOD)}</kbd>`
const SAVE_KEY = kbd('⌘↵')
const SEND_KEY = kbd('⇧⌘↵')
for (const el of document.querySelectorAll('kbd[data-mod]')) el.textContent = el.textContent.replace('⌘', MOD)

const store = (key, value) => {
  try {
    if (value === undefined || value === false) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

const session = {
  get(key) {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? 'null')
    } catch {
      return null
    }
  },
  set(key, value) {
    try {
      if (value === null) sessionStorage.removeItem(key)
      else sessionStorage.setItem(key, JSON.stringify(value))
    } catch {}
  },
}

function saveDraft() {
  if (!selected) return
  const summary = $('#summary')?.value ?? ''
  const draft = { summary, composers, describing, threadNotes }
  session.set(`draft:${selected}`, summary || composers.length || describing || threadNotes.length ? draft : null)
}

function restoreDraft() {
  const draft = session.get(`draft:${selected}`)
  $('#summary').value = draft?.summary ?? ''
  composers = draft?.composers ?? (draft?.composer ? [draft.composer] : [])
  describing = draft?.describing ?? null
  threadNotes = draft?.threadNotes ?? []
}

const prefs = {
  format: stored('format', 'split'),
  whitespace: stored('whitespace', false),
  compare: stored('compare', 'parent'),
  showSent: stored('showSent', true),
  showDismissed: stored('showDismissed', false),
  compareMessage: stored('compareMessage', false),
  uncommitted: { true: 'all', false: 'committed' }[stored('uncommitted', 'all')] ?? stored('uncommitted', 'all'),
}
if (prefs.format !== 'unified' && prefs.format !== 'split') prefs.format = 'split'

let state = { version: -1, rows: [] }
let selected = decodeURIComponent(location.hash.replace(/^#branch=/, '')) || ''
let current = null
let renderedKey = ''
let files = []
let comments = []
let sent = []
let jumps = []
let commentsTab = 'local'
let ghFilter = 'open'
let pendingJump = null
let composers = []
let threadNotes = []
const noteAt = id => threadNotes.find(n => n.id === id)
const composerAt = target => composers.find(c => !c.replyTo && sameTarget(c, target))
const composerFor = el => composers.find(c => boxKey(c) === el?.closest?.('.composer')?.dataset.box)
const lastBox = () => composers.findLast(c => !c.replyTo)
let shownHeavy = new Set()
let collapsed = new Set()
let expansions = new Map()
let previews = new Map()
let pending = new Map()

const api = (path, init) =>
  fetch(`${path}${path.includes('?') ? '&' : '?'}t=${encodeURIComponent(token)}`, init).then(res => {
    if (!res.ok) throw new Error(`${res.status}`)
    return res.json()
  })

const newId = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36)
const ensureIds = list => list.forEach(c => (c.id ??= newId()))

const stackRows = () => state.rows.filter(row => !row.isTrunk)
const selectedRow = () => state.rows.find(row => row.branch === selected)
const viewedKey = file => `viewed:${selected}:${file.path}:${file.hash}`
const isViewed = file => stored(viewedKey(file), false)
const cardOf = path => [...document.querySelectorAll('.file')].find(card => card.dataset.file === path)

function hash(text) {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (Math.imul(31, h) + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

function select(branch) {
  if (!branch || branch === selected) return
  selected = branch
  history.replaceState(null, '', `${location.search}#branch=${encodeURIComponent(branch)}`)
  shownHeavy = new Set()
  collapsed = new Set()
  expansions = new Map()
  descriptionOpen = false
  commitView = null
  versionView = null
  versionsOpen = false
  comments = stored(`comments:${branch}`, [])
  sent = stored(`sent:${branch}`, [])
  restoreDraft()
  renderStack()
  loadDiff(true)
  window.scrollTo(0, 0)
}

/* parsing */

function parseFiles(diff) {
  const generated = state.generated ? new RegExp(state.generated) : null
  return diff
    .split(/^(?=diff --git )/m)
    .filter(chunk => chunk.startsWith('diff --git '))
    .map(chunk => {
      const lines = chunk.replace(/\n$/, '').split('\n')
      const head = /^diff --git a\/(.*) b\/(.*)$/.exec(lines[0]) ?? []
      const file = { oldPath: head[1], newPath: head[2], status: 'modified', binary: false, hunks: [], added: 0, removed: 0 }
      let i = 1
      for (; i < lines.length && !lines[i].startsWith('@@'); i++) {
        const line = lines[i]
        if (line.startsWith('new file mode')) file.status = 'added'
        else if (line.startsWith('deleted file mode')) file.status = 'deleted'
        else if (line.startsWith('rename from ')) {
          file.oldPath = line.slice(12)
          file.status = 'renamed'
        } else if (line.startsWith('rename to ')) file.newPath = line.slice(10)
        else if (line.startsWith('Binary files') || line.startsWith('GIT binary patch')) file.binary = true
        else if (line.startsWith('--- ') && line !== '--- /dev/null') file.oldPath = line.slice(4).replace(/^a\//, '')
        else if (line.startsWith('+++ ') && line !== '+++ /dev/null') file.newPath = line.slice(4).replace(/^b\//, '')
      }
      let hunk
      for (; i < lines.length; i++) {
        const line = lines[i]
        const h = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/.exec(line)
        if (h) {
          hunk = {
            oldStart: +h[1],
            oldLines: h[2] === undefined ? 1 : +h[2],
            newStart: +h[3],
            newLines: h[4] === undefined ? 1 : +h[4],
            heading: h[5],
            lines: [],
          }
          file.hunks.push(hunk)
          continue
        }
        if (!hunk || line.startsWith('\\')) continue
        const type = line[0] === '+' ? 'add' : line[0] === '-' ? 'del' : 'ctx'
        if (type === 'add') file.added++
        if (type === 'del') file.removed++
        hunk.lines.push({ type, text: line.slice(1) })
      }
      file.path = file.status === 'deleted' ? file.oldPath : file.newPath
      file.hash = hash(chunk)
      file.isGenerated = generated?.test(file.path) ?? false
      file.isHeavy = file.isGenerated || file.added + file.removed > 1500 || chunk.length > 400_000
      file.language = LANGUAGES[file.path.split('.').pop()?.toLowerCase() ?? '']
      return file
    })
}

/* highlighting */

function splitHtmlLines(html) {
  const out = []
  const stack = []
  let line = ''
  const re = /(<span[^>]*>)|(<\/span>)|([^<]+)/g
  let m
  while ((m = re.exec(html))) {
    if (m[1]) {
      stack.push(m[1])
      line += m[1]
    } else if (m[2]) {
      stack.pop()
      line += m[2]
    } else {
      const parts = m[3].split('\n')
      line += parts[0]
      for (let i = 1; i < parts.length; i++) {
        out.push(line + '</span>'.repeat(stack.length))
        line = stack.join('') + parts[i]
      }
    }
  }
  out.push(line)
  return out
}

function highlight(texts, language) {
  if (!texts.length) return []
  try {
    if (language && hljs.getLanguage(language)) {
      const lines = splitHtmlLines(hljs.highlight(texts.join('\n'), { language, ignoreIllegals: true }).value)
      if (lines.length === texts.length) return lines
    }
  } catch {}
  return texts.map(esc)
}

function markHtml(html, ranges, kind) {
  if (!ranges?.length) return html
  const template = document.createElement('template')
  template.innerHTML = html
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  let offset = 0
  for (const node of nodes) {
    const start = offset
    const end = offset + node.data.length
    offset = end
    const hits = ranges.filter(([a, b]) => a < end && b > start)
    if (!hits.length) continue
    const fragment = document.createDocumentFragment()
    let pos = 0
    for (const [a, b] of hits) {
      const from = Math.max(a - start, 0)
      const to = Math.min(b - start, node.data.length)
      if (from > pos) fragment.append(node.data.slice(pos, from))
      const mark = document.createElement('span')
      mark.className = `word ${kind}`
      mark.textContent = node.data.slice(from, to)
      fragment.append(mark)
      pos = to
    }
    if (pos < node.data.length) fragment.append(node.data.slice(pos))
    node.replaceWith(fragment)
  }
  return template.innerHTML
}

function similarity(before, after) {
  if (before.length + after.length > 2000) return 0
  const parts = diffWordsWithSpace(before, after)
  let common = 0
  for (const part of parts) if (!part.added && !part.removed) common += part.value.trim().length
  return common / Math.max(before.trim().length, after.trim().length, 1)
}

function wordRanges(before, after) {
  const parts = diffWordsWithSpace(before, after)
  const oldRanges = []
  const newRanges = []
  let o = 0
  let n = 0
  for (const part of parts) {
    const length = part.value.length
    if (part.added) {
      if (part.value.trim()) newRanges.push([n, n + length])
      n += length
    } else if (part.removed) {
      if (part.value.trim()) oldRanges.push([o, o + length])
      o += length
    } else {
      o += length
      n += length
    }
  }
  return [oldRanges, newRanges]
}

function alignRun(dels, adds) {
  const rows = []
  let a = 0
  for (const del of dels) {
    let best = -1
    let score = 0.45
    if (dels.length * adds.length <= 2500) {
      for (let k = a; k < adds.length; k++) {
        const value = similarity(del.text, adds[k].text)
        if (value > score) {
          score = value
          best = k
        }
      }
    }
    if (best < 0) {
      rows.push([del, null])
      continue
    }
    while (a < best) rows.push([null, adds[a++]])
    rows.push([del, adds[a++]])
  }
  while (a < adds.length) rows.push([null, adds[a++]])
  return rows
}

function prepareLines(lines, language) {
  const oldSide = lines.filter(line => line.type !== 'add')
  const newSide = lines.filter(line => line.type !== 'del')
  highlight(oldSide.map(line => line.text), language).forEach((html, i) => (oldSide[i].html = html))
  highlight(newSide.map(line => line.text), language).forEach((html, i) => {
    if (newSide[i].type === 'add') newSide[i].html = html
  })
  for (let i = 0; i < lines.length; ) {
    if (lines[i].type !== 'del') {
      i++
      continue
    }
    const dels = []
    while (lines[i]?.type === 'del') dels.push(lines[i++])
    const adds = []
    while (lines[i]?.type === 'add') adds.push(lines[i++])
    const aligned = alignRun(dels, adds)
    dels[0].aligned = aligned
    for (const [del, add] of aligned) {
      if (!del || !add) continue
      const [oldRanges, newRanges] = wordRanges(del.text, add.text)
      del.html = markHtml(del.html, oldRanges, 'del')
      add.html = markHtml(add.html, newRanges, 'add')
    }
  }
  return lines
}

function numberLines(hunk) {
  let o = hunk.oldStart
  let n = hunk.newStart
  return hunk.lines.map(line => ({
    ...line,
    old: line.type === 'add' ? undefined : o++,
    new: line.type === 'del' ? undefined : n++,
  }))
}

function contextLines(text, from, to, offset) {
  const all = text.split('\n')
  if (all.at(-1) === '') all.pop()
  const out = []
  for (let n = from; n <= Math.min(to, all.length); n++) out.push({ type: 'ctx', text: all[n - 1] ?? '', old: n + offset, new: n })
  return out
}

/* rendering */

function targetOf(line) {
  return line.type === 'del' ? { side: 'old', line: line.old } : { side: 'new', line: line.new }
}

const sameTarget = (a, b) => !!a && !!b && a.path === b.path && a.side === b.side && a.line === b.line
const sameBox = (a, b) => sameTarget(a, b) && a.replyTo === b.replyTo

const covers = (range, path, target) =>
  !!range && range.path === path && range.side === target.side && (range.start ?? range.line) <= target.line && target.line <= range.line

const byPlace = (a, b) => a.path.localeCompare(b.path) || (a.line ?? 0) - (b.line ?? 0)
const isFile = c => c.kind === 'file'
const rangeLabel = c => (isFile(c) ? 'this file' : c.start && c.start !== c.line ? `lines ${c.start}–${c.line}` : `line ${c.line}`)

function lnCell(path, line, number, extra = '', column = 'new') {
  if (number === undefined) return `<td class="ln ${extra}"></td>`
  const target = targetOf(line)
  const commented = comments.some(c => c.kind !== 'thread' && covers(c, path, target))
  if (composers.some(c => !c.replyTo && covers(c, path, target))) extra += ' in-range'
  const isPending = column === 'new' && line.type !== 'del' && pending.get(path)?.has(line.new)
  return `<td class="ln ${extra}${commented ? ' commented' : ''}${isPending ? ' pending' : ''}"${isPending ? ' title="Uncommitted change"' : ''} data-path="${esc(path)}" data-side="${target.side}" data-line="${target.line}">${number}<button class="add-comment" tabindex="-1" title="Comment on this line">+</button></td>`
}

let renderedTargets = new Set()
const targetKey = t => (isFile(t) ? `${t.path}|file` : `${t.path}|${t.side}|${t.line}`)
const boxKey = t => (t.replyTo ? `${targetKey(t)}|${t.replyTo}` : targetKey(t))

function pendingCard(comment, index, note = '') {
  return `<div class="comment">${pendingMsg(comment, index, `<span>on ${rangeLabel(comment)}</span>${note}`)}</div>`
}

function pendingMsg(comment, index, extra = '') {
  return `<div class="msg"><div class="comment-head"><strong>You</strong><span class="badge">Pending</span>${comment.replyTo ? '<span>follow-up</span>' : ''}${extra}<span class="spacer"></span>
      <button class="btn invisible" data-send-now="${index}" title="Send just this comment to Claude now">Send now</button>
      <button class="btn invisible" data-edit="${index}">Edit</button>
      <button class="btn invisible" data-remove="${index}">Delete</button></div>
    <div class="comment-body">${bodyWithSuggestions(comment)}</div></div>`
}

function composerBox(composer) {
  const reply = !!composer.replyTo
  return `<div class="composer" data-box="${esc(boxKey(composer))}">
    <div class="editor"><pre class="mirror" aria-hidden="true">${mirrorHtml(composer.text ?? '', composer.path)}</pre><textarea placeholder="${reply ? 'Reply to Claude…' : `Leave a comment for Claude on ${rangeLabel(composer)}…`}">${esc(composer.text ?? '')}</textarea></div>
    <div class="actions">${composer.side === 'new' && !reply && !isFile(composer) ? '<button class="btn invisible" data-act="suggest" title="Suggest a replacement for the selected lines">± Suggest change</button>' : ''}<span class="muted hint">Esc to cancel</span>
      <button class="btn" data-act="cancel">Cancel</button>
      <button class="btn" data-act="send-now" title="Send just this comment to Claude now, without the rest of the review">Send to Claude now${SEND_KEY}</button>
      <button class="btn primary" data-act="save">${reply ? 'Add to review' : composer.existing ? 'Update comment' : 'Add comment'}${SAVE_KEY}</button></div>
    </div>`
}

function strandedComments(path, isRendered) {
  const stranded = comments
    .map((comment, index) => ({ comment, index }))
    .filter(({ comment }) => !comment.kind && comment.path === path && !isRendered(comment))
  const composerStranded = composers.filter(c => c.path === path && !isFile(c) && !isRendered(c))
  if (!stranded.length && !composerStranded.length) return ''
  let html = `<div class="stranded"><div class="stranded-head">Comments on lines that are no longer in this diff</div>`
  for (const { comment, index } of stranded) {
    if (composerAt(comment)) continue
    html += pendingCard(comment, index)
  }
  for (const box of composerStranded) html += composerBox(box)
  return `${html}</div>`
}

const openChanges = new Set()
const changeViews = new Map()
const changesKey = c => `${c.answer.from}..${c.answer.to}|${c.kind && !isFile(c) ? '' : c.path}|${prefs.whitespace ? 1 : 0}`

const hasAnswer = c => !!(c.answer?.status || c.answer?.from)
const sentClass = c => `comment sent${hasAnswer(c) ? ' answered' : ''}`
const shown = c => !c.dismissedAt || prefs.showDismissed
const refTag = c => (c.answer?.ref ? `<span class="ref">${esc(c.answer.ref)}</span>` : '')
const threadsOf = list => {
  const ids = new Set(list.map(c => c.id))
  const kids = new Map()
  const roots = []
  for (const c of list) {
    if (c.replyTo && ids.has(c.replyTo)) kids.set(c.replyTo, [...(kids.get(c.replyTo) ?? []), c])
    else roots.push(c)
  }
  const walk = c => [c, ...(kids.get(c.id) ?? []).flatMap(walk)]
  return roots.map(walk)
}
const refreshFollowUps = (list, pool = sent) => list.forEach(c => c.replyTo && Object.assign(c, followUpMeta(c.replyTo, pool)))
const clip = text => (text.length > 100 ? `${text.slice(0, 100)}…` : text)

function followUpMeta(parentId, pool = sent) {
  const parent = pool.find(c => c.id === parentId)
  return { parentRef: parent?.answer?.ref, context: parent ? clip((parent.answer?.text || parent.text).replace(/\s+/g, ' ')) : undefined }
}

function dismissButton(c, title = 'Dismiss') {
  const index = sent.indexOf(c)
  return c.dismissedAt
    ? `<button class="btn invisible" data-restore="${index}" title="Show this again">Restore</button>`
    : `<button class="btn invisible" data-dismiss="${index}" title="${title}">Dismiss</button>`
}

function sentThread(chain) {
  const root = chain[0]
  const leaf = chain.at(-1)
  const draft = comments.find(c => c.replyTo === leaf.id)
  const box = composers.find(c => c.replyTo === leaf.id)
  const outdated = !isFile(root) && codeAt(root) !== (root.code ?? '')
  const key = `${selected}|${root.id}`
  const unread = chain.some(isUnread)
  const folded = isFolded(chain, key)
  const msgs = chain
    .map(
      c => `<div class="msg"><div class="comment-head"${c === root ? ` data-act="fold-conversation" data-key="${esc(key)}" title="${folded ? 'Expand' : 'Collapse'}"` : ''}>${c === root ? ICONS.chevron : ''}${c === root && unread ? '<span class="unread-dot" title="New answer from Claude"></span>' : ''}<strong>You</strong>${refTag(c)}<span class="badge sent">Sent to Claude</span>${answerBadge(c)}${c === root && outdated ? '<span class="badge">Outdated</span>' : ''}${c === root && root.dismissedAt ? '<span class="badge">Dismissed</span>' : ''}<span>${esc(timeAgo(c.sentAt))}</span><span class="spacer"></span>${c === root ? readButton(key, unread) + dismissButton(c, chain.length > 1 ? 'Dismiss this conversation' : 'Dismiss') : ''}</div>
        <div class="comment-body">${bodyWithSuggestions(c)}</div>${answerBlock(c)}</div>`,
    )
    .join('')
  const pendingFollowUp = draft && !box ? pendingMsg(draft, comments.indexOf(draft)) : ''
  const field = draft || box || root.dismissedAt ? '' : `<div class="reply-field"><input readonly data-reply-field="${sent.indexOf(leaf)}" placeholder="Reply to Claude…"></div>`
  return `<div class="${sentClass(root)} thread${chain.some(hasAnswer) || draft || box ? ' answered' : ''}${unread ? ' unread' : ''}${folded ? ' folded' : ''}" data-read-key="${esc(key)}">${msgs}${pendingFollowUp}${box ? composerBox(box) : field}</div>`
}

function answerBadge(c) {
  const status = c.answer?.status
  return status ? `<span class="badge answered">${status === 'fixed' ? 'Addressed' : 'Reply'}</span>` : ''
}

const closedChanges = new Set()

function changesHtml(diff) {
  const list = parseFiles(diff)
  if (!list.length) return '<div class="placeholder">No file changes.</div>'
  return list
    .slice(0, 20)
    .map(file => {
      const head = `<details class="changes-block" data-changes-file="${esc(file.path)}" open><summary class="changes-file">${ICONS.chevron}<span class="path">${pathHtml(file.path)}</span><span class="stat"><span class="add">+${file.added}</span> <span class="del">−${file.removed}</span></span></summary>`
      if (file.binary) return `${head}<div class="placeholder">Binary file not shown</div></details>`
      if (file.isHeavy) return `${head}<div class="placeholder">Large diff not shown</div></details>`
      const rows = file.hunks
        .map(
          hunk =>
            hunkRow(false, [], `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@ ${hunk.heading}`) +
            prepareLines(numberLines(hunk), file.language)
              .map(line => `<tr class="${line.type}"><td class="ln">${line.old ?? ''}</td><td class="ln">${line.new ?? ''}</td><td class="code">${line.html ?? ''}</td></tr>`)
              .join(''),
        )
        .join('')
      return `${head}<table class="diff unified"><colgroup><col class="num"><col class="num"><col></colgroup><tbody>${rows}</tbody></table></details>`
    })
    .join('')
}

function answerBlock(c) {
  const a = c.answer
  if (!a) return ''
  const id = String(c.id)
  const open = openChanges.has(id)
  const images = (a.images ?? [])
    .map(path => {
      const src = esc(`/image?path=${encodeURIComponent(path)}&t=${encodeURIComponent(token)}`)
      return `<a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="Screenshot from Claude" title="${esc(path)}"></a>`
    })
    .join('')
  return `${a.text ? `<div class="claude-reply"><strong>Claude</strong><div>${esc(a.text)}</div>${images && `<div class="reply-images">${images}</div>`}</div>` : ''}${
    a.from && a.to
      ? `<div class="changes${open ? ' open' : ''}"><button class="changes-toggle" data-changes="${esc(id)}">${ICONS.chevron}Changes</button>${
          open ? `<div class="changes-body">${changeViews.get(changesKey(c)) ?? '<div class="placeholder">Loading…</div>'}</div>` : ''
        }</div>`
      : ''
  }`
}

function refreshAnswer(comment) {
  if (comment.kind === 'description') renderDescriptionThreads()
  else if (comment.kind !== 'summary') rerenderFile(comment.path)
}

async function toggleChanges(id) {
  const comment = sent.find(c => String(c.id) === id)
  if (!comment?.answer?.from || !comment.answer.to) return
  if (!openChanges.delete(id)) openChanges.add(id)
  refreshAnswer(comment)
  const key = changesKey(comment)
  if (!openChanges.has(id) || changeViews.has(key)) return
  const params = new URLSearchParams({ from: comment.answer.from, to: comment.answer.to, ws: prefs.whitespace ? '1' : '0' })
  if (!comment.kind || isFile(comment)) params.set('path', comment.path)
  const result = await api(`/changes?${params}`).catch(() => ({ error: 'unreachable' }))
  changeViews.set(key, result.error ? '<div class="placeholder">These changes are no longer available.</div>' : changesHtml(result.diff ?? ''))
  refreshAnswer(comment)
}

function applyReplies() {
  const replies = state.replies ?? {}
  let changed = false
  for (const row of stackRows()) {
    const list = row.branch === selected ? sent : stored(`sent:${row.branch}`, [])
    let dirty = false
    for (const c of list) {
      const next = c.id === undefined ? undefined : replies[String(c.id)]
      if (next && JSON.stringify(next) !== JSON.stringify(c.answer)) {
        c.answer = next
        c.answeredAt = Date.now()
        dirty = true
      }
    }
    if (dirty) store(`sent:${row.branch}`, list)
    changed ||= dirty
  }
  return changed
}

const threadList = () => selectedRow()?.pr?.threads ?? []
const openResolved = new Set()
const threadErrors = new Map()
// your own GitHub comments being edited: comment id → text
const editingComments = new Map()
let renderedThreads = new Set()
const threadLine = t => t.line ?? t.originalLine ?? 1
const isPlaced = t => !t.file && !t.outdated && !!t.line

function threadCard(thread) {
  const first = thread.comments[0]
  const inReview = comments.some(c => c.thread?.id === thread.id)
  const wasSent = sent.some(c => c.thread?.id === thread.id)
  const answered = sent.findLast(c => c.thread?.id === thread.id && c.answer)
  const shown = !thread.resolved || openResolved.has(thread.id)
  const error = threadErrors.get(thread.id)
  const id = `data-thread="${esc(thread.id)}"`
  const buttons = thread.resolved
    ? `<button class="btn invisible" data-thread-act="toggle" ${id}>${shown ? 'Hide' : 'Show'}</button>` +
      (thread.canToggle ? `<button class="btn invisible" data-thread-act="resolve" ${id}>Unresolve</button>` : '')
    : (inReview
        ? `<button class="btn invisible" data-thread-act="remove" ${id} title="Take this thread out of the pending review">Remove from review</button><button class="btn invisible" data-thread-act="add" ${id}>Edit note</button>`
        : `<button class="btn invisible" data-thread-act="add" ${id} title="Add this thread to the pending review">Add to review</button>`) +
      `<button class="btn invisible" data-thread-act="fix" ${id} title="Send just this thread to Claude to fix and resolve now">Fix now</button>` +
      (thread.canToggle ? `<button class="btn invisible" data-thread-act="resolve" ${id}>Resolve</button>` : '')
  const editButton = c =>
    c.canEdit && c.id && !editingComments.has(c.id) ? `<button class="btn invisible" data-thread-act="edit-comment" ${id} data-comment="${esc(c.id)}" title="Edit your comment on GitHub">Edit</button>` : ''
  const replies = thread.comments.map((c, i) => ({
    at: Date.parse(c.createdAt),
    html: `<div class="gh-comment">${
      i ? `<div class="gh-reply-head">${avatar({ avatarUrl: c.avatar })}<strong>${esc(c.author)}</strong><span>${esc(timeAgo(Date.parse(c.createdAt)))}</span><span class="spacer"></span>${editButton(c)}</div>` : ''
    }${
      editingComments.has(c.id)
        ? `<div class="composer gh-edit"><textarea data-edit-comment="${esc(c.id)}">${esc(editingComments.get(c.id))}</textarea><div class="actions"><span class="muted hint">Esc to cancel</span><button class="btn" data-thread-act="cancel-edit" ${id} data-comment="${esc(c.id)}">Cancel</button><button class="btn primary" data-thread-act="save-edit" ${id} data-comment="${esc(c.id)}">Update on GitHub${SAVE_KEY}</button></div></div>`
        : `<div class="markdown">${suggestionsHtml(cleanHtml(c.bodyHtml), thread.path)}</div>`
    }</div>`,
  }))
  // the opening comment stays first; the rest in the order they were written
  const history = [replies[0], ...[...replies.slice(1), ...localNotes(thread)].sort((a, b) => (a.at || 0) - (b.at || 0))]
    .filter(Boolean)
    .map(entry => entry.html)
    .join('')
  return `<div class="comment gh${thread.resolved ? ' resolved' : ''}" ${id}>
    <div class="comment-head">${avatar({ avatarUrl: first?.avatar })}<strong>${esc(first?.author ?? '')}</strong>${ghBadge(first?.url)}${
      thread.outdated ? '<span class="badge">Outdated</span>' : ''
    }${thread.resolved ? '<span class="badge sent">Resolved</span>' : ''}${!thread.resolved && wasSent && !inReview ? '<span class="badge sent">Sent to Claude</span>' : ''}${answered ? answerBadge(answered) : ''}${
      inReview ? '<span class="badge pending">In review</span>' : ''
    }<span>${esc(timeAgo(Date.parse(first?.createdAt)))}</span><span>on ${rangeLabel({ kind: thread.file ? 'file' : undefined, start: thread.start, line: threadLine(thread) })}</span><span class="spacer"></span><span class="head-actions">${editButton(first ?? {})}${buttons}</span></div>
    ${shown ? `<div class="gh-thread">${history}</div>` : ''}
    ${answered ? answerBlock(answered) : ''}
    ${noteBox(thread, inReview)}
    ${error ? `<div class="thread-error">${esc(error)}</div>` : ''}</div>`
}

function localNotes(thread) {
  return sent
    .filter(c => c.thread?.id === thread.id && c.note)
    .map(c => ({
      at: c.sentAt,
      html: `<div class="gh-comment local-note"><div class="gh-reply-head"><strong>You</strong><span class="badge local" title="Only Claude saw this, it is not on GitHub">Only sent to Claude</span><span>${esc(timeAgo(c.sentAt))}</span></div><div class="markdown">${esc(c.note)}</div></div>`,
    }))
}

function suggestionsHtml(html, path) {
  if (!html.includes('js-suggested-changes-blob')) return html
  const template = document.createElement('template')
  template.innerHTML = html
  const language = LANGUAGES[path.split('.').pop()?.toLowerCase() ?? '']
  for (const blob of template.content.querySelectorAll('.js-suggested-changes-blob')) {
    const rows = [...blob.querySelectorAll('tr')].map(tr => {
      const code = tr.querySelector('.blob-code-inner')
      return { del: !!code?.classList.contains('blob-code-deletion'), num: tr.querySelector('[data-line-number]')?.getAttribute('data-line-number') ?? '', text: code?.textContent ?? '' }
    })
    const box = document.createElement('div')
    box.className = 'suggestion'
    box.innerHTML = suggestionTable(rows.filter(r => r.del), rows.filter(r => !r.del), language)
    blob.replaceWith(box)
  }
  return template.innerHTML
}

function suggestionTable(del, add, language) {
  const lines = [...highlight(del.map(r => r.text), language), ...highlight(add.map(r => r.text), language)]
  const body = [...del, ...add]
    .map((r, i) => `<tr class="${r.del ? 'sg-del' : 'sg-add'}"><td class="sg-num">${esc(r.num)}</td><td class="sg-sign">${r.del ? '−' : '+'}</td><td class="sg-code">${lines[i]}</td></tr>`)
    .join('')
  return `<div class="suggestion-head">Suggested change</div><table><tbody>${body}</tbody></table>`
}

function bodyWithSuggestions(c) {
  if (!c.code || !c.text.includes('```suggestion')) return esc(c.text)
  const first = c.start ?? c.line
  const language = LANGUAGES[c.path.split('.').pop()?.toLowerCase() ?? '']
  const old = c.code.split('\n').map((text, i) => ({ del: true, num: String(first + i), text }))
  return c.text
    .split(/\n?```suggestion\n([\s\S]*?)\n?```\n?/)
    .map((part, i) =>
      i % 2
        ? `<div class="suggestion">${suggestionTable(old, part.split('\n').map((text, k) => ({ del: false, num: String(first + k), text })), language)}</div>`
        : esc(part),
    )
    .join('')
}

function noteBox(thread, inReview) {
  const note = noteAt(thread.id)
  const saved = comments.find(c => c.thread?.id === thread.id)?.note
  if (!note) {
    if (saved && !thread.resolved) return `<div class="comment-body"><strong>You:</strong> ${esc(saved)}</div>`
    return thread.resolved ? '' : `<div class="reply-field"><input readonly data-note-field="${esc(thread.id)}" placeholder="Reply on GitHub or write guidance for Claude…"></div>`
  }
  const id = `data-thread="${esc(thread.id)}"`
  return `<div class="composer thread-note" ${id}>
    <textarea placeholder="Reply on GitHub or add guidance for Claude (optional)…">${esc(note.text)}</textarea>
    <div class="actions"><span class="muted hint">Esc to cancel</span>
      <button class="btn" data-thread-act="note-cancel" ${id}>Cancel</button>
      <button class="btn" data-thread-act="note-reply" ${id} title="Post this text as a reply on GitHub">Reply on GitHub</button>
      <button class="btn" data-thread-act="note-fix" ${id} title="Send just this thread to Claude to fix and resolve now">Fix now${SEND_KEY}</button>
      <button class="btn primary" data-thread-act="note-add" ${id}>${inReview ? 'Update' : 'Add to review'}${SAVE_KEY}</button></div>
    </div>`
}

function strandedThreads(path, isRendered, openOnly = false) {
  const stranded = threadList().filter(t => !t.file && t.path === path && !isRendered(t) && !(openOnly && t.resolved))
  if (!stranded.length) return ''
  return `<div class="stranded"><div class="stranded-head">GitHub threads on lines that are not in this diff</div>${stranded.map(threadCard).join('')}</div>`
}

function threadRows(path, targets, colspan) {
  let html = ''
  const row = (content, side) =>
    colspan === 4
      ? side === 'old'
        ? `<tr class="thread"><td colspan="2">${content}</td><td colspan="2" class="thread-gap"></td></tr>`
        : `<tr class="thread"><td colspan="2" class="thread-gap"></td><td colspan="2">${content}</td></tr>`
      : `<tr class="thread"><td colspan="${colspan}">${content}</td></tr>`
  for (const target of targets) {
    const at = { path, ...target }
    renderedTargets.add(targetKey(at))
    for (const thread of threadList().filter(t => isPlaced(t) && t.path === path && t.side === at.side && t.line === at.line)) {
      renderedThreads.add(thread.id)
      html += row(threadCard(thread), target.side)
    }
    for (const comment of comments.filter(c => c.kind !== 'thread' && sameTarget(c, at))) {
      if (comment.replyTo ? sent.some(c => c.id === comment.replyTo) : composerAt(at)) continue
      html += row(pendingCard(comment, comments.indexOf(comment)), target.side)
    }
    for (const chain of threadsOf(sent.filter(c => c.kind !== 'thread' && sameTarget(c, at)))) {
      if (!shown(chain[0])) continue
      if (prefs.showSent || comments.some(c => c.replyTo === chain.at(-1).id) || composers.some(c => c.replyTo === chain.at(-1).id)) html += row(sentThread(chain), target.side)
    }
    const box = composerAt(at)
    if (box) html += row(composerBox(box), target.side)
  }
  return html
}

const isHalf = file => prefs.format === 'split' && (file.status === 'added' || file.status === 'deleted')

function lineRows(file, lines, split) {
  let html = ''
  if (isHalf(file)) {
    for (const line of lines) {
      html += `<tr class="${line.type}">${lnCell(file.path, line, line.new ?? line.old, '', line.new === undefined ? 'old' : 'new')}<td class="code">${line.html ?? ''}</td></tr>`
      html += threadRows(file.path, [targetOf(line)], 2)
    }
    return html
  }
  if (!split) {
    for (const line of lines) {
      html += `<tr class="${line.type}">${lnCell(file.path, line, line.old, '', 'old')}${lnCell(file.path, line, line.new)}<td class="code">${line.html ?? ''}</td></tr>`
      html += threadRows(file.path, [targetOf(line)], 3)
    }
    return html
  }
  for (let i = 0; i < lines.length; ) {
    const line = lines[i]
    if (line.type === 'ctx') {
      html += `<tr>${lnCell(file.path, line, line.old, '', 'old')}<td class="code old">${line.html}</td>${lnCell(file.path, line, line.new)}<td class="code">${line.html}</td></tr>`
      html += threadRows(file.path, [targetOf(line)], 4)
      i++
      continue
    }
    const dels = []
    while (lines[i]?.type === 'del') dels.push(lines[i++])
    const adds = []
    while (lines[i]?.type === 'add') adds.push(lines[i++])
    const aligned = dels[0]?.aligned ?? adds.map(add => [null, add])
    for (const [del, add] of aligned) {
      const left = del
        ? `${lnCell(file.path, del, del.old, 'del', 'old')}<td class="code old del">${del.html}</td>`
        : '<td class="ln empty"></td><td class="code old empty"></td>'
      const right = add
        ? `${lnCell(file.path, add, add.new, 'add')}<td class="code add">${add.html}</td>`
        : '<td class="ln empty"></td><td class="code empty"></td>'
      html += `<tr>${left}${right}</tr>`
      html += threadRows(file.path, [del && targetOf(del), add && targetOf(add)].filter(Boolean), 4)
    }
  }
  return html
}

const EXPAND_STEP = 20

function hunkRow(split, buttons, label, half = false) {
  const numbers = split || half ? 1 : 2
  const expandCell = buttons.length
    ? `<td class="expand" colspan="${numbers}">${buttons.map(b => `<button type="button" data-expand="${b.key}" title="${esc(b.title)}" aria-label="${esc(b.title)}">${b.icon}</button>`).join('')}</td>`
    : `<td colspan="${numbers}"></td>`
  return `<tr class="hunk">${expandCell}<td class="heading" colspan="${split ? 3 : 1}">${esc(label)}</td></tr>`
}

function fileComments(path, openOnly = false) {
  const at = { path, kind: 'file' }
  let html = ''
  for (const thread of threadList().filter(t => t.file && t.path === path && !(openOnly && t.resolved))) {
    renderedThreads.add(thread.id)
    html += threadCard(thread)
  }
  for (const comment of comments.filter(c => isFile(c) && c.path === path)) {
    if (comment.replyTo ? sent.some(c => c.id === comment.replyTo) : composerAt(at)) continue
    html += pendingCard(comment, comments.indexOf(comment))
  }
  for (const chain of threadsOf(sent.filter(c => isFile(c) && c.path === path))) {
    if (!shown(chain[0])) continue
    if (prefs.showSent || comments.some(c => c.replyTo === chain.at(-1).id) || composers.some(c => c.replyTo === chain.at(-1).id)) html += sentThread(chain)
  }
  const box = composerAt(at)
  if (box?.existing) html += composerBox(box)
  return html ? `<div class="file-comments">${html}</div>` : ''
}

function fileOverlay(path) {
  const box = composerAt({ path, kind: 'file' })
  return box && !box.existing ? `<div class="file-composer">${composerBox(box)}</div>` : ''
}

function fileBody(file) {
  renderedTargets = new Set()
  renderedThreads = new Set()
  const top = fileComments(file.path)
  const body = fileBodyInner(file)
  return top + strandedComments(file.path, c => renderedTargets.has(targetKey(c))) + strandedThreads(file.path, t => renderedThreads.has(t.id)) + body
}

function svgPreview(file) {
  const shot = previews.get(file.path)
  if (!shot) {
    previews.set(file.path, {})
    loadPreview(file)
    return ''
  }
  const pane = (label, text) =>
    text === undefined ? '' : `<figure><figcaption>${label}</figcaption><img alt="${label}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}"></figure>`
  const html = pane('Before', shot.old) + pane('After', shot.new)
  return html ? `<div class="svg-preview">${html}</div>` : ''
}

async function loadPreview(file) {
  const map = previews
  const read = params => api(`/file?${new URLSearchParams(params)}`).then(r => r.text).catch(() => undefined)
  const [old, now] = await Promise.all([
    file.status === 'added' ? undefined : read({ branch: selected, path: file.oldPath ?? file.path, ref: current?.mode === 'uncommitted' ? 'HEAD' : (current?.base ?? '') }),
    file.status === 'deleted' ? undefined : read({ branch: selected, path: file.path, worktree: current?.includeWorktree ? '1' : '0' }),
  ])
  if (previews !== map) return
  previews.set(file.path, { old, new: now })
  if (old !== undefined || now !== undefined) rerenderFile(file.path)
}

function fileBodyInner(file) {
  if (file.binary) return '<div class="placeholder">Binary file not shown</div>'
  if (file.isHeavy && !shownHeavy.has(file.path)) {
    return `<div class="placeholder">${file.isGenerated ? 'Generated file' : 'Large diff'} not rendered by default.
      <button class="btn" data-show="${esc(file.path)}">Load diff</button></div>`
  }
  const preview = /\.svg$/i.test(file.path) ? svgPreview(file) : ''
  if (!file.hunks.length) {
    return preview || `<div class="placeholder">${file.status === 'renamed' ? 'File renamed without changes' : 'No content changes'}</div>`
  }
  const split = prefs.format === 'split' && file.status !== 'added' && file.status !== 'deleted'
  const expanded = expansions.get(file.path) ?? { gaps: new Map(), end: 0 }
  const hasText = expanded.text !== undefined
  const canExpand = file.status !== 'added' && file.status !== 'deleted'
  const lines = n => `${n} line${n === 1 ? '' : 's'}`
  const context = (from, to) => lineRows(file, prepareLines(contextLines(expanded.text, from, to, offset), file.language), split)
  let rows = ''
  let previousEnd = 1
  let offset = 0
  file.hunks.forEach((hunk, k) => {
    const gapFrom = previousEnd
    const gapTo = hunk.newStart - 1
    const gap = gapTo - gapFrom + 1
    offset = hunk.oldStart - hunk.newStart
    const label = `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@ ${hunk.heading}`
    if (canExpand && gap > 0) {
      const reveal = expanded.all ? { top: Infinity, bottom: 0 } : (expanded.gaps.get(k) ?? { top: 0, bottom: 0 })
      const top = hasText ? Math.min(reveal.top, gap) : 0
      const bottom = hasText ? Math.min(reveal.bottom, gap - top) : 0
      const hidden = gap - top - bottom
      if (top) rows += context(gapFrom, gapFrom + top - 1)
      if (hidden) {
        const buttons =
          hidden > EXPAND_STEP
            ? [
                ...(k ? [{ key: `${k}:down`, icon: ICONS.down, title: `Expand ${EXPAND_STEP} lines down` }] : []),
                { key: `${k}:up`, icon: ICONS.foldUp, title: `Expand ${EXPAND_STEP} lines up` },
              ]
            : [{ key: `${k}:all`, icon: ICONS.unfold, title: `Expand ${lines(hidden)}` }]
        rows += hunkRow(split, buttons, label, isHalf(file))
      }
      if (bottom) rows += context(gapTo - bottom + 1, gapTo)
    } else {
      rows += hunkRow(split, [], label, isHalf(file))
    }
    rows += lineRows(file, prepareLines(numberLines(hunk), file.language), split)
    previousEnd = hunk.newStart + hunk.newLines
    offset = hunk.oldStart + hunk.oldLines - previousEnd
  })
  if (canExpand) {
    const rest = hasText ? contextLines(expanded.text, previousEnd, Infinity, offset) : null
    const end = expanded.all ? Infinity : expanded.end
    if (rest && end) rows += lineRows(file, prepareLines(rest.slice(0, end), file.language), split)
    const hidden = rest ? Math.max(0, rest.length - end) : 0
    if (!rest || hidden) {
      const button =
        !rest || hidden > EXPAND_STEP
          ? { key: 'end', icon: ICONS.down, title: `Expand ${EXPAND_STEP} lines down` }
          : { key: 'end:all', icon: ICONS.unfold, title: `Expand ${lines(hidden)}` }
      rows += hunkRow(split, [button], rest ? `${hidden} more line${hidden === 1 ? '' : 's'}` : '')
    }
  }
  const cols = split
    ? '<col class="num"><col><col class="num"><col>'
    : isHalf(file)
      ? '<col class="num"><col>'
      : '<col class="num"><col class="num"><col>'
  return `${preview}<table class="diff ${split ? 'split' : 'unified'}"><colgroup>${cols}</colgroup><tbody>${rows}</tbody></table>`
}

function bars(file) {
  const total = file.added + file.removed
  const filled = total ? Math.min(5, Math.max(1, Math.round(Math.log2(total + 1)))) : 0
  const adds = total ? Math.round((filled * file.added) / total) : 0
  return `<span class="bars">${Array.from({ length: 5 }, (_, i) => `<i class="${i < adds ? 'add' : i < filled ? 'del' : ''}"></i>`).join('')}</span>`
}

function pathHtml(path) {
  const at = path.lastIndexOf('/')
  return at < 0 ? esc(path) : `<span class="dir">${esc(path.slice(0, at + 1))}</span>${esc(path.slice(at + 1))}`
}

function isCollapsed(file) {
  if (collapsed.has(file.path)) return true
  return isViewed(file) && !collapsed.has(`open:${file.path}`)
}

function fileCard(file) {
  const viewed = isViewed(file)
  const closed = isCollapsed(file)
  const status = { added: 'Added', deleted: 'Deleted', renamed: 'Renamed' }[file.status]
  const name = file.status === 'renamed' ? `${pathHtml(file.oldPath)} → ${pathHtml(file.newPath)}` : pathHtml(file.path)
  const count = comments.filter(c => c.path === file.path).length
  const openThreadCount = threadList().filter(t => t.path === file.path && !t.resolved).length
  const side = isHalf(file) ? (file.status === 'added' ? ' half new-side' : ' half old-side') : ''
  return `<section class="file${closed ? ' collapsed' : ''}${side}" data-file="${esc(file.path)}">
    <div class="file-head">
      <button class="btn icon invisible" data-collapse="${esc(file.path)}" title="${closed ? 'Expand' : 'Collapse'} file">${ICONS.chevron}</button>
      <span class="path" title="${esc(file.path)}">${name}</span>
      <button class="btn icon invisible" data-copy="${esc(file.path)}" title="Copy path">${ICONS.copy}</button>
      ${file.hunks.length && !file.binary && file.status !== 'added' && file.status !== 'deleted' && !expansions.get(file.path)?.all ? `<button class="btn icon invisible" data-expand="all" title="Expand all lines">${ICONS.unfold}</button>` : ''}
      ${status ? `<span class="badge">${status}</span>` : ''}
      <span class="spacer"></span>
      <span class="stat"><span class="add">+${file.added}</span> <span class="del">−${file.removed}</span>${bars(file)}</span>
      ${pending.has(file.path) ? '<span class="badge pending" title="Has uncommitted changes">Uncommitted</span>' : ''}
      ${openThreadCount ? `<span class="badge gh" title="Unresolved GitHub review threads">${openThreadCount} open thread${openThreadCount === 1 ? '' : 's'}</span>` : ''}
      ${count ? `<span class="badge pending">${count} comment${count === 1 ? '' : 's'}</span>` : ''}
      <button class="btn icon invisible" data-file-comment="${esc(file.path)}" title="Comment on this file">${ICONS.comment}</button>
      <label class="viewed-toggle"><input type="checkbox" data-viewed="${esc(file.path)}" ${viewed ? 'checked' : ''}>Viewed</label>
    </div>
    ${closed ? '' : fileOverlay(file.path)}
    <div class="file-body">${closed ? '' : fileBody(file)}</div>
  </section>`
}

const PUSH_TIP = { ahead: 'Local commits not on GitHub yet', rewritten: 'Rebased locally, needs a force push' }
const PR_DOT = { OPEN: 'Green dot: open PR', MERGED: 'Purple dot: merged PR', CLOSED: 'Red dot: closed PR' }

function laneTip(row) {
  const pr = row.pr
  return [
    row.isTrunk ? 'Trunk' : pr ? (pr.isDraft ? 'Grey dot: draft PR' : (PR_DOT[pr.state] ?? `PR ${pr.state.toLowerCase()}`)) : 'Hollow dot: no PR yet',
    row.isCurrent ? 'Ring around the dot: the checked-out branch' : '',
    row.needsRestack ? "Dotted line: not based on its parent's latest commit" : '',
  ].filter(Boolean).join('\n')
}

function renderStack() {
  $('#stack-source').textContent = state.untracked ? '' : state.source === 'gh-stack' ? '· GitHub stack' : '· Graphite'
  $('#stack').innerHTML = state.rows
    .map(row => {
      const pr = row.pr
      const stat = row.diff
        ? `<span class="stat" title="Lines added and removed against the parent branch"><span class="add">+${row.diff.added}</span> <span class="del">−${row.diff.removed}</span></span>`
        : ''
      const title = pr
        ? `<span class="num">#${pr.number}</span><span class="title">${esc(pr.title)}</span>`
        : row.title
          ? `<span class="title">${esc(row.title)}</span>`
          : `<span class="title ${row.isTrunk ? '' : 'branch'}">${esc(row.branch)}</span>`
      const classes = ['row', row.isTrunk ? 'trunk' : '', row.branch === selected ? 'selected' : ''].join(' ')
      return `<div class="${classes}" data-branch="${esc(row.branch)}" title="${esc(row.branch)}">${row.lane.replace('>', `><title>${esc(laneTip(row))}</title>`)}${title}${
        row.needsRestack ? `<span class="restack" title="Needs a restack: not based on its parent's latest commit">↻</span>` : ''
      }${row.dirty ? '<span class="restack" title="Uncommitted changes in the working tree">●</span>' : ''}${
        row.push ? `<span class="restack" title="${PUSH_TIP[row.push]}">${row.push === 'ahead' ? '↑' : '⇅'}</span>` : ''
      }${stat}</div>`
    })
    .join('')
}

function renderSidebar() {
  const viewedCount = files.filter(isViewed).length
  $('#files-progress').textContent = files.length ? `${viewedCount} / ${files.length} viewed` : ''
  $('#files-section').hidden = !files.length
  $('#files').innerHTML = files
    .map(file => {
      const at = file.path.lastIndexOf('/')
      const viewed = isViewed(file)
      return `<div class="file-item${viewed ? ' viewed' : ''}${file.path === fileInView ? ' in-view' : ''}" data-goto="${esc(file.path)}" title="${esc(file.path)}">
        <span class="check">${viewed ? '✓' : pending.has(file.path) ? '<i class="dot" title="Uncommitted changes"></i>' : ''}</span>
        <span class="name"><span>${at < 0 ? '' : `<span class="muted">${esc(file.path.slice(0, at + 1))}</span>`}${esc(file.path.slice(at + 1))}</span></span>
        <span class="stat"><span class="add">+${file.added}</span> <span class="del">−${file.removed}</span></span></div>`
    })
    .join('')
  const commits = current?.commits ?? []
  $('#commits-section').hidden = !commits.length
  $('#commits').innerHTML = commits
    .map(
      c =>
        `<div class="commit${c.full === commitView ? ' active' : ''}" data-commit="${esc(c.full ?? '')}" title="${esc(`${c.subject}\n${c.author}, ${timeAgo(c.when)}\nClick to see this commit on its own`)}"><code>${esc(c.sha)}</code><span>${esc(c.subject)}</span></div>`,
    )
    .join('')
  const versions = current?.versions ?? []
  $('#versions-section').hidden = versions.length < 2
  $('#versions').innerHTML = versions
    .toReversed()
    .map(
      v =>
        `<div class="commit${versionView?.to === v.number ? ' active' : ''}" data-version="${v.number}" title="${esc(`${KIND_TIPS[v.kind] ?? v.kind}\n${v.sha.slice(0, 8)}: click to see what changed in this version`)}"><code>v${v.number}</code><span>${esc(versionDate(v))}</span><span class="muted">${esc(kindLabel(v))}</span></div>`,
    )
    .join('')
}

const KIND_LABELS = { commit: 'new commit', amend: 'amended', rebase: 'restacked', branch: 'created' }
const KIND_TIPS = {
  commit: 'A commit was added to the branch',
  amend: 'The commit was changed in place (git commit --amend)',
  rebase: 'The branch was moved onto a newer parent (restack or rebase)',
  branch: 'The branch was created',
}
const kindLabel = v => KIND_LABELS[v.kind] ?? v.kind
const versionDate = v => new Date(v.time * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/* versions */

let versionView = null
const versionDiffs = new Map()

function showVersion(to, from = to - 1) {
  versionView = { from, to }
  commitView = null
  const latest = current?.versions?.at(-1)?.number
  renderSidebar()
  renderHeader()
  renderCommit()
  window.scrollTo(0, 0)
}

let versionsOpen = false

function versionPicker() {
  if (current?.mode === 'uncommitted') return ''
  const versions = current?.versions ?? []
  const latest = versions.at(-1)?.number
  const view = versionView ?? { from: prefs.compare === 'trunk' ? -1 : 0, to: latest }
  const to = versions.find(v => v.number === view.to)
  const from = versions.find(v => v.number === view.from)
  const trunk = esc(state.trunk ?? 'trunk')
  const label = versionView ? (from ? `v${from.number} → v${to.number}` : `v${to.number} vs parent`) : view.from < 0 ? `vs ${trunk}` : 'vs parent'
  const fromRadio = (value, title, disabled) =>
    `<label class="from"><input type="radio" name="version-from" data-version-pick="from" value="${value}" title="${title}"${view.from === value ? ' checked' : ''}${disabled ? ' disabled' : ''}></label>`
  return `<span class="version-menu">
      <button class="btn" data-act="versions" aria-expanded="${versionsOpen}" title="What to compare: the parent branch, ${trunk}, or earlier versions of this branch">${label} ▾</button>
      ${
        versionsOpen
          ? `<div class="version-popover"><div class="version-hint"><span class="muted">Compare from on the left, to on the right</span><button class="btn small" data-act="versions-reset" title="Back to the parent branch and the latest version"${!versionView && prefs.compare !== 'trunk' ? ' disabled' : ''}>Reset</button></div><div class="version-picker">
      <div class="version-row">${fromRadio(-1, `Compare with ${trunk}`, view.to !== latest)}<span class="to"></span><span class="version-label">${trunk}</span></div>
      <div class="version-row">${fromRadio(0, 'Compare with the parent branch')}<span class="to"></span><span class="version-label">Parent branch</span></div>
      ${versions
        .map(
          v => `<div class="version-row${v.number === view.to ? ' current' : ''}">
        ${fromRadio(v.number, `Compare from v${v.number}`, v.number >= view.to)}
        <label class="to"><input type="radio" name="version-to" data-version-pick="to" value="${v.number}" title="Compare to v${v.number}"${v.number === view.to ? ' checked' : ''}${v.number <= view.from ? ' disabled' : ''}></label>
        <span class="version-label"><span>v${v.number} <code>${esc(v.sha.slice(0, 7))}</code>${v.number === latest ? ' <span class="badge">Latest</span>' : ''}</span>
          <span class="muted" title="${esc(KIND_TIPS[v.kind] ?? '')}">${esc(versionDate(v))} · ${esc(kindLabel(v))}</span></span></div>`,
        )
        .join('')}
    </div></div>`
          : ''
      }
    </span>`
}

function pickVersions(from, to) {
  const latest = current?.versions?.at(-1)?.number
  if (from > 0 || (to && to !== latest)) return showVersion(to, Math.max(from, 0))
  versionView = null
  const compare = from < 0 ? 'trunk' : 'parent'
  if (prefs.compare !== compare) return setPref('compare', compare)
  renderSidebar()
  renderHeader()
  renderCommit()
}

async function renderVersion() {
  const section = $('#commit-view')
  const versions = current?.versions ?? []
  const find = n => versions.find(v => v.number === n)
  const to = find(versionView.to)
  const from = find(versionView.from)
  if (!to) {
    versionView = null
    return renderCommit()
  }
  section.hidden = false
  document.body.classList.add('commit-view')
  const key = `${from?.sha ?? 'base'}:${to.sha}:${prefs.whitespace ? 1 : 0}`
  const loaded = versionDiffs.get(key)
  section.innerHTML = `<div class="commit-nav">
      <button class="btn small" data-commit="" title="Back to all changes of the branch">← All changes</button>
      <span class="muted">${from ? `Changes from v${from.number} to v${to.number}` : `All changes of v${to.number}`}</span>
    </div>
    ${loaded?.note ? `<div class="version-note muted">${loaded.note}</div>` : ''}
    <div class="changes-body">${loaded?.html ?? '<div class="placeholder">Loading…</div>'}</div>`
  if (loaded) return
  const ws = prefs.whitespace ? '1' : '0'
  const result = await api(
    from ? `/interdiff?${new URLSearchParams({ oldBase: from.base, old: from.sha, newBase: to.base, new: to.sha, ws })}` : `/changes?${new URLSearchParams({ from: to.base, to: to.sha, ws })}`,
  ).catch(() => ({ error: 'unreachable' }))
  versionDiffs.set(key, {
    html: result.error ? '<div class="placeholder">These versions are not available any more.</div>' : changesHtml(result.diff ?? ''),
    note: result.conflict
      ? `v${from.number} doesn't apply cleanly to the newer base, so conflicting files show conflict markers.`
      : result.rebased
        ? `The branch was rebased in between; changes that came from the parent branch are left out.`
        : '',
  })
  if (versionView?.to === to.number && versionView.from === (from?.number ?? 0)) renderVersion()
}

/* single commit */

let commitView = null
const commitDiffs = new Map()

function showCommit(sha) {
  commitView = sha || null
  versionView = null
  versionsOpen = false
  renderSidebar()
  renderHeader()
  renderCommit()
  window.scrollTo(0, 0)
}

async function renderCommit() {
  if (versionView) return renderVersion()
  const section = $('#commit-view')
  const commits = current?.commits ?? []
  const at = commits.findIndex(c => c.full === commitView)
  if (at < 0) commitView = null
  section.hidden = !commitView
  document.body.classList.toggle('commit-view', !!commitView)
  if (!commitView) return
  const c = commits[at]
  const key = `${c.full}:${prefs.whitespace ? 1 : 0}`
  const older = commits[at + 1]
  const newer = commits[at - 1]
  section.innerHTML = `<div class="commit-nav">
      <button class="btn small" data-commit="" title="Back to all changes of the branch">← All changes</button>
      <span class="muted">Commit ${commits.length - at} of ${commits.length}</span>
      <button class="btn small" data-commit="${esc(older?.full ?? '')}" ${older ? '' : 'disabled'} title="Older commit">‹ Older</button>
      <button class="btn small" data-commit="${esc(newer?.full ?? '')}" ${newer ? '' : 'disabled'} title="Newer commit">Newer ›</button>
    </div>
    <div class="commit-message"><div class="commit-title">${esc(c.subject)}</div>${c.body ? `<div class="commit-body">${esc(c.body)}</div>` : ''}
      <div class="muted commit-meta"><code>${esc(c.sha)}</code> · ${esc(c.author)}, ${esc(timeAgo(c.when))}</div></div>
    <div class="changes-body">${commitDiffs.get(key) ?? '<div class="placeholder">Loading…</div>'}</div>`
  if (commitDiffs.has(key) || !c.parent) return
  const params = new URLSearchParams({ from: c.parent, to: c.full, ws: prefs.whitespace ? '1' : '0' })
  const result = await api(`/changes?${params}`).catch(() => ({ error: 'unreachable' }))
  commitDiffs.set(key, result.error ? '<div class="placeholder">This commit\'s changes are not available.</div>' : changesHtml(result.diff ?? ''))
  if (commitView === c.full) renderCommit()
}

const MEDIA_HOSTS = /^https:\/\/([a-z0-9-]+\.)*(github\.com|githubusercontent\.com)\//i

DOMPurify.addHook('afterSanitizeAttributes', node => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noreferrer noopener')
  }
  if (node.tagName === 'IMG' || node.tagName === 'VIDEO' || node.tagName === 'SOURCE') {
    const src = node.getAttribute('src') ?? ''
    if (src && !MEDIA_HOSTS.test(src)) node.removeAttribute('src')
    node.removeAttribute('srcset')
  }
})

const cleanHtml = html =>
  DOMPurify.sanitize(html.replace(/\sstyle=("[^"]*"|'[^']*')/gi, ''), {
    FORBID_TAGS: ['style', 'form', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  })

let descriptionHtml = null
let descriptionOpen = false

// attribution lines differ by design between PR bodies and commits, so they never count as a difference
const TRAILER = /^(?:🤖 Generated with .*|Co-Authored-By: .*)$/gim
const comparable = text => (text ?? '').replace(/\r\n/g, '\n').replace(TRAILER, '').replace(/[ \t]+$/gm, '').trim()

const wordsHtml = (online, local) =>
  diffWordsWithSpace(online, local)
    .map(part => (part.removed ? (part.value.trim() ? `<del>${esc(part.value)}</del>` : '') : part.added && part.value.trim() ? `<ins>${esc(part.value)}</ins>` : esc(part.value)))
    .join('')

// the commit text line by line: similar lines show their changed words, other lines are marked whole
function changedHtml(online, local) {
  let html = ''
  let dels = []
  const lines = value => value.replace(/\n$/, '').split('\n').map(text => ({ text }))
  for (const part of diffLines(online, local)) {
    if (part.removed) {
      dels = lines(part.value)
      continue
    }
    if (part.added) {
      for (const [del, add] of alignRun(dels, lines(part.value)))
        html += del && add ? `${wordsHtml(del.text, add.text)}\n` : del ? `<del class="line">${esc(del.text)}</del>\n` : `<ins class="line">${esc(add.text)}</ins>\n`
    } else {
      html += dels.map(del => `<del class="line">${esc(del.text)}</del>\n`).join('') + esc(part.value)
    }
    dels = []
  }
  return html + dels.map(del => `<del class="line">${esc(del.text)}</del>\n`).join('')
}

function renderDescription() {
  const section = $('#description')
  const pr = selectedRow()?.pr
  const draftBody = !pr && current?.branch === selected ? (current?.draft?.body ?? '') : ''
  const body = pr ? (pr.bodyHtml?.trim() ?? '') : draftBody
  const showDraft = !pr && !!current?.draft
  const draft = current?.branch === selected ? current?.draft : undefined
  const differs = pr?.body !== undefined && !!draft && (comparable(pr.title) !== comparable(draft.title) || comparable(pr.body) !== comparable(draft.body))
  const compare = differs && prefs.compareMessage
  const compareToggle = section.querySelector('[data-act="compare-message"]')
  compareToggle.hidden = !differs
  compareToggle.textContent = compare ? 'Hide commit message' : 'Compare with commit message'
  section.hidden = !body && !showDraft && !compare
  section.classList.toggle('draft', !pr)
  section.classList.toggle('compare', compare)
  if (section.hidden) {
    descriptionHtml = null
    return
  }
  const key = `${pr ? 'html' : 'text'}:${body}:${compare ? JSON.stringify(draft) : ''}`
  if (key !== descriptionHtml) {
    descriptionHtml = key
    const target = section.querySelector('.description-body')
    if (compare) {
      target.innerHTML = `<p class="draft-note">The PR description differs from the commit message.</p><div class="description-compare">
        <div><div class="compare-head">PR description</div><div class="commit-title">${esc(pr.title)}</div>${body ? cleanHtml(body) : '<p class="muted">No description.</p>'}</div>
        <div><div class="compare-head">Commit message</div><div class="commit-title">${wordsHtml(pr.title, draft.title)}</div>${
          draft.body ? `<div class="commit-body">${changedHtml(comparable(pr.body), comparable(draft.body))}</div>` : '<p class="muted">The commit message has no body.</p>'
        }</div></div>`
    } else if (pr) {
      target.innerHTML = cleanHtml(body)
    } else {
      target.innerHTML = `<p class="draft-note">Preview from the first commit's message, which becomes the PR title and description.</p>${
        body ? `<div class="commit-body">${esc(body)}</div>` : '<p class="muted">The commit message has no body.</p>'
      }`
    }
  }
  sizeDescription()
  requestAnimationFrame(sizeDescription)
  renderDescriptionThreads()
}

function sizeDescription() {
  const section = $('#description')
  if (section.hidden) return
  const inner = section.querySelector('.description-body')
  section.classList.toggle('open', descriptionOpen)
  const overflows = inner.scrollHeight > 220
  section.classList.toggle('capped', overflows && !descriptionOpen)
  const toggle = section.querySelector('.description-toggle')
  toggle.hidden = !overflows
  toggle.textContent = descriptionOpen ? 'Show less' : 'Show all'
}

let describing = null

function renderDescriptionThreads() {
  const box = $('#description .description-threads')
  if (!box) return
  const quote = q => (q ? `<blockquote>${esc(q)}</blockquote>` : '')
  let html = ''
  comments.forEach((c, index) => {
    if (c.kind !== 'description' || describing?.index === index) return
    html += `<div class="comment"><div class="comment-head"><strong>You</strong><span class="badge">Pending</span><span>on the description</span><span class="spacer"></span>
      <button class="btn invisible" data-send-now="${index}" title="Send just this comment to Claude now">Send now</button><button class="btn invisible" data-describe-edit="${index}">Edit</button><button class="btn invisible" data-remove="${index}">Delete</button></div>
      <div class="comment-body">${quote(c.quote)}${esc(c.text)}</div></div>`
  })
  const sentHtml = kind =>
    prefs.showSent
      ? threadsOf(sent.filter(c => c.kind === kind))
          .filter(chain => shown(chain[0]))
          .map(chain => {
            const root = chain[0]
            const msgs = chain
              .map(
                c => `<div class="comment-head"><strong>You</strong><span class="badge sent">Sent to Claude</span>${answerBadge(c)}${c === root && c.dismissedAt ? '<span class="badge">Dismissed</span>' : ''}<span>${esc(timeAgo(c.sentAt))}</span><span class="spacer"></span>
        ${c === root ? dismissButton(c) : ''}</div>
        <div class="comment-body">${quote(c.quote)}${esc(c.text)}</div>${answerBlock(c)}`,
              )
              .join('')
            return `<div class="${sentClass(root)}">${msgs}${replyBox(`${selected}|${root.id}`, root.dismissedAt)}</div>`
          })
          .join('')
      : ''
  html += sentHtml('description')
  const overall = sentHtml('summary')
  $('#overall-review').innerHTML = overall && `<h2>Overall review</h2>${overall}`
  $('#overall-review').hidden = !overall
  if (describing) {
    html += `<div class="composer">${describing.quote ? `<blockquote>${esc(describing.quote)}</blockquote>` : ''}
      <textarea placeholder="Feedback on the PR description for Claude…">${esc(describing.text ?? '')}</textarea>
      <div class="actions"><span class="muted hint">Esc to cancel</span>
        <button class="btn" data-act="describe-cancel">Cancel</button>
        <button class="btn" data-act="describe-send" title="Send just this comment to Claude now, without the rest of the review">Send to Claude now${SEND_KEY}</button>
        <button class="btn primary" data-act="describe-save">${describing.index === undefined ? 'Add comment' : 'Update comment'}${SAVE_KEY}</button></div></div>`
  }
  box.innerHTML = html
  box.hidden = !html
}

function openDescribe(quote, index) {
  const existing = index === undefined ? undefined : comments[index]
  describing = { quote: existing?.quote ?? quote, text: existing?.text ?? '', index }
  renderDescriptionThreads()
  const area = $('#description .composer textarea')
  area?.focus()
  saveDraft()
}

function saveDescribe() {
  if (!describing) return
  const text = $('#description .composer textarea')?.value.trim() ?? ''
  const { quote, index } = describing
  describing = null
  if (index !== undefined) comments.splice(index, 1)
  if (text) {
    comments.push({ kind: 'description', path: 'PR description', side: 'new', line: 0, id: Date.now(), quote, text, base: current?.parent })
  }
  persistComments()
  renderHeader()
  renderCommentViews()
  saveDraft()
}

function descriptionSelection() {
  const selection = window.getSelection()
  const body = $('#description .description-body')
  if (!selection || selection.isCollapsed || !body.contains(selection.anchorNode)) return ''
  return selection.toString().trim().slice(0, 1000)
}

const REVIEW_STATES = {
  APPROVED: ['approved', 'Approved', '✓'],
  CHANGES_REQUESTED: ['changes', 'Requested changes', '±'],
  COMMENTED: ['commented', 'Commented', '💬'],
  DISMISSED: ['dismissed', 'Review dismissed', '–'],
  PENDING: ['requested', 'Review pending', '…'],
  REQUESTED: ['requested', 'Review requested', '○'],
}

function labelInk(color) {
  const [r, g, b] = [0, 2, 4].map(i => Number.parseInt(color.slice(i, i + 2), 16))
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#1f2328' : '#ffffff'
}

function prInfo(pr) {
  const status = pr.state === 'MERGED' ? 'merged' : pr.state === 'CLOSED' ? 'closed' : pr.isDraft ? 'draft' : 'open'
  const reviewers = (pr.reviewers ?? [])
    .map(r => {
      const [kind, label, mark] = REVIEW_STATES[r.state] ?? REVIEW_STATES.REQUESTED
      const again =
        pr.state === 'OPEN' && kind !== 'requested'
          ? `<button class="rerequest" data-act="rerequest" data-number="${pr.number}" data-name="${esc(r.name)}" title="Re-request review from ${esc(r.name)}" aria-label="Re-request review from ${esc(r.name)}">↻</button>`
          : ''
      return `<span class="reviewer ${kind}" title="${esc(`${r.name}: ${label}`)}"><i>${mark}</i>${esc(r.name)}${again}</span>`
    })
    .join('')
  const labels = (pr.labels ?? [])
    .map(l => {
      const color = /^[0-9a-f]{6}$/i.test(l.color) ? l.color : '8b949e'
      return `<span class="label" data-color="${color}" title="${esc(l.description ?? l.name)}">${esc(l.name)}</span>`
    })
    .join('')
  return `<div class="pr-info">
    <span class="state ${status}">${status[0].toUpperCase()}${status.slice(1)}</span>
    ${
      pr.state === 'OPEN'
        ? `<button class="btn" data-act="pr-ready" data-number="${pr.number}" data-ready="${pr.isDraft}">${pr.isDraft ? 'Ready for review' : 'Convert to draft'}</button>`
        : ''
    }
    ${pr.author ? `<span class="author"><span class="muted">Author</span>${esc(pr.author)}</span>` : ''}
    <span class="reviewers"><span class="muted">${reviewers ? 'Reviewers' : 'No reviewers'}</span>${reviewers}${
      pr.state === 'OPEN'
        ? `<button class="btn small" data-act="reviewers" data-number="${pr.number}">${reviewers ? 'Edit reviewers' : '+ Request reviewers'}</button>`
        : ''
    }</span>
    ${
      labels || pr.state === 'OPEN'
        ? `<span class="labels">${labels}${pr.state === 'OPEN' ? `<button class="btn small" data-act="labels" data-number="${pr.number}">${labels ? 'Edit labels' : '+ Add labels'}</button>` : ''}</span>`
        : ''
    }
  </div>`
}

function paintLabels() {
  for (const el of document.querySelectorAll('.label[data-color]')) {
    const color = el.dataset.color
    el.style.setProperty('--label', `#${color}`)
    el.style.setProperty('--label-ink', labelInk(color))
  }
}

const shortBranch = branch => (branch ?? '').replace(/^[^/]+\//, '')

const ICON_COLORS = ['#d1242f', '#e16f24', '#b08800', '#65a30d', '#1a7f37', '#0d9488', '#0891b2', '#0969da', '#4338ca', '#8250df', '#c026d3', '#db2777', '#57606a', '#7c4a03']

function mix(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

function updateIdentity() {
  const root = stackRows().at(-1)?.branch ?? selected
  const name = shortBranch(root) || 'stack'
  const color = ICON_COLORS[mix(root || 'stack') % ICON_COLORS.length]
  const letter = esc((name.match(/[a-z0-9]/i)?.[0] ?? 'S').toUpperCase())
  const icon =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${color}"/>` +
    `<text x="16" y="22.5" font-size="19" font-weight="700" font-family="system-ui,-apple-system,sans-serif" fill="#fff" text-anchor="middle">${letter}</text></svg>`
  const link = $('#favicon')
  const href = `data:image/svg+xml,${encodeURIComponent(icon)}`
  if (link.getAttribute('href') !== href) link.setAttribute('href', href)
  const row = selectedRow()
  const draftTitle = current?.branch === selected ? current?.draft?.title : undefined
  const label = row?.pr ? `#${row.pr.number} ${row.pr.title}` : draftTitle || shortBranch(selected) || 'Review'
  const pendingCountNow = pendingCount()
  document.title = `${pendingCountNow ? `(${pendingCountNow}) ` : ''}${label} · ${name}`
}

const branchChip = name =>
  `<span class="chip">${esc(name)}<button class="chip-copy" data-copy="${esc(name)}" title="Copy branch name">${ICONS.copy}</button></span>`

function renderHeader() {
  const pick = document.activeElement?.closest?.('.version-popover input')?.name
  const row = selectedRow()
  if (!row) {
    $('#header').innerHTML = '<h1>Pick a branch</h1>'
    renderDescription()
    return
  }
  const pr = row.pr
  const title = pr
    ? `${esc(pr.title)} <span class="num">#${pr.number}</span>
      <span class="pr-links">
        <a class="btn icon invisible" href="${esc(pr.url)}" target="_blank" rel="noreferrer" title="Open on GitHub">${ICONS.github}</a>
        ${pr.graphiteUrl ? `<a class="btn icon invisible" href="${esc(pr.graphiteUrl)}" target="_blank" rel="noreferrer" title="Open on Graphite">${ICONS.graphite}</a>` : ''}
      </span>`
    : current?.draft?.title && current.branch === row.branch
      ? esc(current.draft.title)
      : esc(row.title ?? row.branch)
  const base = current?.parent ?? (prefs.compare === 'trunk' ? state.trunk : row.parent)
  const totals = files.reduce((sum, f) => ({ added: sum.added + f.added, removed: sum.removed + f.removed }), { added: 0, removed: 0 })
  const order = stackRows()
  const index = order.findIndex(r => r.branch === selected)
  const changePaths = shownChangePaths()
  const allClosed = changePaths ? changePaths.length > 0 && changePaths.every(p => closedChanges.has(p)) : files.length > 0 && files.every(isCollapsed)
  $('#header').innerHTML = `
    ${
      pr
        ? prInfo(pr)
        : `<div class="pr-info"><span class="state none">No PR yet</span>
            <button class="btn small" data-act="submit-branch">${submitLabel()}</button></div>`
    }
    <h1>${title}</h1>
    <div class="meta">
      ${
        current?.mode === 'uncommitted'
          ? `${branchChip(row.branch)}<span title="receives">←</span><span class="chip">working copy</span>`
          : `${branchChip(base)}<span title="receives">←</span>${branchChip(row.branch)}`
      }
      <span>${files.length} file${files.length === 1 ? '' : 's'}</span>
      <span class="stat"><span class="add">+${totals.added}</span> <span class="del">−${totals.removed}</span></span>
      ${row.needsRestack ? `<span class="badge pending" title="Not based on its parent's latest commit">Needs restack</span><button class="btn small" data-act="restack-branch">${state.source === 'gh-stack' ? 'Sync stack' : 'Restack'}</button>` : ''}
      ${row.push ? `<span class="badge pending" title="${PUSH_TIP[row.push]}">Not pushed</span><button class="btn small" data-act="push-branch">${row.push === 'ahead' ? 'Push' : 'Force push'}</button>` : ''}
      ${row.dirty ? '<button class="btn small" data-act="commit-branch">Commit changes</button>' : ''}
      ${current?.mode === 'all' ? '<span class="badge pending">Includes uncommitted changes</span>' : ''}
      ${current?.mode === 'uncommitted' ? '<span class="badge pending">Uncommitted changes only</span>' : ''}
    </div>
    <div class="toolbar">
      <span class="segmented" role="radiogroup" aria-label="Diff layout">
        <button data-format="split" ${radio(prefs.format === 'split')}>Split</button>
        <button data-format="unified" ${radio(prefs.format === 'unified')}>Unified</button>
      </span>
      ${versionPicker()}
      ${
        current?.isCurrent && current?.dirty && !current?.uncommittedOnly
          ? `<span class="segmented" role="radiogroup" aria-label="Uncommitted changes" title="The checked-out branch has uncommitted changes">
              <button data-uncommitted="all" ${radio(current.mode === 'all')}>All changes</button>
              <button data-uncommitted="committed" ${radio(current.mode === 'committed')}>Committed</button>
              <button data-uncommitted="only" ${radio(current.mode === 'uncommitted')}>Uncommitted</button>
            </span>`
          : ''
      }
      <label class="switch"><input type="checkbox" data-toggle="whitespace" ${prefs.whitespace ? '' : 'checked'}>Hide whitespace</label>
      <span class="spacer"></span>
      <button class="btn icon" data-nav="-1" ${index >= order.length - 1 ? 'disabled' : ''} title="Parent branch ( [ )">${ICONS.downArrow}</button>
      <button class="btn icon" data-nav="1" ${index <= 0 ? 'disabled' : ''} title="Child branch ( ] )">${ICONS.up}</button>
      <button class="btn" data-act="collapse-all">${allClosed ? 'Expand all' : 'Collapse all'}</button>
      <button class="btn" data-act="comments" title="All comments">Comments</button>
      <button class="btn primary" data-act="review">Review${pendingCount() ? ` <span class="count">${pendingCount()}</span>` : ''}</button>
    </div>`
  showBusy()
  renderViewTabs()
  paintLabels()
  document.documentElement.style.setProperty('--header-height', `${$('#header').offsetHeight}px`)
  updateIdentity()
  renderDescription()
  if (pick) document.querySelector(`.version-popover input[name="${pick}"]:checked`)?.focus()
}

function renderDiff() {
  $('#notice').textContent = current?.error ?? ''
  const paths = new Set(files.map(f => f.path))
  const gone = [
    ...new Set([
      ...comments.filter(c => (!c.kind || isFile(c)) && !paths.has(c.path)).map(c => c.path),
      ...threadList().filter(t => !t.resolved && !paths.has(t.path)).map(t => t.path),
    ]),
  ]
  const orphans = gone
    .map(path => `<section class="file" data-file="${esc(path)}"><div class="file-head"><span class="path">${pathHtml(path)}</span><span class="badge">No longer changed</span></div>
      <div class="file-body">${fileComments(path, true)}${strandedComments(path, () => false)}${strandedThreads(path, () => false, true)}</div></section>`)
    .join('')
  $('#diff').innerHTML = orphans + (files.length
    ? files.map(fileCard).join('')
    : current?.error
      ? ''
      : '<div class="empty-state">No changes on this branch.</div>')
}

function renderAll() {
  const scroll = window.scrollY
  renderHeader()
  renderSidebar()
  renderDiff()
  renderCommentViews()
  renderConversations()
  renderCommit()
  watchUnread()
  window.scrollTo(0, scroll)
  markFileInView()
}

function rerenderFile(path) {
  const file = files.find(f => f.path === path)
  const card = cardOf(path)
  if (file && card) card.outerHTML = fileCard(file)
  else if (!file) renderDiff()
  watchUnread()
}

/* data */

async function loadDiff(force = false) {
  if (!selected) return
  const params = new URLSearchParams({
    branch: selected,
    compare: prefs.compare,
    ws: prefs.whitespace ? '1' : '0',
    uncommitted: { all: '1', committed: '0', only: 'only' }[prefs.uncommitted] ?? '1',
  })
  let result
  try {
    result = await api(`/diff?${params}`)
  } catch {
    return
  }
  if (result.branch && result.branch !== selected) return
  const key = JSON.stringify([result.diff, result.pending, result.error, result.base])
  current = result
  if (!force && key === renderedKey) {
    renderHeader()
    renderSidebar()
    return
  }
  renderedKey = key
  previews = new Map()
  // the code each draft comment sits on, read from the diff it was written against
  const anchors = [...comments, ...composers].filter(c => !c.replyTo && !c.thread && c.kind !== 'description' && !isFile(c)).map(c => [c, codeAt(c)])
  files = result.error ? [] : parseFiles(result.diff ?? '')
  if (anchors.filter(([c, code]) => code && relocate(c, code)).length) persistComments()
  pending = new Map(
    parseFiles(result.pending ?? '').map(file => [
      file.path,
      new Set(file.hunks.flatMap(hunk => numberLines(hunk).filter(line => line.type === 'add').map(line => line.new))),
    ]),
  )
  const reopen = [...expansions.keys()]
  for (const path of reopen) expansions.set(path, { ...expansions.get(path), text: undefined })
  renderAll()
  for (const path of reopen) expand(path, null)
  applyJump()
}

// follows a draft comment to its code when lines above it changed
// shortcut: searches only the lines the new diff shows; a comment on code that left the diff stays put
function relocate(range, code) {
  const lines = new Map()
  for (const hunk of files.find(f => f.path === range.path)?.hunks ?? []) {
    for (const line of numberLines(hunk)) {
      const target = targetOf(line)
      if (target.side === range.side) lines.set(target.line, line.text)
    }
  }
  const want = code.split('\n')
  const start = range.start ?? range.line
  const fits = at => want.every((text, i) => lines.get(at + i) === text)
  if (fits(start)) return false
  const spots = [...lines.keys()].filter(fits)
  if (!spots.length) return false
  const shift = spots.reduce((a, b) => (Math.abs(b - start) < Math.abs(a - start) ? b : a)) - start
  range.line += shift
  if (range.start) range.start += shift
  return true
}

async function expand(path, key) {
  if (!files.some(f => f.path === path)) return
  const expansion = expansions.get(path) ?? { gaps: new Map(), end: 0 }
  if (key === 'all') expansion.all = true
  else if (key === 'end') expansion.end += EXPAND_STEP
  else if (key === 'end:all') expansion.end = Infinity
  else if (key !== null) {
    const [k, direction] = key.split(':')
    const reveal = expansion.gaps.get(Number(k)) ?? { top: 0, bottom: 0 }
    if (direction === 'down') reveal.top += EXPAND_STEP
    else if (direction === 'up') reveal.bottom += EXPAND_STEP
    else reveal.top = Infinity
    expansion.gaps.set(Number(k), reveal)
  }
  expansions.set(path, expansion)
  if (expansion.text === undefined) {
    const params = new URLSearchParams({ branch: selected, path, worktree: current?.includeWorktree ? '1' : '0' })
    const result = await api(`/file?${params}`).catch(() => ({}))
    if (result.text === undefined) return
    expansion.text = result.text
  }
  rerenderFile(path)
}

const pendingCount = () => comments.length

function persistComments() {
  store(`comments:${selected}`, comments.length ? comments : undefined)
}

function timeAgo(at) {
  const minutes = Math.round((Date.now() - (at ?? 0)) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  return hours < 24 ? `${hours} h ago` : new Date(at).toLocaleDateString()
}

function collect(kind) {
  return stackRows().flatMap(row => {
    const list = row.branch === selected ? (kind === 'comments' ? comments : sent) : stored(`${kind}:${row.branch}`, [])
    return list.map((comment, index) => ({ ...comment, branch: row.branch, index }))
  })
}

function commentItems(list, kind, followUps = new Map()) {
  if (!list.length) return ''
  const groups = new Map()
  for (const comment of list) groups.set(comment.branch, [...(groups.get(comment.branch) ?? []), comment])
  let html = ''
  const text = (c, _, chain) =>
    `<div class="text">${c.answer?.ref ? `<span class="ref">${esc(c.answer.ref)}</span> ` : ''}${esc(c.text)}</div>${c.note ? `<div class="text"><strong>You:</strong> ${esc(c.note)}</div>` : ''}${
      chain.length > 1 && c.answer?.text ? `<div class="text"><strong>Claude:</strong> ${esc(c.answer.text)}</div>` : ''
    }`
  for (const [branch, items] of groups) {
    html += `<div class="group-head">${esc(branch)}</div>`
    for (const chain of kind === 'sent' ? threadsOf(items).filter(chain => shown(chain[0])) : items.map(c => [c])) {
      const comment = chain[0]
      jumps.push(comment)
      const last = chain.at(-1)
      const draft = kind === 'sent' ? followUps.get(last.id) : undefined
      html += `<div class="comment-item${kind === 'sent' ? ' sent' : ''}" data-jump="${jumps.length - 1}">
        <div class="where">${comment.kind === 'thread' ? ghBadge(comment.thread?.url) : ''}<code>${
          comment.kind === 'description' || comment.kind === 'summary'
            ? locationLabel(comment)
            : isFile(comment) || comment.file
              ? `${esc(comment.path)} (file)`
              : `${esc(comment.path)}:${comment.start && comment.start !== comment.line ? `${comment.start}–${comment.line}` : comment.line}`
        }</code>
          ${
            kind === 'sent'
              ? `${answerBadge(last)}${comment.dismissedAt ? '<span class="badge">Dismissed</span>' : ''}<span class="muted">${esc(timeAgo(last.sentAt))}</span>`
              : `${comment.replyTo ? '<span class="muted">follow-up</span>' : ''}<button class="btn invisible delete-item" data-remove-at="${jumps.length - 1}" title="Delete this comment">Delete</button>`
          }</div>
        ${chain.map(text).join('')}${draft ? `<div class="text"><span class="badge">Pending</span> ${esc(draft.text)}</div>` : ''}</div>`
    }
  }
  return html
}

function ghItems(threads) {
  let html = ''
  for (const row of stackRows()) {
    const items = threads.filter(t => t.branch === row.branch)
    if (!items.length) continue
    html += `<div class="group-head">${esc(row.branch)}</div>`
    for (const t of items) {
      const first = t.comments[0]
      const last = t.comments.at(-1)
      jumps.push({ branch: t.branch, path: t.path, side: t.side, line: threadLine(t), threadId: t.id })
      html += `<div class="comment-item gh" data-jump="${jumps.length - 1}">
        <div class="where">${ghBadge(first?.url)}<code>${esc(t.path)}${t.file ? ' (file)' : `:${threadLine(t)}`}</code>${t.outdated ? '<span class="badge">Outdated</span>' : ''}${
          t.resolved ? '<span class="badge sent">Resolved</span>' : ''
        }<span class="muted">${esc(last?.author ?? '')} · ${esc(timeAgo(Date.parse(last?.createdAt)))}</span></div>
        <div class="text"><strong>${esc(first?.author ?? '')}:</strong> ${esc(first?.body ?? '')}</div>${
          t.comments.length > 1 ? `<div class="text muted">${t.comments.length - 1} repl${t.comments.length === 2 ? 'y' : 'ies'}</div>` : ''
        }</div>`
    }
  }
  return html
}

function renderCommentViews() {
  jumps = []
  const pendingAll = collect('comments')
  const sentAll = collect('sent').filter(shown)
  const layer = pendingAll.filter(c => c.branch === selected)
  $('#submit-list').innerHTML = layer.length
    ? `<div class="list-head">${layer.length} pending comment${layer.length === 1 ? '' : 's'} on this layer</div>${commentItems(layer, 'pending')}`
    : '<div class="list-head muted">No line comments on this layer yet: drag over line numbers to add some.</div>'
  const elsewhere = pendingAll.length - layer.length
  if (elsewhere) {
    $('#submit-list').innerHTML += `<div class="empty-note">${elsewhere} more pending on other layers; open them to review them.</div>`
  }
  const threads = stackRows().flatMap(row => (row.pr?.threads ?? []).map(thread => ({ ...thread, branch: row.branch })))
  const ghCounts = { open: threads.filter(t => !t.resolved).length, resolved: threads.filter(t => t.resolved).length, all: threads.length }
  const tab = (key, label, count) =>
    `<button data-act="comments-tab" data-tab="${key}" ${radio(commentsTab === key)}>${label} <span class="count">${count}</span></button>`
  const tabs = `<div class="comments-tabs"><span class="segmented" role="radiogroup" aria-label="Where the comments are">${tab('local', 'Local', pendingAll.length + sentAll.length)}${tab('github', 'GitHub', ghCounts.open)}</span>${
    commentsTab === 'github'
      ? `<span class="segmented" role="radiogroup" aria-label="Which GitHub threads">${['open', 'resolved', 'all']
          .map(key => `<button data-act="gh-filter" data-filter="${key}" ${radio(ghFilter === key)}>${key[0].toUpperCase()}${key.slice(1)} <span class="count">${ghCounts[key]}</span></button>`)
          .join('')}</span>`
      : ''
  }</div>`
  if (commentsTab === 'github') {
    $('#comments-list').innerHTML = tabs + (ghItems(threads.filter(t => (ghFilter === 'open' ? !t.resolved : ghFilter === 'resolved' ? t.resolved : true))) || '<div class="empty-note">No GitHub threads here.</div>')
    return
  }
  $('#comments-list').innerHTML =
    tabs +
    `<div class="list-head">Pending (${pendingAll.length})</div>${commentItems(pendingAll, 'pending') || '<div class="empty-note">Nothing pending.</div>'}` +
    `<div class="list-head">Sent to Claude (${sentAll.length})${sentAll.length ? '<button class="btn invisible" data-act="clear-sent">Clear</button>' : ''}</div>${commentItems(sentAll, 'sent', new Map(pendingAll.filter(c => c.replyTo).map(c => [c.replyTo, c]))) || '<div class="empty-note">Comments you send stay here as a history.</div>'}`
  const toggle = document.querySelector('[data-toggle="show-sent"]')
  if (toggle) toggle.checked = prefs.showSent
  const dismissedToggle = document.querySelector('[data-toggle="show-dismissed"]')
  if (dismissedToggle) dismissedToggle.checked = prefs.showDismissed
}

function applyJump() {
  const target = pendingJump
  if (!target || target.branch !== selected) return
  if (target.kind === 'description' || target.kind === 'summary') {
    pendingJump = null
    $(target.kind === 'summary' ? '#overall-review' : '#description').scrollIntoView({ block: 'start' })
    return
  }
  if (!files.length) return
  pendingJump = null
  const file = files.find(f => f.path === target.path)
  if (!file) return
  if (isCollapsed(file)) {
    collapsed.delete(file.path)
    if (isViewed(file)) collapsed.add(`open:${file.path}`)
    rerenderFile(file.path)
  }
  if (target.threadId) {
    const card = document.querySelector(`#diff .comment.gh[data-thread="${CSS.escape(target.threadId)}"]`)
    if (card) {
      window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - $('#header').offsetHeight - 40 })
      card.classList.add('flash')
      setTimeout(() => card.classList.remove('flash'), 1600)
      return
    }
  }
  const cell = [...document.querySelectorAll('#diff td.ln[data-line]')].find(
    c => c.dataset.path === target.path && c.dataset.side === target.side && Number(c.dataset.line) === target.line,
  )
  if (!cell) {
    scrollToFile(target.path)
    return
  }
  const top = cell.getBoundingClientRect().top + window.scrollY - $('#header').offsetHeight - 120
  window.scrollTo({ top })
  cell.closest('tr').classList.add('flash')
  setTimeout(() => cell.closest('tr')?.classList.remove('flash'), 1600)
}

function jumpTo(target) {
  pendingJump = target
  if (target.branch === selected) applyJump()
  else select(target.branch)
}

function openComposer(target) {
  const existing = comments.find(c => c.kind !== 'thread' && sameBox(c, target))
  const file = isFile(target)
  const start = target.start ?? existing?.start ?? target.line
  const open = composers.find(c => sameBox(c, target))
  const touched = new Set([target.path])
  composers = composers.filter(c => {
    const keep = (c.text ?? '').trim() && !sameBox(c, target)
    if (!keep) touched.add(c.path)
    return keep
  })
  const box = { path: target.path, ...(file ? { kind: 'file' } : { side: target.side, start, line: target.line }), text: target.text ?? open?.text ?? existing?.text ?? '', existing: !!existing, ...(target.replyTo ? { replyTo: target.replyTo } : {}) }
  composers.push(box)
  touched.forEach(rerenderFile)
  const area = document.querySelector(`.composer[data-box="${CSS.escape(boxKey(box))}"] textarea`)
  area?.focus()
  area?.setSelectionRange(area.value.length, area.value.length)
  saveDraft()
}

function codeAt(range) {
  if (isFile(range)) return ''
  const file = files.find(f => f.path === range.path)
  const found = new Map()
  for (const hunk of file?.hunks ?? []) {
    for (const line of numberLines(hunk)) {
      if (covers(range, range.path, targetOf(line))) found.set(targetOf(line).line, line.text)
    }
  }
  const text = expansions.get(range.path)?.text?.split('\n')
  const out = []
  for (let n = range.start ?? range.line; n <= range.line; n++) {
    const line = found.get(n) ?? (range.side === 'new' ? text?.[n - 1] : undefined)
    if (line !== undefined) out.push(line)
  }
  return out.join('\n')
}

function saveComposer(composer) {
  if (!composer) return
  const text = document.querySelector(`.composer[data-box="${CSS.escape(boxKey(composer))}"] textarea`)?.value.trim() ?? composer.text?.trim() ?? ''
  const target = isFile(composer) ? { path: composer.path, kind: 'file' } : { path: composer.path, side: composer.side, line: composer.line }
  const range = composer.start !== composer.line ? { ...target, start: composer.start } : target
  comments = comments.filter(c => c.kind === 'thread' || !sameBox(c, composer))
  if (text) comments.push(composer.replyTo ? { ...range, text, base: current?.parent, replyTo: composer.replyTo, ...followUpMeta(composer.replyTo) } : { ...range, text, ...(isFile(range) ? {} : { code: codeAt(range) }), base: current?.parent })
  comments.sort(byPlace)
  composers = composers.filter(c => c !== composer)
  persistComments()
  rerenderFile(target.path)
  renderHeader()
  renderCommentViews()
  saveDraft()
}

async function deliver(list, branch = selected) {
  const row = state.rows.find(r => r.branch === branch)
  ensureIds(list)
  refreshFollowUps(list, sentOf(branch))
  const { id } = await api('/action', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      type: 'review',
      branch,
      compareTo: branch === selected ? current?.parent : row?.parent,
      includesUncommitted: branch === selected && !!current?.includeWorktree,
      summary: '',
      comments: list.map(c => ({ ...c, branch })),
    }),
  })
  const result = await waitForDelivery(id, 30)
  if (result) return result
  const cancel = await api('/action-cancel', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id }),
  }).catch(() => null)
  return cancel?.delivered ? { ok: true } : null
}

async function sendNow(comment, button) {
  button.disabled = true
  button.textContent = 'Sending…'
  const result = await deliver([comment]).catch(() => null)
  if (!result) {
    button.disabled = false
    button.textContent = 'Retry sending'
    showTip(button, "Claude Code isn't reachable: the comment is kept")
    return false
  }
  sent = [...sent, { ...comment, sentAt: Date.now() }]
  applyReplies()
  store(`sent:${selected}`, sent)
  comments = comments.filter(c => c !== comment)
  persistComments()
  if (comment.kind !== 'description') rerenderFile(comment.path)
  renderHeader()
  renderCommentViews()
  showTip(document.querySelector('[data-act="review"]') ?? button, result.data?.queued ? 'Queued for Claude ✓' : 'Sent to Claude ✓')
  return true
}

async function sendComposerNow(button, composer) {
  if (!composer) return
  const text = button.closest('.composer')?.querySelector('textarea')?.value.trim() ?? ''
  if (!text) return
  const target = { path: composer.path, side: composer.side, line: composer.line }
  saveComposer(composer)
  const index = comments.findIndex(c => c.kind !== 'thread' && sameBox(c, composer))
  if (index < 0) return
  await sendNow(comments[index], document.querySelector(`[data-send-now="${index}"]`) ?? button)
}

const ghBadge = url =>
  url
    ? `<a class="badge gh" href="${esc(url)}" target="_blank" rel="noreferrer noopener" title="Open this thread on GitHub">GitHub ↗</a>`
    : '<span class="badge gh">GitHub</span>'

function threadComment(thread, note = '') {
  const range = thread.file ? { path: thread.path } : { path: thread.path, side: thread.side, ...(thread.start ? { start: thread.start } : {}), line: threadLine(thread) }
  return {
    kind: 'thread',
    ...(thread.file ? { file: true } : {}),
    ...range,
    text: thread.comments.map(c => `@${c.author}: ${c.body.trim().slice(0, 2000)}`).join('\n\n'),
    ...(note ? { note } : {}),
    code: thread.outdated || thread.file ? '' : codeAt(range),
    base: current?.parent,
    thread: { id: thread.id, url: thread.comments[0]?.url ?? '' },
  }
}

function refreshThread(thread) {
  rerenderFile(thread.path)
  renderHeader()
  renderCommentViews()
}

async function fixThread(thread, button, note = '') {
  const comment = threadComment(thread, note)
  button.disabled = true
  button.textContent = 'Sending…'
  const result = await deliver([comment]).catch(() => null)
  if (!result) {
    button.disabled = false
    button.textContent = 'Retry'
    showTip(button, "Claude Code isn't reachable")
    return
  }
  comments = comments.filter(c => c.thread?.id !== thread.id)
  threadNotes = threadNotes.filter(n => n.id !== thread.id)
  persistComments()
  saveDraft()
  sent = [...sent, { ...comment, sentAt: Date.now() }]
  store(`sent:${selected}`, sent)
  refreshThread(thread)
  showTip(document.querySelector('[data-act="review"]') ?? button, result.data?.queued ? 'Queued for Claude ✓' : 'Sent to Claude ✓')
}

async function resolveThread(thread, button) {
  const resolve = !thread.resolved
  button.disabled = true
  button.textContent = resolve ? 'Resolving…' : 'Reopening…'
  threadErrors.delete(thread.id)
  const result = await runAction({ type: 'thread-resolve', threadId: thread.id, resolve, branch: selected }).catch(() => null)
  if (result?.ok) {
    thread.resolved = resolve
    openResolved.delete(thread.id)
  } else threadErrors.set(thread.id, result ? (result.message ?? 'GitHub refused the change') : 'Claude Code did not answer')
  refreshThread(thread)
}

async function saveCommentEdit(thread, commentId, button) {
  const body = editingComments.get(commentId)?.trim()
  if (!body) return
  button.disabled = true
  button.textContent = 'Updating…'
  threadErrors.delete(thread.id)
  const result = await runAction({ type: 'thread-comment-edit', threadId: thread.id, commentId, body }).catch(() => null)
  if (result?.ok) {
    const index = thread.comments.findIndex(c => c.id === commentId)
    if (index >= 0 && result.data?.comment) thread.comments[index] = result.data.comment
    editingComments.delete(commentId)
  } else threadErrors.set(thread.id, result ? (result.message ?? 'GitHub refused the change') : 'Claude Code did not answer')
  refreshThread(thread)
}

async function replyOnGitHub(thread, button, body) {
  if (!body) return
  button.disabled = true
  button.textContent = 'Posting…'
  threadErrors.delete(thread.id)
  const result = await runAction({ type: 'thread-reply', threadId: thread.id, body }).catch(() => null)
  if (result?.ok) {
    if (result.data?.comment) thread.comments.push(result.data.comment)
    threadNotes = threadNotes.filter(n => n.id !== thread.id)
    saveDraft()
  } else threadErrors.set(thread.id, result ? (result.message ?? 'GitHub refused the reply') : 'Claude Code did not answer')
  refreshThread(thread)
}

function threadAct(button) {
  const thread = threadList().find(t => t.id === button.dataset.thread)
  const act = button.dataset.threadAct
  if (!thread) return
  if (act === 'toggle') {
    if (!openResolved.delete(thread.id)) openResolved.add(thread.id)
    refreshThread(thread)
  }
  if (act === 'add' || act === 'fix') {
    if (!noteAt(thread.id)) threadNotes.push({ id: thread.id, path: thread.path, text: comments.find(c => c.thread?.id === thread.id)?.note ?? '' })
    refreshThread(thread)
    saveDraft()
    const area = document.querySelector(`.thread-note[data-thread="${CSS.escape(thread.id)}"] textarea`)
    area?.focus()
    area?.setSelectionRange(area.value.length, area.value.length)
    return
  }
  if (act === 'note-add') {
    const note = noteAt(thread.id)?.text.trim() ?? ''
    comments = [...comments.filter(c => c.thread?.id !== thread.id), threadComment(thread, note)].sort(byPlace)
    threadNotes = threadNotes.filter(n => n.id !== thread.id)
    persistComments()
    refreshThread(thread)
    saveDraft()
  }
  if (act === 'note-cancel') {
    threadNotes = threadNotes.filter(n => n.id !== thread.id)
    refreshThread(thread)
    saveDraft()
  }
  if (act === 'note-reply') replyOnGitHub(thread, button, noteAt(thread.id)?.text.trim() ?? '')
  if (act === 'note-fix') fixThread(thread, button, noteAt(thread.id)?.text.trim() ?? '')
  if (act === 'remove') {
    comments = comments.filter(c => c.thread?.id !== thread.id)
    persistComments()
    refreshThread(thread)
  }
  if (act === 'resolve') resolveThread(thread, button)
  const commentId = button.dataset.comment
  if (act === 'edit-comment') {
    editingComments.set(commentId, thread.comments.find(c => c.id === commentId)?.body ?? '')
    openResolved.add(thread.id)
    refreshThread(thread)
    const area = document.querySelector(`textarea[data-edit-comment="${CSS.escape(commentId)}"]`)
    area?.focus()
    area?.setSelectionRange(area.value.length, area.value.length)
  }
  if (act === 'cancel-edit') {
    editingComments.delete(commentId)
    refreshThread(thread)
  }
  if (act === 'save-edit') saveCommentEdit(thread, commentId, button)
}

function insertSuggestion(composer, area) {
  if (!composer || !area) return
  const before = area.value.slice(0, area.selectionStart)
  const block = `${before && !before.endsWith('\n') ? '\n' : ''}\`\`\`suggestion\n${codeAt(composer)}\n\`\`\`\n`
  area.setRangeText(block, area.selectionStart, area.selectionEnd, 'end')
  area.focus()
  composer.text = area.value
  updateMirror(area)
  saveDraft()
}

// a suggestion block's code ends at its closing fence, or at the end of an unfinished block
const FENCE = /(?<=^|\n)```suggestion\n([\s\S]*?)(?=\n```|$(?![\s\S]))/g
// the comment text with its suggestion blocks highlighted, drawn behind the transparent textarea
function mirrorHtml(text, path) {
  const language = LANGUAGES[path?.split('.').pop()?.toLowerCase() ?? '']
  let html = ''
  let at = 0
  for (const match of text.matchAll(FENCE)) {
    const codeStart = match.index + '```suggestion\n'.length
    html += esc(text.slice(at, codeStart)) + highlight(match[1].split('\n'), language).join('\n')
    at = codeStart + match[1].length
  }
  // a trailing newline needs a character after it to take up its line
  return html + esc(text.slice(at)) + ' '
}

function updateMirror(area) {
  const mirror = area.previousElementSibling
  if (!mirror?.classList.contains('mirror')) return
  mirror.innerHTML = mirrorHtml(area.value, composerFor(area)?.path)
  mirror.scrollTop = area.scrollTop
}

// the suggestion block around the caret: Tab indents in it, elsewhere Tab moves focus
function suggestionAt(area) {
  for (const match of area.value.matchAll(FENCE)) {
    const start = match.index + '```suggestion\n'.length
    if (area.selectionStart >= start && area.selectionEnd <= start + match[1].length) return match[1]
  }
}

function indentUnit(code) {
  if (/^\t/m.test(code)) return '\t'
  const widths = [...code.matchAll(/^( +)\S/gm)].map(m => m[1].length)
  return ' '.repeat(widths.length ? Math.min(...widths) : 2)
}

function indent(area, code, outdent) {
  const unit = indentUnit(code)
  const { selectionStart: from, selectionEnd: to, value } = area
  if (!outdent && from === to) {
    area.setRangeText(unit, from, to, 'end')
    return
  }
  const lineStart = value.lastIndexOf('\n', from - 1) + 1
  const lines = value.slice(lineStart, to).split('\n')
  const changed = lines.map(line => (outdent ? line.replace(new RegExp(`^(\\t| {1,${unit.length}})`), '') : unit + line))
  const removedFirst = lines[0].length - changed[0].length
  area.setRangeText(changed.join('\n'), lineStart, to, 'select')
  if (from === to) area.setSelectionRange(Math.max(lineStart, from - removedFirst), Math.max(lineStart, from - removedFirst))
}

document.addEventListener('keydown', event => {
  const area = event.target.closest?.('.composer textarea')
  if (!area || event.key !== 'Tab' || event.metaKey || event.ctrlKey || event.altKey) return
  const code = suggestionAt(area)
  if (code === undefined) return
  event.preventDefault()
  indent(area, code, event.shiftKey)
  area.dispatchEvent(new Event('input', { bubbles: true }))
})

document.addEventListener('scroll', event => {
  if (event.target.matches?.('.editor textarea')) event.target.previousElementSibling.scrollTop = event.target.scrollTop
}, true)

function closeComposer(composer) {
  if (!composer) return
  composers = composers.filter(c => c !== composer)
  rerenderFile(composer.path)
  saveDraft()
}

function clearComments() {
  comments = []
  persistComments()
  renderAll()
}

async function waitForDelivery(id, seconds = 60) {
  for (let i = 0; i < seconds; i++) {
    const status = await api(`/action?id=${id}`).catch(() => null)
    if (status?.delivered) return status.result ?? { ok: true }
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  return null
}

const submitLabel = () => (state.untracked ? 'Open draft PR' : 'Submit as draft PR')

// labels of header buttons waiting for Claude Code, kept across header redraws
const busy = new Map()
const busyKey = button => `${button.dataset.act}:${button.dataset.number ?? selected}`
function setBusy(key, text) {
  if (text) busy.set(key, text)
  else busy.delete(key)
  renderHeader()
}
function showBusy() {
  for (const button of $('#header').querySelectorAll('[data-act]')) {
    const text = busy.get(busyKey(button))
    if (!text) continue
    button.textContent = text
    button.disabled = true
  }
}

async function askClaude(button, type) {
  const key = busyKey(button)
  const branch = selected
  setBusy(key, type === 'restack-branch' ? 'Restacking…' : 'Asking Claude…')
  const result = await runAction({ type, branch }).catch(() => null)
  if (!result?.ok) {
    setBusy(key, result?.message ?? 'Claude Code did not answer')
    setTimeout(() => setBusy(key), 5000)
    return
  }
  setBusy(key, result.data?.started ? 'Restacking…' : result.data?.queued ? 'Queued for Claude…' : 'Claude is on it…')
  // the label stays until the branch changes (a PR, a push, a commit, a restack)
  waiting.set(key, { branch, fp: rowFingerprint(branch) })
  setTimeout(() => waiting.delete(key) && setBusy(key), 10 * 60_000)
}

const waiting = new Map()
function rowFingerprint(branch) {
  const row = state.rows.find(r => r.branch === branch)
  return JSON.stringify([row?.pr?.number, row?.push, row?.dirty, row?.needsRestack])
}
function clearFinished() {
  for (const [key, { branch, fp }] of waiting) {
    if (rowFingerprint(branch) === fp) continue
    waiting.delete(key)
    busy.delete(key)
  }
}

async function setReady(button) {
  const key = busyKey(button)
  const ready = button.dataset.ready === 'true'
  setBusy(key, ready ? 'Marking ready…' : 'Converting…')
  let text = 'Failed'
  try {
    const result = await runAction({ type: 'pr-ready', number: Number(button.dataset.number), ready })
    if (!result) text = 'Waiting for Claude Code…'
    else if (!result.ok) $('#notice').textContent = `GitHub refused the change: ${result.message ?? 'unknown error'}`
    else text = ready ? 'Ready ✓' : 'Draft ✓'
  } catch {}
  setBusy(key, text)
  setTimeout(() => setBusy(key), 4000)
}

function finishReview(pendingAll) {
  const sentAt = Date.now()
  sent = [...sent, ...pendingAll.map(({ branch, ...c }) => ({ ...c, sentAt }))]
  applyReplies()
  store(`sent:${selected}`, sent)
  $('#summary').value = ''
  saveDraft()
  clearComments()
}

async function sendReview() {
  const button = document.querySelector('#submit [data-act="send"]')
  const summary = $('#summary').value.trim()
  const pendingAll = collect('comments')
    .filter(c => c.branch === selected)
    .map(({ index, ...comment }) => comment)
  if (summary) pendingAll.unshift({ kind: 'summary', path: 'Review', side: 'new', line: 0, text: summary, base: current?.parent, branch: selected })
  if (!pendingAll.length) {
    $('#summary').focus()
    return
  }
  const reset = (text, ms) =>
    setTimeout(() => {
      button.disabled = false
      button.innerHTML = `Send to Claude${SAVE_KEY}`
    }, ms) && (button.textContent = text)
  button.disabled = true
  button.textContent = 'Sending…'
  ensureIds(pendingAll)
  refreshFollowUps(pendingAll)
  let id
  try {
    ;({ id } = await api('/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: 'review',
        branch: selected,
        compareTo: current?.parent,
        includesUncommitted: !!current?.includeWorktree,
        comments: pendingAll,
      }),
    }))
  } catch {
    reset("Couldn't send: retry", 2500)
    return
  }
  button.textContent = 'Waiting for Claude Code…'
  const result = await waitForDelivery(id, 30)
  if (result) {
    finishReview(pendingAll)
    const queued = result.data?.queued
    button.textContent = queued ? 'Queued: Claude reads it after its current task ✓' : 'Delivered to Claude ✓'
    setTimeout(() => {
      $('#submit').hidden = true
      button.disabled = false
      button.innerHTML = `Send to Claude${SAVE_KEY}`
    }, queued ? 2500 : 1200)
    return
  }
  const cancel = await api('/action-cancel', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id }),
  }).catch(() => null)
  if (cancel?.delivered) {
    finishReview(pendingAll)
    reset('Delivered to Claude ✓', 1200)
    return
  }
  reset("Claude Code isn't reachable: your comments are kept, retry", 4000)
}

function navigate(step) {
  const order = stackRows()
  const next = order[order.findIndex(r => r.branch === selected) - step]
  if (next) select(next.branch)
}

function setPref(key, value) {
  prefs[key] = value
  store(key, value)
  if (key === 'format') {
    renderAll()
    return
  }
  expansions = new Map()
  loadDiff(true)
}

let fileInView
function markFileInView() {
  const mid = window.innerHeight / 2
  const card = [...document.querySelectorAll('#diff .file')].find(c => {
    const r = c.getBoundingClientRect()
    return r.top <= mid && r.bottom > mid
  })
  markFile(card?.dataset.file)
}
function markFile(path) {
  if (path === fileInView) return
  fileInView = path
  for (const item of document.querySelectorAll('#files .file-item')) {
    const on = item.dataset.goto === path
    item.classList.toggle('in-view', on)
    if (on) item.scrollIntoView({ block: 'nearest' })
  }
}
let inViewFrame
window.addEventListener('scroll', () => (inViewFrame ??= requestAnimationFrame(() => ((inViewFrame = undefined), markFileInView()))), { passive: true })
// the file under the pointer beats the middle of the window; leaving the diff keeps the last one
document.addEventListener('pointerover', e => {
  const path = e.target.closest?.('#diff .file')?.dataset.file
  if (path) markFile(path)
})

function scrollToFile(path) {
  const card = cardOf(path)
  if (card) window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - $('#header').offsetHeight - 8 })
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return
  } catch {}
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.className = 'offscreen'
  document.body.append(field)
  field.select()
  const ok = document.execCommand('copy')
  field.remove()
  if (!ok) throw new Error('copy refused')
}

function showTip(anchor, text) {
  const rect = anchor.getBoundingClientRect()
  const tip = document.createElement('div')
  tip.className = 'tip'
  tip.textContent = text
  document.body.append(tip)
  tip.style.setProperty('--x', `${rect.left + rect.width / 2}px`)
  tip.style.setProperty('--y', `${rect.bottom + 6}px`)
  anchor.classList.add('copied')
  setTimeout(() => {
    tip.remove()
    anchor.classList.remove('copied')
  }, 1400)
}

/* conversations */

let view = 'diff'
let conversationFilter = 'all'
let renderToken = 0
let conversationJumps = []
const conversationDrafts = new Map()
let foldedConversations = stored('conversations-folded', {})
// folded until something new happens in it
const isFolded = (chain, key) => (foldedConversations[key] ?? -1) >= lastActivity(chain)
const answerSig = a => (a ? `${a.status ?? ''}|${a.text ?? ''}|${a.to ?? ''}` : '')
const isUnread = c => hasAnswer(c) && c.readSig !== answerSig(c.answer)
const isWaiting = chain => !hasAnswer(chain.at(-1)) && !chain[0].dismissedAt
const chainKey = chain => `${chain[0].branch}|${chain[0].id}`
const lastActivity = chain => Math.max(...chain.map(c => Math.max(c.sentAt ?? 0, c.answeredAt ?? 0)))
const sentOf = branch => (branch === selected ? sent : stored(`sent:${branch}`, []))

// newest activity first: a reply from Claude or a follow-up moves the conversation up
function conversationChains() {
  const all = collect('sent')
  return stackRows()
    .flatMap(row => threadsOf(all.filter(c => c.branch === row.branch)))
    .filter(chain => shown(chain[0]))
    .sort((a, b) => lastActivity(b) - lastActivity(a))
}

const findChain = key => conversationChains().find(chain => chainKey(chain) === key)
const unreadCount = () => conversationChains().filter(chain => chain.some(isUnread)).length

function renderViewTabs() {
  const unread = unreadCount()
  $('#view-tabs').innerHTML = `<button data-act="view" data-view="diff" ${radio(view === 'diff')}>Diff</button><button data-act="view" data-view="conversations" ${radio(view === 'conversations')} title="Every comment you sent to Claude on this stack, with its answers">Conversations${unread ? ` <span class="count unread">${unread}</span>` : ''}</button>`
}

function setView(next) {
  if (view === next) return
  view = next
  document.body.classList.toggle('conversations-view', view === 'conversations')
  $('#conversations').hidden = view !== 'conversations'
  if (view === 'conversations') renderConversations()
  renderHeader()
  renderViewTabs()
  window.scrollTo(0, 0)
}

function markRead(chain, read = true) {
  const branch = chain[0].branch
  const ids = new Set(chain.map(c => c.id))
  const list = sentOf(branch)
  for (const c of list) if (ids.has(c.id)) c.readSig = read ? answerSig(c.answer) : undefined
  store(`sent:${branch}`, list)
}

function readButton(key, unread, always) {
  if (!unread && !always) return ''
  return `<button class="btn invisible" data-act="toggle-read" data-key="${esc(key)}" data-read="${unread ? 1 : 0}">${unread ? 'Mark as read' : 'Mark as unread'}</button>`
}

// what is on screen for a moment, clicked, focused or replied to counts as read; it keeps its marking until drawn again
function markReadKey(key) {
  const chain = findChain(key)
  if (!chain?.some(isUnread)) return
  markRead(chain)
  for (const el of document.querySelectorAll(`[data-read-key="${CSS.escape(key)}"] [data-act="toggle-read"]`)) {
    if (el.closest('.conversation')) Object.assign(el, { textContent: 'Mark as unread' }).dataset.read = '0'
    else el.remove()
  }
  const left = unreadCount()
  const count = document.querySelector('[data-filter="unread"] .count')
  if (count) count.textContent = String(left)
  if (!left) document.querySelector('[data-act="read-all"]')?.remove()
  renderViewTabs()
}

let readObserver
const readVisible = new Map()
const readTimers = new Map()

function watchUnread() {
  readObserver ??= new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        const key = entry.target.dataset.readKey
        const seen = entry.isIntersecting && (entry.intersectionRatio >= 0.6 || entry.intersectionRect.height >= window.innerHeight * 0.4)
        readVisible.set(key, seen)
        if (!seen || readTimers.has(key)) continue
        readTimers.set(
          key,
          setTimeout(() => {
            readTimers.delete(key)
            if (readVisible.get(key)) markReadKey(key)
          }, 1500),
        )
      }
    },
    { threshold: [0, 0.3, 0.6, 1] },
  )
  readObserver.disconnect()
  document.querySelectorAll('[data-read-key].unread').forEach(el => readObserver.observe(el))
}

function locationLabel(c) {
  if (c.kind === 'description') return 'PR description'
  if (c.kind === 'summary') return 'Review'
  if (isFile(c) || c.file) return `${c.path} (file)`
  return `${c.path}:${c.start && c.start !== c.line ? `${c.start}–${c.line}` : c.line}`
}

const replyBox = (key, dismissed) =>
  dismissed
    ? ''
    : `<div class="conversation-reply"><textarea data-reply-key="${esc(key)}" rows="1" placeholder="Reply to Claude…">${esc(conversationDrafts.get(key) ?? '')}</textarea>
        <button class="btn" data-act="conversation-reply" data-key="${esc(key)}">Send to Claude${SAVE_KEY}</button></div>`

function conversationCard(chain, key) {
  const root = chain[0]
  const leaf = chain.at(-1)
  const row = state.rows.find(r => r.branch === root.branch)
  const layer = row?.pr ? `#${row.pr.number} ${row.pr.title}` : root.branch
  const unread = chain.some(isUnread)
  conversationJumps.push(root)
  const status = isWaiting(chain) ? '<span class="badge pending">Waiting for Claude</span>' : answerBadge(leaf)
  const msgs = chain
    .map(c => {
      const a = c.answer
      const reply = a?.text
        ? `<div class="claude-reply${isUnread(c) ? ' new' : ''}"><strong>Claude</strong><div>${esc(a.text)}</div></div>`
        : a?.status === 'fixed'
          ? `<div class="claude-reply${isUnread(c) ? ' new' : ''}"><strong>Claude</strong><div class="muted">Addressed it without a reply.</div></div>`
          : ''
      return `<div class="msg"><div class="comment-head"><strong>You</strong>${refTag(c)}<span>${esc(timeAgo(c.sentAt))}</span></div>
        <div class="comment-body">${bodyWithSuggestions(c)}</div>${reply}</div>`
    })
    .join('')
  const reply = replyBox(key, root.dismissedAt)
  const folded = isFolded(chain, key)
  return `<article class="conversation${unread ? ' unread' : ''}${folded ? ' folded' : ''}" data-read-key="${esc(key)}">
    <div class="conversation-head" data-act="fold-conversation" data-key="${esc(key)}">
      <button class="btn icon invisible" data-act="fold-conversation" data-key="${esc(key)}" title="${folded ? 'Expand' : 'Collapse'}">${ICONS.chevron}</button>
      ${unread ? '<span class="unread-dot" title="New answer from Claude"></span>' : ''}
      <span class="layer" title="${esc(root.branch)}">${esc(layer)}</span>
      <code>${esc(locationLabel(root))}</code>
      ${status}${root.dismissedAt ? '<span class="badge">Dismissed</span>' : ''}
      <span class="spacer"></span>
      ${chain.some(hasAnswer) ? readButton(key, unread, true) : ''}
      <button class="btn invisible" data-act="dismiss-conversation" data-key="${esc(key)}" data-dismissed="${root.dismissedAt ? 0 : 1}">${root.dismissedAt ? 'Restore' : 'Dismiss'}</button>
      <button class="btn" data-jump="c${conversationJumps.length - 1}">Open in diff</button>
    </div>
    <div class="conversation-code" data-context="${esc(key)}"></div>
    ${msgs}${reply}
  </article>`
}

async function contextHtml(c, fileText) {
  if (c.kind === 'description') return c.quote ? `<blockquote>${esc(c.quote)}</blockquote>` : ''
  if (isFile(c) || c.file || !c.code) return ''
  const start = c.start ?? c.line
  const end = c.line
  let first = start
  let lines = c.code.split('\n')
  let note = ''
  if (c.side === 'new') {
    const text = await fileText(c.branch, c.path)
    const all = text?.replace(/\n$/, '').split('\n')
    if (all && all.slice(start - 1, end).join('\n') === c.code) {
      first = Math.max(1, start - 3)
      lines = all.slice(first - 1, Math.min(all.length, end + 3))
    } else if (all) note = '<div class="context-note">Changed since you commented: this is the code you commented on.</div>'
  }
  const language = LANGUAGES[c.path.split('.').pop()?.toLowerCase() ?? '']
  const rows = highlight(lines, language)
    .map((html, i) => {
      const n = first + i
      return `<tr class="${n >= start && n <= end ? 'commented' : ''}"><td class="ln">${n}</td><td class="code">${html || ' '}</td></tr>`
    })
    .join('')
  return `${note}<table class="diff unified"><colgroup><col class="num"><col></colgroup><tbody>${rows}</tbody></table>`
}

function renderConversations() {
  if (view !== 'conversations') return
  conversationJumps = []
  const chains = conversationChains()
  const counts = { all: chains.length, unread: chains.filter(c => c.some(isUnread)).length, waiting: chains.filter(isWaiting).length }
  const filtered = chains.filter(chain =>
    conversationFilter === 'unread' ? chain.some(isUnread) : conversationFilter === 'waiting' ? isWaiting(chain) : true,
  )
  // All: unread first, each part by latest activity, with a divider before the read ones
  const unreadFirst = conversationFilter === 'all' && filtered.some(c => c.some(isUnread))
  const shownChains = unreadFirst ? [...filtered.filter(c => c.some(isUnread)), ...filtered.filter(c => !c.some(isUnread))] : filtered
  const divideAt = unreadFirst ? shownChains.findIndex(c => !c.some(isUnread)) : -1
  const filter = (key, label) =>
    `<button data-act="conversation-filter" data-filter="${key}" ${radio(conversationFilter === key)}>${label} <span class="count">${counts[key]}</span></button>`
  const focused = document.activeElement?.dataset?.replyKey
  const caret = focused ? document.activeElement.selectionStart : 0
  $('#conversations').innerHTML = `<div class="conversations-bar">
      <strong>Conversations</strong>
      <span class="segmented" role="radiogroup" aria-label="Show conversations">${filter('all', 'All')}${filter('unread', 'Unread')}${filter('waiting', 'Waiting for Claude')}</span>
      <span class="spacer"></span>
      ${counts.unread ? '<button class="btn invisible" data-act="read-all">Mark all as read</button>' : ''}
      ${shownChains.length ? `<button class="btn" data-act="fold-all" data-fold="${shownChains.every(c => isFolded(c, chainKey(c))) ? 0 : 1}">${shownChains.every(c => isFolded(c, chainKey(c))) ? 'Expand all' : 'Collapse all'}</button>` : ''}
    </div>
    ${
      shownChains.map((chain, i) => (i && i === divideAt ? '<div class="read-divider"><span>Read</span></div>' : '') + conversationCard(chain, chainKey(chain))).join('') ||
      `<div class="empty-state">${
        chains.length ? 'Nothing here with this filter.' : 'Comments you send to Claude show up here with Claude’s answers, latest activity first.'
      }</div>`
    }`
  if (focused) {
    const area = document.querySelector(`textarea[data-reply-key="${CSS.escape(focused)}"]`)
    area?.focus()
    area?.setSelectionRange(caret, caret)
  }
  const token = ++renderToken
  const texts = new Map()
  const fileText = (branch, path) => {
    const key = `${branch}|${path}`
    if (!texts.has(key)) {
      const row = state.rows.find(r => r.branch === branch)
      const params = new URLSearchParams({ branch, path, worktree: row?.isCurrent ? '1' : '0' })
      texts.set(key, api(`/file?${params}`).then(r => r.text).catch(() => undefined))
    }
    return texts.get(key)
  }
  for (const chain of shownChains) {
    contextHtml(chain[0], fileText).then(html => {
      const box = token === renderToken && document.querySelector(`[data-context="${CSS.escape(chainKey(chain))}"]`)
      if (box) box.innerHTML = html
    })
  }
  watchUnread()
}

function foldConversations(chains, fold) {
  for (const chain of chains) {
    if (fold) foldedConversations[chainKey(chain)] = lastActivity(chain)
    else delete foldedConversations[chainKey(chain)]
  }
  store('conversations-folded', Object.keys(foldedConversations).length ? foldedConversations : undefined)
  renderAll()
}

function toggleRead(key, read) {
  const chain = findChain(key)
  if (!chain) return
  markRead(chain, read)
  renderAll()
}

function setDismissed(key, dismissed) {
  const chain = findChain(key)
  if (!chain) return
  const ids = new Set(chain.map(c => c.id))
  const list = sentOf(chain[0].branch)
  const at = dismissed ? Date.now() : undefined
  for (const c of list) if (ids.has(c.id)) c.dismissedAt = at
  store(`sent:${chain[0].branch}`, list)
  renderAll()
}

function readAll() {
  for (const chain of conversationChains()) if (chain.some(isUnread)) markRead(chain)
  renderAll()
}

async function replyFromConversation(key, button) {
  const chain = findChain(key)
  const area = document.querySelector(`textarea[data-reply-key="${CSS.escape(key)}"]`)
  const text = area?.value.trim() ?? ''
  if (!chain || !text) {
    area?.focus()
    return
  }
  const branch = chain[0].branch
  const parent = chain.at(-1)
  const comment = {
    path: parent.path,
    ...(parent.kind ? { kind: parent.kind } : {}),
    side: parent.side,
    ...(parent.start ? { start: parent.start } : {}),
    line: parent.line,
    text,
    replyTo: parent.id,
  }
  button.disabled = true
  button.textContent = 'Sending…'
  const result = await deliver([comment], branch).catch(() => null)
  if (!result) {
    button.disabled = false
    button.textContent = 'Retry sending'
    showTip(button, "Claude Code isn't reachable: your reply is kept")
    return
  }
  const next = [...sentOf(branch), { ...comment, sentAt: Date.now() }]
  if (branch === selected) sent = next
  store(`sent:${branch}`, next)
  markRead(chain)
  conversationDrafts.delete(key)
  renderAll()
  showTip(document.querySelector(`[data-read-key="${CSS.escape(key)}"]`) ?? button, result.data?.queued ? 'Queued for Claude ✓' : 'Sent to Claude ✓')
}

/* reviewer picker */

let picker = null

async function runAction(body) {
  const { id } = await api('/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return waitForDelivery(id)
}

function avatar(person) {
  const url = typeof person.avatarUrl === 'string' && MEDIA_HOSTS.test(person.avatarUrl) ? person.avatarUrl : ''
  return url ? `<img class="avatar" src="${esc(url)}" alt="">` : '<span class="avatar"></span>'
}

function renderPicker() {
  const box = $('#picker')
  if (!picker) {
    box.hidden = true
    return
  }
  renderPickerList(box)
  markActive()
}

function markActive() {
  const rows = [...document.querySelectorAll('#picker [data-person]')]
  if (picker.active !== undefined) picker.active = Math.max(0, Math.min(picker.active, rows.length - 1))
  rows.forEach((row, i) => row.classList.toggle('active', i === picker.active))
  rows[picker.active]?.scrollIntoView({ block: 'nearest' })
}

function renderPickerList(box) {
  const list = box.querySelector('.picker-list')
  const foot = box.querySelector('.picker-foot')
  if (picker.kind === 'labels') return renderLabelPicker(list, foot)
  if (picker.error) {
    list.innerHTML = `<div class="empty-note">${esc(picker.error)}</div>`
    return
  }
  if (!picker.data) {
    list.innerHTML = '<div class="empty-note">Loading people from GitHub…</div>'
    return
  }
  const query = picker.query.toLowerCase()
  const matches = p => !query || p.login.toLowerCase().includes(query) || (p.name ?? '').toLowerCase().includes(query)
  const reviewed = new Map(picker.data.reviewed.map(r => [r.login, r.state]))
  const seen = new Set()
  const take = people =>
    people.filter(p => {
      if (seen.has(p.login) || !matches(p)) return false
      seen.add(p.login)
      return true
    })
  const sections = [
    ['Suggestions', take(picker.data.suggestions)],
    ['Requested', take(picker.data.requested)],
    ['Everyone else', take([...picker.data.users, ...picker.extra])],
  ]
  const row = p => {
    const state = reviewed.get(p.login)
    return `<div class="person${picker.selected.has(p.login) ? ' selected' : ''}" data-person="${esc(p.login)}">
      <span class="check">${picker.selected.has(p.login) ? '✓' : ''}</span>${avatar(p)}
      <span><strong>${esc(p.login)}</strong> <span class="muted">${esc(p.name ?? '')}</span>
      ${state ? `<br><span class="muted small">${esc((REVIEW_STATES[state] ?? REVIEW_STATES.COMMENTED)[1])}: select to re-request</span>` : ''}</span></div>`
  }
  list.innerHTML =
    sections
      .filter(([, people]) => people.length)
      .map(([title, people]) => `<div class="picker-section">${title}</div>${people.map(row).join('')}`)
      .join('') || `<div class="empty-note">${picker.searching ? 'Searching…' : 'Nobody found.'}</div>`
  const added = [...picker.selected].filter(l => !picker.initial.has(l)).length
  const removed = [...picker.initial].filter(l => !picker.selected.has(l)).length
  foot.textContent = added || removed ? `${added} to add, ${removed} to remove: applied when you close this` : 'Close to apply'
}

function showPicker(button, title, placeholder) {
  const rect = button.getBoundingClientRect()
  const box = $('#picker')
  box.hidden = false
  box.style.setProperty('--top', `${rect.bottom + 6}px`)
  box.style.setProperty('--left', `${Math.max(8, Math.min(rect.left, window.innerWidth - 380))}px`)
  box.querySelector('.picker-head strong').textContent = title
  box.querySelector('input').placeholder = placeholder
  box.querySelector('input').value = ''
  box.querySelector('input').focus()
}

function renderLabelPicker(list, foot) {
  if (!picker.data) {
    list.innerHTML = `<div class="empty-note">${esc(picker.error ?? 'Loading labels from GitHub…')}</div>`
    return
  }
  const query = picker.query.toLowerCase()
  const shown = picker.data.filter(l => !query || l.name.toLowerCase().includes(query) || (l.description ?? '').toLowerCase().includes(query))
  list.innerHTML =
    shown
      .map(
        l => `<div class="person${picker.selected.has(l.name) ? ' selected' : ''}" data-person="${esc(l.name)}">
      <span class="check">${picker.selected.has(l.name) ? '✓' : ''}</span><span class="label-dot" data-color="${/^[0-9a-f]{6}$/i.test(l.color) ? l.color : '8b949e'}"></span>
      <span><strong>${esc(l.name)}</strong>${l.description ? `<br><span class="muted small">${esc(l.description)}</span>` : ''}</span></div>`,
      )
      .join('') || '<div class="empty-note">No label found.</div>'
  for (const dot of list.querySelectorAll('.label-dot')) dot.style.setProperty('--label', `#${dot.dataset.color}`)
  const added = [...picker.selected].filter(l => !picker.initial.has(l)).length
  const removed = [...picker.initial].filter(l => !picker.selected.has(l)).length
  foot.textContent = added || removed ? `${added} to add, ${removed} to remove: applied when you close this` : 'Close to apply'
}

let repoLabels = null

async function openLabelPicker(button) {
  showPicker(button, 'Apply labels', 'Filter labels')
  const number = Number(button.dataset.number)
  const current = new Set((state.rows.find(r => r.pr?.number === number)?.pr?.labels ?? []).map(l => l.name))
  picker = { kind: 'labels', number, query: '', selected: new Set(current), initial: current, data: repoLabels }
  renderPicker()
  const result = await runAction({ type: 'labels-load' }).catch(() => null)
  if (picker?.number !== number || picker.kind !== 'labels') return
  if (result?.ok) picker.data = repoLabels = result.data
  else if (!picker.data) picker.error = result?.message ?? 'Claude Code did not answer.'
  renderPicker()
}

async function openPicker(button) {
  showPicker(button, 'Request up to 15 reviewers', 'Find a user')
  const number = Number(button.dataset.number)
  const pr = state.rows.find(r => r.pr?.number === number)?.pr
  const requested = new Set((pr?.reviewers ?? []).filter(r => r.state === 'REQUESTED').map(r => r.name))
  const cached = state.people ?? []
  // shows the people seen before right away; GitHub's answer replaces them
  const data = cached.length ? { suggestions: [], requested: cached.filter(p => requested.has(p.login)), reviewed: [], users: cached } : null
  picker = { number, query: '', selected: new Set(requested), initial: requested, extra: [], data }
  renderPicker()
  const result = await runAction({ type: 'reviewers-load', number }).catch(() => null)
  if (picker?.number !== number) return
  if (!result?.ok) {
    if (!picker.data) picker.error = result?.message ?? 'Claude Code did not answer.'
  } else {
    const added = [...picker.selected].filter(l => !picker.initial.has(l))
    const removed = new Set([...picker.initial].filter(l => !picker.selected.has(l)))
    picker.data = result.data
    picker.initial = new Set(result.data.requested.map(p => p.login))
    picker.selected = new Set([...picker.initial, ...added].filter(l => !removed.has(l)))
    remember([...result.data.suggestions, ...result.data.requested, ...result.data.users])
  }
  renderPicker()
}

function remember(people) {
  state.people = [...people, ...(state.people ?? [])].filter((p, i, list) => p?.login && list.findIndex(o => o.login === p.login) === i)
}

let searchTimer

function searchPicker(query) {
  picker.query = query
  picker.active = query ? 0 : undefined
  renderPicker()
  clearTimeout(searchTimer)
  if (!query || !picker.data || picker.kind === 'labels') return
  searchTimer = setTimeout(async () => {
    picker.searching = true
    renderPicker()
    const result = await runAction({ type: 'reviewers-load', number: picker.number, query }).catch(() => null)
    if (!picker) return
    picker.searching = false
    if (result?.ok) {
      picker.extra = [...picker.extra, ...result.data.users]
      remember(result.data.users)
    }
    renderPicker()
  }, 350)
}

async function closePicker() {
  if (!picker) return
  const { kind, number, selected, initial, data } = picker
  picker = null
  renderPicker()
  const add = [...selected].filter(l => !initial.has(l))
  const remove = [...initial].filter(l => !selected.has(l))
  if (!add.length && !remove.length) return
  if (kind === 'labels') updateLabels(number, data, add, remove)
  else updateReviewers(number, add, remove)
}

async function updateLabels(number, known, add, remove) {
  $('#notice').textContent = 'Updating labels on GitHub…'
  const before = state
  state = {
    ...state,
    rows: state.rows.map(row => {
      if (row.pr?.number !== number) return row
      const kept = (row.pr.labels ?? []).filter(l => !remove.includes(l.name))
      return { ...row, pr: { ...row.pr, labels: [...kept, ...known.filter(l => add.includes(l.name))] } }
    }),
  }
  renderHeader()
  const result = await runAction({ type: 'labels-set', number, add, remove }).catch(() => null)
  if (!result?.ok && state.version === before.version) {
    state = before
    renderHeader()
  }
  $('#notice').textContent = !result
    ? 'Claude Code did not answer: labels were not changed.'
    : result.ok
      ? ''
      : `GitHub refused the label change: ${result.message ?? 'unknown error'}`
}

async function updateReviewers(number, add, remove) {
  $('#notice').textContent = 'Updating reviewers on GitHub…'
  const before = state
  state = {
    ...state,
    rows: state.rows.map(row => {
      if (row.pr?.number !== number) return row
      const kept = (row.pr.reviewers ?? []).filter(r => !remove.includes(r.name)).map(r => (add.includes(r.name) ? { ...r, state: 'REQUESTED' } : r))
      return { ...row, pr: { ...row.pr, reviewers: [...kept, ...add.filter(name => !kept.some(r => r.name === name)).map(name => ({ name, state: 'REQUESTED' }))] } }
    }),
  }
  renderHeader()
  const result = await runAction({ type: 'reviewers-set', number, add, remove }).catch(() => null)
  if (!result?.ok && state.version === before.version) {
    state = before
    renderHeader()
  }
  $('#notice').textContent = !result
    ? 'Claude Code did not answer: reviewers were not changed.'
    : result.ok
      ? ''
      : `GitHub refused the reviewer change: ${result.message ?? 'unknown error'}`
}

/* events */

document.addEventListener('click', event => {
  const t = event.target
  const readEl = t.closest('[data-read-key]')
  if (readEl && !t.closest('[data-act="toggle-read"]')) markReadKey(readEl.dataset.readKey)
  if (t.closest('td.ln[data-line]') || t.closest('a.badge.gh')) return
  if (picker && !t.closest('#picker') && !t.closest('[data-act="reviewers"], [data-act="labels"]')) closePicker()
  if (versionsOpen && !t.closest('.version-menu')) {
    versionsOpen = false
    renderHeader()
  }
  const person = t.closest('#picker [data-person]')
  if (person && picker?.data) {
    const login = person.dataset.person
    if (picker.selected.has(login)) picker.selected.delete(login)
    else if (picker.kind === 'labels' || picker.selected.size < 15) picker.selected.add(login)
    picker.active = [...document.querySelectorAll('#picker [data-person]')].indexOf(person)
    renderPicker()
    $('#picker input').focus()
    return
  }
  const code = t.closest('#diff td.code:not(.empty)')
  if (code && window.getSelection()?.isCollapsed !== false) {
    let ln = code.previousElementSibling
    if (!ln?.dataset.line) ln = ln?.previousElementSibling
    if (ln?.dataset.line) {
      const at = cellTarget(ln)
      const last = lastBox()
      const extend = event.shiftKey && last && last.path === at.path && last.side === at.side
      const start = extend ? Math.min(last.start, at.line) : at.line
      const end = extend ? Math.max(last.line, at.line) : at.line
      if (extend) composers = composers.filter(c => c !== last)
      const carry = extend ? last.text : undefined
      openComposer({ ...at, start, line: end, text: carry })
      return
    }
  }
  const head = t.closest('.file-head')
  const headToggle =
    head && !t.closest('button, label, input, a') && window.getSelection()?.isCollapsed !== false ? head.querySelector('[data-collapse]') : null
  const el = headToggle ?? t.closest('[data-uncommitted],[data-branch],[data-nav],[data-format],[data-act],[data-show],[data-expand],[data-collapse],[data-copy],[data-file-comment],[data-goto],[data-edit],[data-remove],[data-dismiss],[data-restore],[data-jump],[data-describe-edit],[data-send-now],[data-remove-at],[data-thread-act],[data-changes],[data-commit],[data-version]')
  if (!t.closest('#submit') && !t.closest('[data-act="review"]')) $('#submit').hidden = true
  if (!el) return
  const d = el.dataset
  if (d.threadAct) return threadAct(el)
  if (d.changes) return toggleChanges(d.changes)
  if (d.commit !== undefined) return showCommit(d.commit)
  if (d.version) return showVersion(Number(d.version))
  if (d.branch !== undefined && !el.classList.contains('trunk')) {
    setView('diff')
    select(d.branch)
  }
  if (d.nav) navigate(Number(d.nav))
  if (d.format) setPref('format', d.format)
  if (d.uncommitted) setPref('uncommitted', d.uncommitted)
  if (d.show) {
    shownHeavy.add(d.show)
    rerenderFile(d.show)
  }
  if (d.expand !== undefined) expand(el.closest('.file').dataset.file, d.expand)
  if (d.collapse) {
    const file = files.find(f => f.path === d.collapse)
    if (!file) return
    const wasClosed = isCollapsed(file)
    if (event.altKey) {
      collapsed = new Set(wasClosed ? files.filter(isViewed).map(f => `open:${f.path}`) : files.map(f => f.path))
      renderAll()
      scrollToFile(file.path)
      return
    }
    collapsed.delete(file.path)
    collapsed.delete(`open:${file.path}`)
    if (!wasClosed) collapsed.add(file.path)
    else if (isViewed(file)) collapsed.add(`open:${file.path}`)
    rerenderFile(file.path)
    if (!wasClosed && cardOf(file.path).getBoundingClientRect().top < 0) scrollToFile(file.path)
    renderHeader()
  }
  if (d.copy) {
    copyText(d.copy).then(
      () => showTip(el, 'Copied to clipboard'),
      () => showTip(el, "Couldn't copy"),
    )
  }
  if (d.fileComment) {
    const file = files.find(f => f.path === d.fileComment)
    if (file && isCollapsed(file)) {
      collapsed.delete(file.path)
      if (isViewed(file)) collapsed.add(`open:${file.path}`)
    }
    openComposer({ path: d.fileComment, kind: 'file' })
  }
  if (d.goto) {
    const file = files.find(f => f.path === d.goto)
    if (file && isCollapsed(file)) {
      collapsed.delete(file.path)
      if (isViewed(file)) collapsed.add(`open:${file.path}`)
      rerenderFile(file.path)
    }
    scrollToFile(d.goto)
  }
  if (d.edit) {
    const comment = comments[Number(d.edit)]
    if (comment) openComposer(comment)
  }
  if (d.remove) {
    const [comment] = comments.splice(Number(d.remove), 1)
    persistComments()
    if (comment) rerenderFile(comment.path)
    renderHeader()
    renderCommentViews()
    renderDescriptionThreads()
  }
  if (d.dismiss) {
    const root = sent[Number(d.dismiss)]
    const gone = new Set(threadsOf(sent).find(chain => chain[0] === root)?.map(c => c.id))
    const dismissedAt = Date.now()
    sent = sent.map(c => (c === root || (c.id && gone.has(c.id)) ? { ...c, dismissedAt } : c))
    store(`sent:${selected}`, sent)
    if (comments.some(c => gone.has(c.replyTo)) || composers.some(c => gone.has(c.replyTo))) {
      comments = comments.filter(c => !gone.has(c.replyTo))
      composers = composers.filter(c => !gone.has(c.replyTo))
      persistComments()
      saveDraft()
      renderHeader()
    }
    if (root) rerenderFile(root.path)
    renderCommentViews()
    renderDescriptionThreads()
  }
  if (d.restore) {
    const root = sent[Number(d.restore)]
    const back = new Set(threadsOf(sent).find(chain => chain[0] === root)?.map(c => c.id))
    sent = sent.map(c => (c === root || (c.id && back.has(c.id)) ? { ...c, dismissedAt: undefined } : c))
    store(`sent:${selected}`, sent)
    if (root) rerenderFile(root.path)
    renderCommentViews()
    renderDescriptionThreads()
  }
  if (d.removeAt !== undefined) {
    const target = jumps[Number(d.removeAt)]
    if (!target) return
    if (target.branch === selected) {
      comments.splice(target.index, 1)
      persistComments()
    } else {
      const list = stored(`comments:${target.branch}`, [])
      list.splice(target.index, 1)
      store(`comments:${target.branch}`, list.length ? list : undefined)
    }
    renderAll()
    return
  }
  if (d.jump) {
    const target = d.jump.startsWith('c') ? conversationJumps[Number(d.jump.slice(1))] : jumps[Number(d.jump)]
    $('#submit').hidden = true
    setView('diff')
    if (target) jumpTo(target)
  }
  if (d.act === 'versions-reset') {
    versionsOpen = false
    return pickVersions(0, current?.versions?.at(-1)?.number)
  }
  if (d.act === 'versions') {
    versionsOpen = !versionsOpen
    renderHeader()
    return document.querySelector('.version-popover input:checked')?.focus()
  }
  if (d.act === 'comments') {
    renderCommentViews()
    $('#comments-panel').hidden = !$('#comments-panel').hidden
  }
  if (d.act === 'close-comments') $('#comments-panel').hidden = true
  if (d.act === 'view') {
    $('#comments-panel').hidden = true
    setView(d.view)
  }
  if (d.act === 'comments-tab' || d.act === 'gh-filter') {
    if (d.act === 'comments-tab') commentsTab = d.tab
    else ghFilter = d.filter
    renderCommentViews()
  }
  if (d.act === 'conversation-filter') {
    conversationFilter = d.filter
    renderConversations()
  }
  if (d.act === 'read-all') readAll()
  if (d.act === 'toggle-read') toggleRead(d.key, d.read === '1')
  if (d.act === 'dismiss-conversation') setDismissed(d.key, d.dismissed === '1')
  if (d.act === 'conversation-reply') replyFromConversation(d.key, el)
  if (d.act === 'fold-conversation') {
    const chain = findChain(d.key)
    if (chain) foldConversations([chain], !isFolded(chain, d.key))
  }
  if (d.act === 'fold-all') {
    const chains = conversationChains().filter(chain =>
      conversationFilter === 'unread' ? chain.some(isUnread) : conversationFilter === 'waiting' ? isWaiting(chain) : true,
    )
    foldConversations(chains, d.fold === '1')
  }
  if (d.act === 'clear-sent') {
    for (const row of stackRows()) store(`sent:${row.branch}`, undefined)
    sent = []
    renderAll()
  }
  if (d.act === 'pr-ready') setReady(el)
  if (d.act === 'submit-branch' || d.act === 'push-branch' || d.act === 'commit-branch' || d.act === 'restack-branch') askClaude(el, d.act)
  if (d.act === 'rerequest') updateReviewers(Number(d.number), [d.name], [])
  if (d.act === 'reviewers' || d.act === 'labels') {
    if (picker) closePicker()
    else if (d.act === 'labels') openLabelPicker(el)
    else openPicker(el)
  }
  if (d.act === 'describe') openDescribe(el.dataset.quote ?? descriptionSelection())
  if (d.act === 'describe-save') saveDescribe()
  if (d.act === 'describe-send' && $('#description .composer textarea')?.value.trim()) {
    saveDescribe()
    const index = comments.length - 1
    sendNow(comments[index], document.querySelector(`[data-send-now="${index}"]`) ?? el)
  }
  if (d.act === 'describe-cancel') {
    describing = null
    renderDescriptionThreads()
    saveDraft()
  }
  if (d.describeEdit !== undefined) openDescribe('', Number(d.describeEdit))
  if (d.act === 'compare-message') {
    prefs.compareMessage = !prefs.compareMessage
    store('compareMessage', prefs.compareMessage)
    renderDescription()
  }
  if (d.act === 'toggle-description') {
    descriptionOpen = !descriptionOpen
    renderDescription()
  }
  if (d.act === 'send-now') sendComposerNow(el, composerFor(el))
  if (d.sendNow !== undefined) {
    const comment = comments[Number(d.sendNow)]
    if (comment) sendNow(comment, el)
  }
  if (d.act === 'save') saveComposer(composerFor(el))
  if (d.act === 'cancel') closeComposer(composerFor(el))
  if (d.act === 'suggest') insertSuggestion(composerFor(el), el.closest('.composer')?.querySelector('textarea'))
  if (d.act === 'collapse-all' && shownChangePaths()) {
    const paths = shownChangePaths()
    const close = !paths.every(p => closedChanges.has(p))
    for (const path of paths) close ? closedChanges.add(path) : closedChanges.delete(path)
    syncChanges()
  } else if (d.act === 'collapse-all') {
    const allClosed = files.every(isCollapsed)
    collapsed = new Set(allClosed ? files.filter(isViewed).map(f => `open:${f.path}`) : files.map(f => f.path))
    renderAll()
  }
  if (d.act === 'review') {
    renderCommentViews()
    $('#submit').hidden = !$('#submit').hidden
    if (!$('#submit').hidden) $('#summary').focus()
  }
  if (d.act === 'send') sendReview()
  if (d.act === 'discard') {
    clearComments()
    $('#submit').hidden = true
  }
})

let drag = null

const cellTarget = cell => ({ path: cell.dataset.path, side: cell.dataset.side, line: Number(cell.dataset.line) })

function paintDrag() {
  const from = Math.min(drag.start, drag.end)
  const to = Math.max(drag.start, drag.end)
  for (const cell of document.querySelectorAll('#diff td.ln[data-line]')) {
    const at = cellTarget(cell)
    cell.classList.toggle('in-range', at.path === drag.path && at.side === drag.side && from <= at.line && at.line <= to)
  }
}

document.addEventListener('mousedown', event => {
  const describe = event.target.closest('[data-act="describe"]')
  if (describe) describe.dataset.quote = descriptionSelection()
  const cell = event.button === 0 && event.target.closest('#diff td.ln[data-line]')
  if (!cell) return
  event.preventDefault()
  const at = cellTarget(cell)
  const last = lastBox()
  const extend = event.shiftKey && last && last.path === at.path && last.side === at.side
  if (extend) composers = composers.filter(c => c !== last)
  drag = { path: at.path, side: at.side, start: extend ? last.start : at.line, end: at.line, text: extend ? last.text : undefined }
  document.body.classList.add('selecting')
  paintDrag()
})

document.addEventListener('mouseover', event => {
  if (!drag) return
  const row = event.target.closest('#diff tr')
  const cell = [...(row?.querySelectorAll('td.ln[data-line]') ?? [])].find(
    c => c.dataset.path === drag.path && c.dataset.side === drag.side,
  )
  if (!cell) return
  const at = cellTarget(cell)
  if (at.path !== drag.path || at.side !== drag.side || at.line === drag.end) return
  drag.end = at.line
  paintDrag()
})

document.addEventListener('mouseup', () => {
  if (!drag) return
  const { path, side, start, end, text } = drag
  drag = null
  document.body.classList.remove('selecting')
  openComposer({ path, side, start: Math.min(start, end), line: Math.max(start, end), text })
})

document.addEventListener('change', event => {
  const t = event.target
  if (t.dataset.versionPick) {
    const n = Number(t.value)
    const view = versionView ?? { from: prefs.compare === 'trunk' ? -1 : 0, to: current.versions.at(-1)?.number }
    if (t.dataset.versionPick === 'to') return pickVersions(view.from < 0 && n !== view.to ? 0 : Math.min(view.from, n - 1), n)
    return pickVersions(n, view.to)
  }
  if (t.dataset.viewed) {
    const file = files.find(f => f.path === t.dataset.viewed)
    if (!file) return
    store(viewedKey(file), t.checked)
    collapsed.delete(file.path)
    collapsed.delete(`open:${file.path}`)
    rerenderFile(file.path)
    renderSidebar()
    renderHeader()
    if (t.checked && cardOf(file.path).getBoundingClientRect().top < $('#header').offsetHeight) scrollToFile(file.path)
  }
  if (t.dataset.toggle === 'whitespace') setPref('whitespace', !t.checked)
  if (t.dataset.toggle === 'show-sent') {
    prefs.showSent = t.checked
    store('showSent', t.checked ? undefined : false)
    renderDiff()
  }
  if (t.dataset.toggle === 'show-dismissed') {
    prefs.showDismissed = t.checked
    store('showDismissed', t.checked || undefined)
    renderDiff()
    renderCommentViews()
    renderDescriptionThreads()
  }
})

document.addEventListener('keydown', event => {
  if ($('#lightbox').open) return
  if (event.key === 'Escape' && versionsOpen) {
    versionsOpen = false
    renderHeader()
    return $('[data-act="versions"]')?.focus()
  }
  if (event.target.closest('#picker input')) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      picker.active = (picker.active ?? -1) + step
      markActive()
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      $('#picker .person.active')?.click()
    }
    if (event.key === 'Escape') closePicker()
    return
  }
  if (event.key === 'Enter' && event.shiftKey && (event.metaKey || event.ctrlKey) && event.target.closest('.composer textarea')) {
    event.preventDefault()
    event.target.closest('.composer').querySelector('[data-act="send-now"], [data-act="describe-send"], [data-thread-act="note-fix"]')?.click()
    return
  }
  if (event.target.closest('#description .composer textarea')) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) saveDescribe()
    if (event.key === 'Escape') {
      describing = null
      renderDescriptionThreads()
      saveDraft()
    }
    return
  }
  const noteArea = event.target.closest('.thread-note textarea')
  if (noteArea) {
    const id = noteArea.closest('.thread-note').dataset.thread
    const act = event.key === 'Escape' ? 'note-cancel' : event.key === 'Enter' && (event.metaKey || event.ctrlKey) ? 'note-add' : ''
    if (act) threadAct({ dataset: { thread: id, threadAct: act } })
    return
  }
  if (event.target.closest('.composer textarea')) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) saveComposer(composerFor(event.target))
    if (event.key === 'Escape') closeComposer(composerFor(event.target))
    return
  }
  if (event.target.closest('textarea, input')) {
    if (event.target.id === 'summary' && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) sendReview()
    if (event.key === 'Escape') $('#submit').hidden = true
    return
  }
  if (event.key === 'Escape') {
    $('#submit').hidden = true
    closePicker()
  }
  if (event.key === '[') navigate(-1)
  if (event.key === ']') navigate(1)
})

document.addEventListener('input', event => {
  const area = event.target
  if (area.id === 'summary') saveDraft()
  if (area.closest?.('.thread-note')) {
    const note = noteAt(area.closest('.thread-note').dataset.thread)
    if (note) note.text = area.value
    saveDraft()
  } else if (area.closest?.('#description .composer') && describing) {
    describing.text = area.value
    saveDraft()
  } else if (composerFor(area)) {
    composerFor(area).text = area.value
    updateMirror(area)
    saveDraft()
  }
  if (event.target.closest('#picker input') && picker) searchPicker(event.target.value.trim())
})

window.addEventListener('resize', () => document.documentElement.style.setProperty('--header-height', `${$('#header').offsetHeight}px`))

let deferred = null

const isTyping = () =>
  !!(composers.length || threadNotes.length || describing || document.activeElement?.matches('textarea, input:not([type=checkbox])'))

function flushState() {
  if (!deferred || (renderedKey && isTyping())) return
  const { restarted, threadsWere } = deferred
  deferred = null
  if (applyReplies() && renderedKey) renderAll()
  const threadsChanged = JSON.stringify(selectedRow()?.pr?.threads) !== threadsWere
  loadDiff(restarted).then(() => threadsChanged && !restarted && renderAll())
}

// change views come from cached HTML, so collapsed files are re-applied whenever they are drawn
const shownChangePaths = () => (commitView || versionView ? [...document.querySelectorAll('#commit-view [data-changes-file]')].map(d => d.dataset.changesFile) : null)
function syncChanges() {
  document.querySelectorAll('[data-changes-file]').forEach(d => (d.open = !closedChanges.has(d.dataset.changesFile)))
  const paths = shownChangePaths()
  const button = document.querySelector('[data-act="collapse-all"]')
  const label = paths?.length && paths.every(p => closedChanges.has(p)) ? 'Expand all' : 'Collapse all'
  if (paths && button && button.textContent !== label) button.textContent = label
}
new MutationObserver(syncChanges).observe(document.body, { childList: true, subtree: true })
document.addEventListener('click', event => {
  const block = event.target.closest('summary.changes-file')?.parentElement
  if (!block) return
  event.preventDefault()
  const path = block.dataset.changesFile
  if (!closedChanges.delete(path)) closedChanges.add(path)
  syncChanges()
})

// GitHub signs image URLs in private repos for 5 minutes, so opening one in a tab later is a 404.
// The page already has the image loaded: enlarging it here needs no new request.
document.addEventListener('click', event => {
  const lightbox = $('#lightbox')
  if (event.target.closest('#lightbox')) return lightbox.close()
  const link = event.target.closest('a')
  const img = link?.querySelector('img')
  if (!img || img.src !== link.href || event.metaKey || event.ctrlKey || event.shiftKey) return
  event.preventDefault()
  const large = lightbox.querySelector('img')
  large.src = img.src
  large.alt = img.alt
  lightbox.showModal()
})

document.addEventListener('focusin', event => {
  const readEl = event.target.closest?.('[data-read-key]')
  if (readEl && !event.target.closest('[data-act="toggle-read"]')) markReadKey(readEl.dataset.readKey)
  const field = event.target.closest?.('.reply-field input')
  if (!field) return
  if (field.dataset.replyField !== undefined) {
    const parent = sent[Number(field.dataset.replyField)]
    if (parent) openComposer({ path: parent.path, kind: parent.kind, side: parent.side, start: parent.start, line: parent.line, replyTo: parent.id })
  } else {
    threadAct({ dataset: { thread: field.dataset.noteField, threadAct: 'add' } })
  }
})

document.addEventListener('input', event => {
  const id = event.target.dataset?.editComment
  if (id) editingComments.set(id, event.target.value)
})

document.addEventListener('keydown', event => {
  const id = event.target.dataset?.editComment
  if (!id) return
  const act = event.key === 'Escape' ? 'cancel-edit' : event.key === 'Enter' && (event.metaKey || event.ctrlKey) ? 'save-edit' : ''
  if (!act) return
  event.preventDefault()
  event.stopPropagation()
  event.target.closest('.gh-edit').querySelector(`[data-thread-act="${act}"]`)?.click()
}, true)

document.addEventListener('input', event => {
  const key = event.target.dataset?.replyKey
  if (key) conversationDrafts.set(key, event.target.value)
})

document.addEventListener('keydown', event => {
  const key = event.target.dataset?.replyKey
  if (!key || event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
  event.preventDefault()
  const button = document.querySelector(`[data-act="conversation-reply"][data-key="${CSS.escape(key)}"]`)
  if (button && !button.disabled) replyFromConversation(key, button)
})

document.addEventListener('focusout', () => setTimeout(flushState, 0))
setInterval(flushState, 1000)

async function poll() {
  for (;;) {
    try {
      const next = await api(`/state?v=${state.version}`)
      $('#connection').className = 'connection'
      $('#connection').title = 'Connected to Claude Code: this page updates live'
      $('#offline-alert').hidden = true
      if (next.version === state.version) continue
      const restarted = next.version < state.version
      const threadsWere = JSON.stringify(selectedRow()?.pr?.threads)
      state = { ...next, rows: next.rows ?? [] }
      clearFinished()
      if (!state.rows.some(r => r.branch === selected && !r.isTrunk)) {
        const fallback = state.rows.find(r => r.isCurrent && !r.isTrunk) ?? stackRows()[0]
        selected = ''
        if (fallback) select(fallback.branch)
      }
      renderStack()
      deferred = { restarted: restarted || !!deferred?.restarted, threadsWere: deferred?.threadsWere ?? threadsWere }
      flushState()
    } catch {
      $('#connection').className = 'connection offline'
      $('#connection').title = 'Not connected to Claude Code: comments can’t be sent until the session is back'
      $('#offline-alert').hidden = false
      await new Promise(resolve => setTimeout(resolve, 3000))
    }
  }
}

// segmented controls are radio groups: only the checked button is tabbable, arrow keys move and select
function radio(on) {
  return `role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}"`
}
document.addEventListener('keydown', event => {
  const button = event.target.closest?.('[role=radiogroup] > [role=radio]')
  const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key]
  if (!button || !step) return
  event.preventDefault()
  const group = [...button.parentElement.querySelectorAll(':scope > [role=radio]')]
  const next = group[(group.indexOf(button) + step + group.length) % group.length]
  // the click re-renders the group, so focus the new copy of the button afterwards
  const key = [...next.attributes].filter(a => a.name.startsWith('data-')).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('')
  next.click()
  requestAnimationFrame(() => document.querySelector(`[role=radiogroup] > [role=radio]${key}`)?.focus())
})

const SIDEBAR_DEFAULT = 300
const sidebarWidth = width => {
  const clamped = Math.round(Math.min(Math.max(width, 200), Math.max(200, Math.min(700, innerWidth - 400))))
  document.body.style.setProperty('--sidebar-width', `${clamped}px`)
  $('#sidebar-resize').setAttribute('aria-valuenow', clamped)
  return clamped
}
sidebarWidth(stored('sidebarWidth', SIDEBAR_DEFAULT))
const saveSidebarWidth = width => store('sidebarWidth', width === SIDEBAR_DEFAULT ? undefined : width)
$('#sidebar-resize').addEventListener('pointerdown', event => {
  const handle = event.currentTarget
  handle.setPointerCapture(event.pointerId)
  handle.classList.add('dragging')
  document.body.classList.add('resizing')
  let width = $('#sidebar').getBoundingClientRect().width
  const move = e => (width = sidebarWidth(e.clientX))
  handle.addEventListener('pointermove', move)
  handle.addEventListener(
    'lostpointercapture',
    () => {
      handle.removeEventListener('pointermove', move)
      handle.classList.remove('dragging')
      document.body.classList.remove('resizing')
      saveSidebarWidth(width)
    },
    { once: true },
  )
})
$('#sidebar-resize').addEventListener('dblclick', () => saveSidebarWidth(sidebarWidth(SIDEBAR_DEFAULT)))
$('#sidebar-resize').addEventListener('keydown', event => {
  const step = { ArrowLeft: -16, ArrowRight: 16 }[event.key]
  if (!step) return
  event.preventDefault()
  saveSidebarWidth(sidebarWidth($('#sidebar').getBoundingClientRect().width + step))
})

comments = stored(`comments:${selected}`, [])
sent = stored(`sent:${selected}`, [])
restoreDraft()
poll()
