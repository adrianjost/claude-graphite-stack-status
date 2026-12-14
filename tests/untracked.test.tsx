import { describe, expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { alignmentProblems, all, columns, emit, labels, stackRows, text, type Node } from './tree'
import { clone, kids0, rowOf, STACK, start } from './setup'
import type { World } from './world'

describe('branches without a stack', () => {
  test('a plain git branch is shown without a note and without Sync', async ($, on) => {
    const world: World = { kind: 'untracked', current: 'adrian/quick-fix', branches: [{ name: 'adrian/quick-fix', parent: 'main', added: 4, removed: 1 }] }
    const { draw, rec } = await start($, on, world)
    const { ui, tree } = await draw()
    emit('band', 'untracked', tree)

    expect(rec.unknown).toEqual([])
    expect(text(tree)).not.toContain('not in a stack')
    expect(labels(kids0(tree))).not.toContain('Sync with main')
    expect(alignmentProblems(tree)).toEqual([])
    await ui.unmount()
  })

  test('several plain branches side by side get no stack note', async ($, on) => {
    const world: World = {
      kind: 'untracked',
      current: 'adrian/quick-fix',
      branches: [
        { name: 'adrian/quick-fix', parent: 'main', added: 4, removed: 1 },
        { name: 'adrian/other-fix', parent: 'main', added: 2, removed: 0 },
      ],
    }
    world.bound = [{ number: 31201, repo: 'acme/app', state: 'open', head: 'adrian/other-fix' }]
    const { draw } = await start($, on, world)
    const { ui, tree } = await draw()
    emit('band', 'untracked-several', tree)
    expect(text(tree)).not.toContain('not in a stack')
    expect(alignmentProblems(tree)).toEqual([])
    await ui.unmount()
  })

  test('a plain branch whose PR merges into another branch is compared with and drawn on that branch, not trunk', async ($, on) => {
    const world: World = {
      kind: 'untracked',
      current: 'adrian/404-selector',
      branches: [
        { name: 'adrian/404-selector', parent: 'main', added: 4, removed: 1 },
        { name: 'albert/selector', parent: 'main', added: 90, removed: 10 },
      ],
      prs: { 'adrian/404-selector': { number: 32544, title: 'Selector on the 404 page', base: 'albert/selector' } },
    }
    const { draw, rec } = await start($, on, world)
    const { ui, tree } = await draw()
    expect(rec.calls.map(c => c.join(' '))).toContain('git merge-base albert/selector adrian/404-selector')
    emit('band', 'untracked-pr-base', tree)
    expect(text(tree)).toContain('albert/selector')
    expect(text(tree)).not.toMatch(/\bmain\b/)
    await ui.unmount()
  })

  test('on trunk with nothing changed the band stays empty', async ($, on) => {
    const world: World = { kind: 'untracked', current: 'main', branches: [] }
    const { draw } = await start($, on, world)
    const { ui, tree } = await draw()
    expect(text(tree)).toBe('engine')
    await ui.unmount()
  })
})
