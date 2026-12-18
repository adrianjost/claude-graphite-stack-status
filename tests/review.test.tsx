import { describe, expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { emit } from './tree'
import { clone, STACK, start } from './setup'
import type { World } from './world'

type Row = { branch: string; isTrunk?: boolean; isCurrent?: boolean; push?: string; dirty?: boolean; needsRestack?: boolean; lane: string; pr?: { number: number; author?: string; threads: unknown[] } }
type State = { source?: string; untracked?: boolean; current: string; trunk: string; rows: Row[]; replies: Record<string, { status?: string; text?: string }> }

// The review page's world: the stack with one unpushed branch, one rewritten, and uncommitted changes.
export const REVIEW_STACK = (): World => {
  const world = clone(STACK)
  world.dirty = true
  world.branches[0]!.unpushed = 'ahead'
  world.branches[2]!.needsRestack = true
  delete world.prs!['adrian/parents-questions']
  world.prs!['adrian/shared-story-intro']!.author = 'pablo'
  return world
}

async function open($: Engine, on: On, world: World) {
  const s = await start($, on, world, { review: true })
  await s.clock.advance(2_000)
  const last = () => s.rec.reviewStates.at(-1) as unknown as State
  // a page action, as the page posts it, answered on the plugin's next poll
  const act = async (action: Record<string, unknown>) => {
    const before = Object.keys(s.rec.actionResults).length
    s.rec.pageActions.push(action)
    await s.clock.advance(10_500)
    const results = Object.values(s.rec.actionResults) as { ok: boolean; message?: string }[]
    return results.slice(before)[0]
  }
  return { ...s, last, act }
}

describe('state sent to the review page', () => {
  test('a Graphite stack with PRs, threads, push and commit state', async ($, on) => {
    const { last, rec } = await open($, on, REVIEW_STACK())
    const state = last()
    emit('review', 'graphite', state)

    expect(rec.unknown).toEqual([])
    expect(state.source).toBe('graphite')
    expect(state.current).toBe('adrian/parents-gate')
    expect(state.trunk).toBe('main')
    expect(state.rows.map(r => r.branch)).toEqual(['adrian/parents-questions', 'adrian/parents-gate', 'adrian/shared-story-intro', 'main'])
    const row = (b: string) => state.rows.find(r => r.branch === b)!
    expect(row('adrian/shared-story-intro').push).toBe('ahead')
    expect(row('adrian/parents-gate').dirty).toBe(true)
    expect(row('adrian/parents-questions').needsRestack).toBe(true)
    expect(row('adrian/parents-gate').pr?.threads).toHaveLength(3)
    expect(row('adrian/shared-story-intro').pr?.author).toBe('pablo')
    for (const r of state.rows) expect(r.lane).toStartWith('<svg')
  })

  test('a GitHub stack', async ($, on) => {
    const { last } = await open($, on, { ...REVIEW_STACK(), kind: 'gh-stack' })
    emit('review', 'gh-stack', last())
    expect(last().source).toBe('gh-stack')
  })

  test('plain git branches', async ($, on) => {
    const world: World = { kind: 'untracked', current: 'adrian/quick-fix', branches: [{ name: 'adrian/quick-fix', parent: 'main', added: 4, removed: 1 }] }
    const { last } = await open($, on, world)
    emit('review', 'untracked', last())
    expect(last().untracked).toBe(true)
  })

  test('changes after a Bash command reach the page', async ($, on) => {
    const world = REVIEW_STACK()
    const { last, clock } = await open($, on, world)
    world.branches[1]!.unpushed = 'ahead'
    await $.tool.call({ tool: 'Bash', command: 'git commit --amend --no-edit' })
    await clock.advance(16_000)
    expect(last().rows.find(r => r.branch === 'adrian/parents-gate')?.push).toBe('ahead')
  })
})

describe('page actions', () => {

  test('a reply to a GitHub thread is posted and shows in the thread', async ($, on) => {
    const { act, last, rec } = await open($, on, REVIEW_STACK())
    const threads = () => last().rows.find(r => r.branch === 'adrian/parents-gate')!.pr!.threads as { id: string; comments: { body: string }[] }[]
    const result = await act({ type: 'thread-reply', threadId: threads()[0]!.id, body: '@albert sorry for the ping' })
    expect(result).toMatchObject({ ok: true })
    expect(rec.calls.some(c => c.includes('body=@albert sorry for the ping'))).toBe(true)
    expect(threads()[0]!.comments.map(c => c.body)).toEqual(['Could this be simpler? (1)', '@albert sorry for the ping'])
  })
  test('your own GitHub comment can be edited, others’ not', async ($, on) => {
    const { act, last, rec } = await open($, on, REVIEW_STACK())
    const threads = () => last().rows.find(r => r.branch === 'adrian/parents-gate')!.pr!.threads as { id: string; comments: { id: string; body: string; canEdit: boolean }[] }[]
    expect(threads()[0]!.comments[0]!.canEdit).toBe(false)
    await act({ type: 'thread-reply', threadId: threads()[0]!.id, body: 'Sure, will do' })
    const mine = threads()[0]!.comments[1]!
    expect(mine.canEdit).toBe(true)
    expect(await act({ type: 'thread-comment-edit', threadId: threads()[0]!.id, commentId: mine.id, body: 'Done in the next commit' })).toMatchObject({ ok: true })
    expect(rec.calls.some(c => c.some(a => a.includes('updatePullRequestReviewComment')) && c.includes(`id=${mine.id}`))).toBe(true)
    expect(threads()[0]!.comments.map(c => c.body)).toEqual(['Could this be simpler? (1)', 'Done in the next commit'])
  })

  test('push hands Claude a push prompt for that branch', async ($, on) => {
    const { act, eng } = await open($, on, REVIEW_STACK())
    expect(await act({ type: 'push-branch', branch: 'adrian/shared-story-intro' })).toMatchObject({ ok: true })
    expect(eng.prompts.at(-1)).toContain('Push the local commits on `adrian/shared-story-intro`')
  })

  test('restack from the page restacks that branch like the band does', async ($, on) => {
    const { act, rec, clock } = await open($, on, { ...REVIEW_STACK(), dirty: false })
    expect(await act({ type: 'restack-branch', branch: 'adrian/parents-questions' })).toMatchObject({ ok: true, data: { started: true } })
    await clock.advance(1_000)
    expect(rec.calls.map(c => c.join(' '))).toContain('gt restack --upstack --no-interactive --branch adrian/parents-questions')
  })

  test('push on a branch with nothing to push is refused', async ($, on) => {
    const { act, eng } = await open($, on, REVIEW_STACK())
    const before = eng.prompts.length
    expect(await act({ type: 'push-branch', branch: 'adrian/parents-gate' })).toMatchObject({ ok: false, message: 'Nothing to do on that branch.' })
    expect(eng.prompts).toHaveLength(before)
  })

  test('commit hands Claude a commit prompt', async ($, on) => {
    const { act, eng } = await open($, on, REVIEW_STACK())
    expect(await act({ type: 'commit-branch', branch: 'adrian/parents-gate' })).toMatchObject({ ok: true })
    expect(eng.prompts.at(-1)).toContain('Commit my uncommitted changes on `adrian/parents-gate`')
  })

  for (const [kind, expected] of [
    ['graphite', '`gt submit` for that branch'],
    ['gh-stack', '`gh stack submit`'],
  ] as const) {
    test(`submit as draft on a ${kind} stack`, async ($, on) => {
      const { act, eng } = await open($, on, { ...REVIEW_STACK(), kind })
      expect(await act({ type: 'submit-branch', branch: 'adrian/parents-questions' })).toMatchObject({ ok: true })
      expect(eng.prompts.at(-1)).toContain(expected)
    })
  }

  test('open a draft PR for a plain git branch', async ($, on) => {
    const world: World = { kind: 'untracked', current: 'adrian/quick-fix', branches: [{ name: 'adrian/quick-fix', parent: 'main', added: 4, removed: 1 }] }
    const { act, eng } = await open($, on, world)
    expect(await act({ type: 'submit-branch', branch: 'adrian/quick-fix' })).toMatchObject({ ok: true })
    expect(eng.prompts.at(-1)).toContain('gh pr create --draft')
  })

  test('ready for review runs gh pr ready', async ($, on) => {
    const { act, rec } = await open($, on, REVIEW_STACK())
    expect(await act({ type: 'pr-ready', number: 31188, ready: true })).toMatchObject({ ok: true })
    expect(rec.calls.map(c => c.join(' '))).toContain('gh pr ready 31188')
    await act({ type: 'pr-ready', number: 31188, ready: false })
    expect(rec.calls.map(c => c.join(' '))).toContain('gh pr ready 31188 --undo')
  })

  test('a review becomes one prompt with refs, and Claude’s answers to it and its lines reach the page', async ($, on) => {
    const { act, eng, last, clock } = await open($, on, REVIEW_STACK())
    await act({
      type: 'review',
      branch: 'adrian/parents-gate',
      comments: [
        { id: 's', kind: 'summary', path: 'Review', line: 0, side: 'new', text: 'Looks good, two nits. Ready to merge?' },
        { id: 'a', path: 'src/feature.ts', line: 3, side: 'new', text: 'Rename this', code: 'const x = 1' },
        { id: 'b', path: 'src/feature.ts', start: 5, line: 7, side: 'old', text: 'Why was this removed?' },
      ],
    })
    const prompt = eng.prompts.at(-1) ?? ''
    expect(prompt).toContain('Review feedback on PR #31188 (stack layer 2/3)')
    expect(prompt).toContain('[c1] Looks good, two nits. Ready to merge?')
    expect(prompt).toContain('[c2] `src/feature.ts:3`: Rename this')
    expect(prompt).toContain('   > const x = 1')
    expect(prompt).toContain('[c3] `src/feature.ts:5-7` (removed lines): Why was this removed?')
    expect(prompt).toContain('mcp__graphite-stack__review_reply')

    await $.tool.call({ tool: 'mcp__graphite-stack__review_reply', fixed: ['c2'], replies: [{ ref: 'c1', text: 'Yes, once CI is green.' }, { ref: 'c3', text: 'It was unused.', images: ['/tmp/after.png', 'relative.png', '/etc/passwd'] }] } as never)
    await clock.advance(1_000)
    expect(last().replies).toMatchObject({ s: { status: 'replied', text: 'Yes, once CI is green.' }, a: { status: 'fixed' }, b: { status: 'replied', text: 'It was unused.', images: ['/tmp/after.png'] } })
  })

  test('Claude can still answer refs from before a plugin reload', async ($, on) => {
    // what a reload keeps: the stored replies, not the module's ref map
    on('state.get', async ($, e, next) => {
      const held = (await next(e)) as { value: { value?: Record<string, unknown>; version: number } }
      if ((e as { key?: string }).key !== 'reviewReplies' || held.value.value) return held as never
      return { value: { ...held.value, value: { old: { ref: 'c900' } } } } as never
    })
    const { last, clock } = await open($, on, REVIEW_STACK())
    await $.tool.call({ tool: 'mcp__graphite-stack__review_reply', fixed: ['c900'] } as never)
    await clock.advance(1_000)
    expect(last().replies).toMatchObject({ old: { status: 'fixed' } })
  })

  test('sent comments and Claude’s answers are kept in a monthly history file that /stack conversation-history names', async ($, on) => {
    const { act, rec, clock } = await open($, on, REVIEW_STACK())
    await act({ type: 'review', branch: 'adrian/parents-gate', comments: [{ id: 'a', path: 'src/feature.ts', line: 3, side: 'new', text: 'Rename this', code: 'const x = 1' }] })
    await clock.advance(1_000)
    const path = Object.keys(rec.files)[0]!
    expect(path).toMatch(/^\/home\/test\/\.claude\/graphite-stack\/review-history\/\d{4}-\d{2}\.jsonl$/)
    const [comment] = rec.files[path]!.trim().split('\n').map(line => JSON.parse(line))
    expect(comment).toMatchObject({ type: 'comment', branch: 'adrian/parents-gate', pr: 31188, kind: 'line', path: 'src/feature.ts', line: 3, code: 'const x = 1', text: 'Rename this' })
    expect(comment.context.from).toBe(1)
    expect(comment.context.code.split('\n')).toHaveLength(18)
    expect(comment.context.code).toContain('adrian/parents-gate:src/feature.ts line 18')

    await $.tool.call({ tool: 'mcp__graphite-stack__review_reply', replies: [{ ref: comment.ref, text: 'Renamed to count.' }] } as never)
    await clock.advance(1_000)
    expect(rec.files[path]!.trim().split('\n').map(line => JSON.parse(line))[1]).toMatchObject({ type: 'answer', ref: comment.ref, status: 'replied', text: 'Renamed to count.' })

    const shown = (await $.command.run({ command: 'stack', args: 'conversation-history' } as never)) as { text?: string }
    expect(shown.text).toContain(path)
    const help = (await $.command.run({ command: 'stack', args: 'help' } as never)) as { text?: string }
    expect(help.text).toContain('/stack conversation-history')
  })

  test('a GitHub thread sent from the page asks Claude to resolve it', async ($, on) => {
    const { act, eng } = await open($, on, REVIEW_STACK())
    await act({
      type: 'review',
      branch: 'adrian/parents-gate',
      comments: [{ kind: 'thread', thread: { id: 'T31188-0', url: 'https://github.com/acme/app/pull/31188#discussion_r0' }, path: 'src/feature.ts', line: 2, text: 'Could this be simpler? (1)' }],
    })
    expect(eng.prompts.at(-1)).toContain('thread id `T31188-0`')
    expect(eng.prompts.at(-1)).toContain('resolveReviewThread')
  })
})
