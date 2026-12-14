import { describe, expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { alignmentProblems, all, columns, emit, labels, stackRows, text, type Node } from './tree'
import { clone, kids0, rowOf, STACK, start } from './setup'
import type { World } from './world'

describe('Graphite actions', () => {
  test('a branch that needs a restack shows a restack button that restacks only that branch and the ones above it', async ($, on) => {
    const world = clone(STACK)
    world.branches[1]!.needsRestack = true
    const { draw, rec, eng } = await start($, on, world)
    const { ui, tree } = await draw()
    emit('band', 'graphite-restack', tree)

    expect(labels(rowOf(tree, 'adrian/parents-gate')!)).toContain('↻ restack')
    expect(alignmentProblems(tree)).toEqual([])
    rec.calls.length = 0
    await ui.press({ key: 'restack-adrian/parents-gate' })
    const ran = rec.calls.map(c => c.join(' '))
    expect(ran).toContain('gt sync --no-restack --delete-all --no-interactive')
    expect(ran).toContain('gt restack --upstack --no-interactive --branch adrian/parents-gate')
    expect(ran.filter(c => c.startsWith('gt restack'))).toHaveLength(1)
    expect(eng.toasts).toContain('Restacked adrian/parents-gate')
    await ui.unmount()
  })

  test('sync with main restacks only the stacks in the band, from their bottom branch', async ($, on) => {
    const world = clone(STACK)
    world.branches.push({ name: 'adrian/side-fix', parent: 'main', added: 3, removed: 1 })
    world.prs!['adrian/side-fix'] = { number: 31200, title: '🐛 Fix the side thing' }
    world.bound = [{ number: 31200, repo: 'acme/app', state: 'open', head: 'adrian/side-fix' }]
    world.branches.push({ name: 'albert/elsewhere', parent: 'main', added: 9, removed: 0 })
    const { draw, rec } = await start($, on, world)
    const { ui } = await draw()
    rec.calls.length = 0
    await ui.press({ key: 'sync' })
    const ran = rec.calls.map(c => c.join(' '))
    expect(ran).toContain('gt sync --no-restack --delete-all --no-interactive')
    expect(ran.filter(c => c.startsWith('gt restack')).sort()).toEqual([
      'gt restack --upstack --no-interactive --branch adrian/shared-story-intro',
      'gt restack --upstack --no-interactive --branch adrian/side-fix',
    ])
    await ui.unmount()
  })

  test('uncommitted changes make sync hand off to Claude instead of running gt', async ($, on) => {
    const world = { ...clone(STACK), dirty: true }
    const { draw, rec, eng } = await start($, on, world)
    const { ui } = await draw()
    rec.calls.length = 0
    await ui.press({ key: 'sync' })
    expect(rec.calls.some(c => c[0] === 'gt')).toBe(false)
    expect(eng.prompts.at(-1)).toContain('uncommitted changes')
    await ui.unmount()
  })
})
