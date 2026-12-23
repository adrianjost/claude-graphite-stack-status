// The review page in a real browser, served by the real review server on fixture repos,
// fed the states the plugin tests sent (tests/.out/review/*.json).
import { expect, test } from '@playwright/test'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { api, plainRepo, restackRepo, stackRepo, startServer, TOKEN, versionsRepo } from './fixture.mjs'

const stateOf = name => {
  const file = `tests/.out/review/${name}.json`
  if (!existsSync(file)) throw new Error(`${file} is missing: run \`npm test\`, which runs the plugin tests first`)
  return JSON.parse(readFileSync(file, 'utf8'))
}

const repos = {}
test.beforeAll(() => {
  repos.stack = stackRepo()
  repos.plain = plainRepo()
  repos.versions = versionsRepo()
})
test.afterAll(() => {
  for (const dir of Object.values(repos)) rmSync(dir, { recursive: true, force: true })
})

let server
test.afterEach(() => server?.stop())

// Opens the page on a branch once its diff has drawn. GitHub's times are relative, so the page's clock is fixed.
async function open(page, { state = 'graphite', repo = 'stack', branch = 'adrian/parents-gate' } = {}) {
  server = await startServer(repos[repo])
  await api(server.base, '/state', stateOf(state))
  await page.clock.setFixedTime(new Date('2026-01-01T03:00:00Z'))
  await page.goto(`${server.base}/?t=${TOKEN}#branch=${encodeURIComponent(branch)}`)
  await expect(page.locator('#diff section.file').first()).toBeVisible()
  await expect(page.locator('#stack .row.selected')).toHaveCount(1)
  return server
}

// What the page asked Claude Code to do, as the plugin would read it.
const actions = () => api(server.base, '/actions')

const shot = (page, name) => expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true })

test.describe('looks', () => {
  for (const scheme of ['light', 'dark']) {
    test(`the checked-out branch with uncommitted changes and GitHub threads (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await open(page)
      await expect(page.getByText('Could this be simpler? (1)')).toBeVisible()
      await shot(page, `current-branch-${scheme}`)
    })
  }

  test('an approved PR with an SVG preview and unpushed commits', async ({ page }) => {
    await open(page, { branch: 'adrian/shared-story-intro' })
    await expect(page.locator('.svg-preview img')).toHaveCount(2)
    await shot(page, 'approved-svg-unpushed')
  })

  test('a branch without a PR that needs a restack', async ({ page }) => {
    await open(page, { branch: 'adrian/parents-questions' })
    await shot(page, 'no-pr-restack')
  })

  test('the unified view', async ({ page }) => {
    await open(page)
    await page.locator('[data-format="unified"]').click()
    await shot(page, 'unified')
  })

  test('a narrow window', async ({ page }) => {
    await page.setViewportSize({ width: 760, height: 900 })
    await open(page)
    await shot(page, 'narrow')
  })

  test('a GitHub stack', async ({ page }) => {
    await open(page, { state: 'gh-stack' })
    await expect(page.locator('#stack-source')).toHaveText('· GitHub stack')
    await expect(page.locator('#sidebar')).toHaveScreenshot('gh-stack-sidebar.png')
  })

  test('the PR description next to a differing commit message', async ({ page }) => {
    const state = stateOf('graphite')
    const row = state.rows.find(r => r.branch === 'adrian/parents-gate')
    row.pr.title = '✨ Gate the whole parents chapter'
    row.pr.body = 'Gates the chapter until both parents agreed.\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)'
    row.pr.bodyHtml = '<p>Gates the chapter until both parents agreed.</p>'
    server = await startServer(repos.stack)
    await api(server.base, '/state', state)
    await page.goto(`${server.base}/?t=${TOKEN}#branch=adrian/parents-gate`)
    await expect(page.locator('.description-compare')).toHaveCount(0)
    await page.getByRole('button', { name: 'Compare with commit message' }).click()
    await expect(page.locator('.description-compare')).toContainText('Gates the chapter until both parents agreed.')
    await expect(page.locator('.description-compare .commit-title').last()).toHaveText('✨ Gate the whole parents chapter')
    await expect(page.locator('.description-compare del')).toHaveText('whole')
    await expect(page.locator('#description')).toHaveScreenshot('description-compare.png')
    await page.getByRole('button', { name: 'Hide commit message' }).click()
    await expect(page.locator('.description-compare')).toHaveCount(0)
  })

  test('comparing pushed versions of a layer leaves out what a rebase brought in', async ({ page }) => {
    await open(page, { repo: 'versions', branch: 'adrian/shared-story-intro' })
    await expect(page.locator('#versions .commit')).toHaveCount(3)
    await page.locator('#versions [data-version="3"]').click()
    await expect(page.locator('#commit-view .version-note')).toContainText('rebased')
    await expect(page.locator('#commit-view .changes-body')).toHaveText('No file changes.')
    await page.locator('[data-act="versions"]').click()
    await page.locator('[data-version-pick="from"][value="1"]').check()
    await expect(page.locator('[data-act="versions"]')).toHaveText(/v1 → v3/)
    await expect(page.locator('#commit-view .changes-file')).toHaveText(/src\/intro\.ts/)
    await expect(page.locator('#commit-view del, #commit-view .changes-body')).not.toContainText('feature9')
    await shot(page, 'versions')
    await page.keyboard.press('Escape')
    await page.locator('#commit-view .changes-file').click()
    await expect(page.locator('#commit-view table.diff')).toBeHidden()
    await page.getByRole('radio', { name: 'Unified' }).click()
    await expect(page.locator('#commit-view table.diff')).toBeHidden()
    await page.locator('#commit-view .changes-file').click()
    await expect(page.locator('#commit-view table.diff')).toBeVisible()
    await page.locator('[data-act="collapse-all"]').click()
    await expect(page.locator('#commit-view table.diff')).toBeHidden()
    await expect(page.locator('[data-act="collapse-all"]')).toHaveText('Expand all')
    await page.locator('[data-commit=""]').click()
    await page.locator('#versions [data-version="2"]').click()
    await expect(page.locator('#commit-view table.diff').first()).toBeHidden()
    await expect(page.locator('[data-act="collapse-all"]')).toHaveText('Expand all')
    await page.locator('[data-act="collapse-all"]').click()
    await expect(page.locator('#commit-view table.diff').first()).toBeVisible()
    await expect(page.locator('.version-popover')).toHaveCount(0)
    await page.locator('[data-act="versions"]').click()
    await page.locator('label.to:has([value="2"])').click({ position: { x: 4, y: 4 } })
    await page.locator('[data-version-pick="from"][value="0"]').check()
    await expect(page.locator('[data-act="versions"]')).toHaveText(/v2 vs parent/)
    await expect(page.locator('#commit-view .changes-body')).toContainText('Hi ${name}')
    await expect(page.locator('[data-version-pick="from"][value="-1"]')).toBeDisabled()
    await page.locator('[data-version-pick="to"][value="3"]').check()
    await expect(page.locator('#commit-view')).toBeHidden()
    await expect(page.locator('[data-act="versions"]')).toHaveText(/vs parent/)
    await page.locator('[data-version-pick="from"][value="-1"]').check()
    await expect(page.locator('[data-act="versions"]')).toHaveText(/vs main/)
    await expect(page.locator('#diff')).toBeVisible()
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(page.locator('[data-act="versions"]')).toHaveText(/vs parent/)
    await expect(page.locator('.version-popover')).toHaveCount(0)
  })

  test('the sidebar marks the file in the middle of the screen', async ({ page }) => {
    await open(page)
    const middle = () => page.evaluate(() => document.elementFromPoint(innerWidth * 0.7, innerHeight / 2)?.closest('#diff .file')?.dataset.file)
    const marked = () => page.locator('#files .file-item.in-view').getAttribute('data-goto', { timeout: 1000 }).catch(() => undefined)
    const at = async top => {
      await page.evaluate(top => window.scrollTo(0, top), top)
      await expect.poll(async () => (await marked()) === (await middle())).toBe(true)
      return marked()
    }
    expect(await at(0)).not.toBe(await at(100_000))
  })

  test('the sidebar marks the file under the pointer, and keeps it when the pointer leaves the diff', async ({ page }) => {
    await open(page)
    const marked = page.locator('#files .file-item.in-view')
    const cards = page.locator('#diff section.file')
    const middle = await page.evaluate(() => document.elementFromPoint(innerWidth * 0.7, innerHeight / 2)?.closest('#diff .file')?.dataset.file)
    const other = (await cards.evaluateAll(cs => cs.map(c => c.dataset.file))).find(f => f !== middle)
    await page.locator(`#diff section.file[data-file="${other}"]`).hover({ position: { x: 40, y: 10 } })
    await expect(marked).toHaveAttribute('data-goto', other)
    await page.locator(`#files .file-item[data-goto="${middle}"]`).hover()
    await expect(marked).toHaveAttribute('data-goto', other)
  })

  test('a branch without a PR shows its first commit’s title, with the branch on hover', async ({ page }) => {
    const state = stateOf('graphite')
    const row = state.rows.find(r => r.branch === 'adrian/parents-questions')
    delete row.pr
    row.title = '✨ Ask the parents questions'
    server = await startServer(repos.stack)
    await api(server.base, '/state', state)
    await page.goto(`${server.base}/?t=${TOKEN}#branch=adrian%2Fparents-questions`)
    const item = page.locator('#stack .row[data-branch="adrian/parents-questions"]')
    await expect(item).toContainText('✨ Ask the parents questions')
    await expect(item).toHaveAttribute('title', 'adrian/parents-questions')
    await expect(page.locator('#header h1')).not.toHaveText('adrian/parents-questions')
  })

  test('browsing single commits', async ({ page }) => {
    await open(page)
    await page.locator('#commits .commit', { hasText: 'open the gate at 16' }).click()
    await expect(page.locator('#commit-view')).toContainText('Commit 2 of 2')
    await expect(page.locator('#commit-view .changes-file')).toHaveText(/src\/gate\.ts/)
    await expect(page.locator('#diff')).toBeHidden()
    await shot(page, 'commit-view')
    await page.getByRole('button', { name: '‹ Older' }).click()
    await expect(page.locator('#commit-view')).toContainText('Commit 1 of 2')
    await expect(page.locator('#commit-view .commit-title')).toHaveText('✨ Gate the parents chapter')
    await page.getByRole('button', { name: '← All changes' }).click()
    await expect(page.locator('#diff')).toBeVisible()
  })

  test('a plain git branch', async ({ page }) => {
    await open(page, { state: 'untracked', repo: 'plain', branch: 'adrian/quick-fix' })
    await expect(page.locator('#stack-source')).toHaveText('')
    await shot(page, 'plain-branch')
  })

  test('the stack list rows stay padded and aligned', async ({ page }) => {
    await open(page)
    const rows = page.locator('#stack .row')
    await expect(rows).toHaveCount(4)
    const boxes = await rows.evaluateAll(els => els.map(el => {
      const row = el.getBoundingClientRect()
      const lane = el.querySelector('svg').getBoundingClientRect()
      const title = el.querySelector('.num, .title').getBoundingClientRect()
      return { pad: lane.left - row.left, title: title.left, height: row.height }
    }))
    for (const box of boxes) {
      expect(box.pad, 'space between the row highlight and the graph').toBeGreaterThanOrEqual(4)
      expect(box.height).toBe(26)
    }
    expect(new Set(boxes.map(b => b.title)).size, 'PR numbers and titles start at the same x').toBe(1)
  })
})

test.describe('stack list', () => {
  test('shows the stack top to bottom with its kind, and switches branches', async ({ page }) => {
    await open(page)
    await expect(page.locator('#stack-source')).toHaveText('· Graphite')
    await expect(page.locator('#stack .row .title')).toHaveText([
      'adrian/parents-questions',
      '✨ Gate the parents chapter',
      '✨ Ask the shared story intro',
      'main',
    ])
    await expect(page.locator('#stack .row', { hasText: 'parents-questions' }).locator('.restack')).toHaveAttribute('title', "Needs a restack: not based on its parent's latest commit")
    await expect(page.locator('#stack .row', { hasText: 'shared story intro' }).locator('.restack')).toHaveAttribute('title', 'Local commits not on GitHub yet')
    await expect(page.locator('#stack .row', { hasText: 'Gate the parents' }).locator('.restack')).toHaveAttribute('title', 'Uncommitted changes in the working tree')

    const tip = text => page.locator('#stack .row', { hasText: text }).locator('svg > title')
    await expect(tip('parents-questions')).toHaveText("Hollow dot: no PR yet\nDotted line: not based on its parent's latest commit")
    await expect(tip('Gate the parents')).toHaveText('Green dot: open PR\nRing around the dot: the checked-out branch')
    await expect(page.locator('#stack .row', { hasText: 'Gate the parents' }).locator('.stat')).toHaveAttribute('title', 'Lines added and removed against the parent branch')

    await page.locator('#stack .row', { hasText: 'shared story intro' }).click()
    await expect(page.locator('#header h1')).toContainText('Ask the shared story intro')
    await expect(page).toHaveURL(/#branch=adrian%2Fshared-story-intro$/)
    await expect(page.locator('#diff section.file[data-file="src/intro.ts"]')).toBeVisible()
  })
})

test.describe('buttons that ask Claude', () => {
  test('a branch that needs a restack offers a Restack button next to the hint', async ({ page }) => {
    await open(page, { branch: 'adrian/parents-questions' })
    await expect(page.locator('#header .badge', { hasText: 'Needs restack' })).toBeVisible()
    await page.locator('#header [data-act="restack-branch"]').click()
    await expect(page.locator('#header [data-act="restack-branch"]')).toHaveText('Restacking…')
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'restack-branch', branch: 'adrian/parents-questions' })])
  })

  test('push sends a push-branch action', async ({ page }) => {
    await open(page, { branch: 'adrian/shared-story-intro' })
    await expect(page.locator('#header .badge', { hasText: 'Not pushed' })).toBeVisible()
    await page.locator('[data-act="push-branch"]').click()
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'push-branch', branch: 'adrian/shared-story-intro' })])
  })

  test('commit sends a commit-branch action', async ({ page }) => {
    await open(page)
    await page.locator('[data-act="commit-branch"]').click()
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'commit-branch', branch: 'adrian/parents-gate' })])
  })

  test('branches without changes to push or commit have no such buttons', async ({ page }) => {
    await open(page, { branch: 'adrian/parents-questions' })
    await expect(page.locator('[data-act="push-branch"], [data-act="commit-branch"]')).toHaveCount(0)
  })

  test('submit as draft PR sends a submit-branch action', async ({ page }) => {
    await open(page, { branch: 'adrian/parents-questions' })
    await page.locator('[data-act="submit-branch"]').click()
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'submit-branch', branch: 'adrian/parents-questions' })])
  })

  test('submit as draft PR keeps showing they are queued while the page updates', async ({ page }) => {
    await open(page, { branch: 'adrian/parents-questions' })
    const submit = page.locator('[data-act="submit-branch"]')
    await submit.click()
    await api(server.base, '/state', { ...stateOf('graphite'), updatedAt: Date.now() })
    await page.waitForTimeout(1500)
    await expect(submit).toHaveText('Asking Claude…')
    await expect(submit).toBeDisabled()
  })

  test('after Claude got the submit, the button says so until the branch has a PR', async ({ page }) => {
    await open(page, { branch: 'adrian/parents-questions' })
    const submit = page.locator('[data-act="submit-branch"]')
    await submit.click()
    await expect.poll(async () => (await actions()).length).toBe(1)
    const [action] = await actions()
    await api(server.base, '/actions', { ids: [action.id], results: { [action.id]: { ok: true } } })
    await expect(submit).toHaveText('Claude is on it…')
    await api(server.base, '/state', { ...stateOf('graphite'), updatedAt: Date.now() })
    await page.waitForTimeout(1500)
    await expect(submit).toHaveText('Claude is on it…')
    await expect(submit).toBeDisabled()
    const state = stateOf('graphite')
    const gate = state.rows.find(r => r.branch === 'adrian/parents-gate')
    state.rows.find(r => r.branch === 'adrian/parents-questions').pr = { ...gate.pr, number: 31999, title: 'Ask the questions' }
    await api(server.base, '/state', { ...state, updatedAt: Date.now() + 1 })
    await expect(page.locator('[data-act="submit-branch"]')).toHaveCount(0)
  })

  test('ready and draft buttons keep showing they are queued while the page updates', async ({ page }) => {
    await open(page)
    const ready = page.locator('[data-act="pr-ready"]')
    await ready.click()
    await api(server.base, '/state', { ...stateOf('graphite'), updatedAt: Date.now() + 1 })
    await page.waitForTimeout(1500)
    await expect(ready).toHaveText('Converting…')
    await expect(ready).toBeDisabled()
  })

  test('convert to draft sends a pr-ready action', async ({ page }) => {
    await open(page)
    await page.locator('[data-act="pr-ready"]').click()
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'pr-ready', number: 31188, ready: false })])
  })
})

test.describe('conversations', () => {
  // Three sent comments over two layers: one with an unread reply, one addressed and read, one still waiting.
  async function seed(page) {
    await open(page)
    const file = await page.evaluate(async t => (await fetch(`/file?t=${t}&branch=adrian%2Fparents-gate&path=src%2Ffeature.ts&worktree=1`)).json(), TOKEN)
    const lines = (file.text ?? '').split('\n')
    const at = Date.parse('2026-01-01T02:00:00Z')
    await page.evaluate(
      ({ code, at }) => {
        localStorage.setItem('sent:adrian/parents-gate', JSON.stringify([
          { id: 1, path: 'src/feature.ts', side: 'new', start: 2, line: 3, code, text: 'Why these numbers?', sentAt: at, answeredAt: at + 180_000, answer: { ref: 'c1', status: 'reply', text: 'Product asked for ten times the old values.' } },
          { id: 2, path: 'src/gate.ts', side: 'new', line: 1, code: 'export const isOpen = (age: number) => age >= 18', text: 'Use a named constant for the age', sentAt: at + 60_000, answer: { ref: 'c2', status: 'fixed' }, readSig: 'fixed||' },
        ]))
        localStorage.setItem('sent:adrian/shared-story-intro', JSON.stringify([
          { id: 3, path: 'src/intro.ts', side: 'new', line: 2, code: '  return `Hello ${name}`', text: 'Greet by first name?', sentAt: at + 120_000 },
        ]))
      },
      { code: lines.slice(1, 3).join('\n'), at },
    )
    await page.reload()
    await expect(page.locator('#diff section.file').first()).toBeVisible()
  }

  test('lists every sent comment of the stack, latest activity first, with answers, code and read state', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await seed(page)
    await expect(page.locator('[data-view="conversations"] .count')).toHaveText('1')
    await page.locator('[data-view="conversations"]').click()
    const cards = page.locator('#conversations .conversation')
    await expect(cards).toHaveCount(3)
    // Claude's answer on the oldest comment moved it to the top
    await expect(cards.locator('code')).toHaveText(['src/feature.ts:2–3', 'src/intro.ts:2', 'src/gate.ts:1'])
    await expect(page.locator('[data-filter="unread"] .count')).toHaveText('1')
    await expect(page.locator('[data-filter="waiting"] .count')).toHaveText('1')
    await expect(cards.nth(0)).toHaveClass(/unread/)
    // unread first, then a divider before the read ones
    await expect(page.locator('#conversations .conversation.unread + .read-divider + .conversation')).toHaveCount(1)
    await expect(cards.nth(0).locator('tr.commented')).toHaveCount(2)
    await expect(cards.nth(0).locator('.conversation-code tr')).toHaveCount(6)
    await expect(cards.nth(2)).toContainText('Changed since you commented')
    await expect(cards.nth(1)).toContainText('Waiting for Claude')
    // seen for a moment, the unread one counts as read but stays marked until the view is drawn again
    await expect(page.locator('[data-filter="unread"] .count')).toHaveText('0')
    await expect(cards.nth(0)).toHaveClass(/unread/)
    await expect(cards.nth(0).locator('[data-act="toggle-read"]')).toHaveText('Mark as unread')
    await expect(cards.nth(1).locator('.conversation-code tr')).toHaveCount(3)
    await expect(page).toHaveScreenshot('conversations.png', { fullPage: true })
    await page.locator('[data-filter="waiting"]').click()
    await expect(cards).toHaveCount(1)

    await cards.locator('[data-jump]').click()
    await expect(page.locator('#conversations')).toBeHidden()
    await expect(page).toHaveURL(/#branch=adrian%2Fshared-story-intro$/)
  })

  test('a reply sent from a card goes to Claude as a follow-up on its layer', async ({ page }) => {
    await seed(page)
    await page.locator('[data-view="conversations"]').click()
    const card = page.locator('#conversations .conversation').first()
    await card.locator('textarea').fill('Then add a comment saying so')
    await card.locator('textarea').press('ControlOrMeta+Enter')
    await expect.poll(actions).toEqual([
      expect.objectContaining({
        type: 'review',
        branch: 'adrian/parents-gate',
        comments: [expect.objectContaining({ replyTo: 1, parentRef: 'c1', text: 'Then add a comment saying so', path: 'src/feature.ts' })],
      }),
    ])
    // the plugin picks it up
    await api(server.base, '/actions', { ids: (await actions()).map(a => a.id) })
    await expect(page.locator('#conversations .conversation').first().locator('.msg')).toHaveCount(2)
    await expect(page.locator('#conversations .conversation').first()).toContainText('Waiting for Claude')
  })

  test('an answer read in the diff view counts as read', async ({ page }) => {
    await seed(page)
    await expect(page.locator('[data-view="conversations"] .count')).toHaveText('1')
    const thread = page.locator('#diff .comment.thread.unread')
    await thread.scrollIntoViewIfNeeded()
    await expect(page.locator('[data-view="conversations"] .count')).toHaveCount(0)
  })

  test('a conversation waiting for Claude can be dismissed and restored from the Conversations view', async ({ page }) => {
    await seed(page)
    await page.locator('[data-view="conversations"]').click()
    await page.locator('[data-filter="waiting"]').click()
    const waiting = page.locator('#conversations .conversation')
    const before = await waiting.count()
    expect(before).toBeGreaterThan(0)
    await waiting.first().locator('[data-act="dismiss-conversation"]').click()
    await expect(waiting).toHaveCount(before - 1)
    await page.evaluate(() => localStorage.setItem('showDismissed', 'true'))
    await page.reload()
    await page.locator('[data-view="conversations"]').click()
    await page.locator('[data-filter="waiting"]').click()
    await expect(waiting).toHaveCount(before - 1)
    await page.locator('[data-filter="all"]').click()
    await page.locator('#conversations [data-act="dismiss-conversation"]', { hasText: 'Restore' }).click()
    await page.locator('[data-filter="waiting"]').click()
    await expect(waiting).toHaveCount(before)
  })

  test('your own GitHub comment can be edited and updates on GitHub', async ({ page }) => {
    const state = stateOf('graphite')
    const thread = state.rows.find(r => r.branch === 'adrian/parents-gate').pr.threads[0]
    const mine = { id: 'R9', canEdit: true, author: 'adrian', avatar: '', body: 'Sure, will do', bodyHtml: '<p>Sure, will do</p>', createdAt: '2026-01-01T01:00:00Z', url: 'https://github.com/acme/app/pull/1#discussion_rR9' }
    thread.comments.push(mine)
    server = await startServer(repos.stack)
    await api(server.base, '/state', state)
    await page.goto(`${server.base}/?t=${TOKEN}#branch=adrian/parents-gate`)
    const card = page.locator(`#diff .comment.gh[data-thread="${thread.id}"]`)
    await expect(card.locator('[data-thread-act="edit-comment"]')).toHaveCount(1)
    await card.locator('[data-thread-act="edit-comment"]').click()
    const field = card.locator('textarea[data-edit-comment="R9"]')
    await expect(field).toBeFocused()
    await field.fill('Done in the next commit')
    await expect(card).toHaveScreenshot('edit-github-comment.png')
    await page.keyboard.press('ControlOrMeta+Enter')
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'thread-comment-edit', threadId: thread.id, commentId: 'R9', body: 'Done in the next commit' })])
    const [action] = await actions()
    const comment = { ...mine, body: 'Done in the next commit', bodyHtml: '<p>Done in the next commit</p>' }
    await api(server.base, '/actions', { ids: [action.id], results: { [action.id]: { ok: true, data: { comment } } } })
    await expect(card.locator('.gh-comment').last()).toContainText('Done in the next commit')
    await expect(card.locator('textarea[data-edit-comment]')).toHaveCount(0)
  })

  test('a folded comment shows one line of its text, even with several lines or a suggestion', async ({ page }) => {
    await open(page)
    const at = Date.parse('2026-01-01T02:00:00Z')
    const code = 'export const isOpen = (age: number) => age >= 16 && age < 120'
    await page.evaluate(
      ({ at, code }) => localStorage.setItem('sent:adrian/parents-gate', JSON.stringify([
        { id: 11, path: 'src/gate.ts', side: 'new', line: 1, code, text: 'more concurrency please, it takes way too long....\nAlso: can we ask Temporal less often?', sentAt: at },
        { id: 12, path: 'src/gate.ts', side: 'new', line: 1, code, text: '```suggestion\nexport const isOpen = (age: number) => age >= 18\n```', sentAt: at + 1 },
      ])),
      { at, code },
    )
    await page.reload()
    const threads = page.locator('#diff section.file[data-file="src/gate.ts"] .comment.thread')
    await expect(threads).toHaveCount(2)
    for (const i of [0, 1]) {
      const thread = threads.nth(i)
      await thread.locator('[data-act="fold-conversation"]').click()
      await expect(thread).toHaveClass(/folded/)
      const body = thread.locator('.comment-body')
      const [height, line] = await body.evaluate(el => [el.getBoundingClientRect().height, parseFloat(getComputedStyle(el).lineHeight) + parseFloat(getComputedStyle(el).paddingTop) + parseFloat(getComputedStyle(el).paddingBottom)])
      expect(height).toBeLessThanOrEqual(line + 1)
    }
    await expect(threads.nth(0)).toHaveScreenshot('folded-comment.png')
    await expect(threads.nth(1)).toHaveScreenshot('folded-suggestion.png')
  })

  test('an overall review comment and Claude’s answer show in their own box, apart from description comments, and Conversations jumps there', async ({ page }) => {
    await open(page)
    const at = Date.parse('2026-01-01T02:00:00Z')
    await page.evaluate(
      at => localStorage.setItem('sent:adrian/parents-gate', JSON.stringify([
        { id: 9, kind: 'summary', path: 'Review', side: 'new', line: 0, text: 'Overall this needs fewer magic numbers.', sentAt: at, answeredAt: at + 60_000, answer: { ref: 'c1', status: 'replied', text: 'Moved them into named constants.' } },
      ])),
      at,
    )
    await page.reload()
    await expect(page.locator('#description')).not.toContainText('fewer magic numbers')
    const box = page.locator('#overall-review')
    await expect(box).toContainText('Overall review')
    await expect(box).toContainText('Overall this needs fewer magic numbers.')
    await expect(box).toContainText('Moved them into named constants.')
    await expect(box).toHaveScreenshot('overall-review.png')
    await page.locator('#diff').scrollIntoViewIfNeeded()
    await page.locator('[data-view="conversations"]').click()
    await page.locator('#conversations .conversation', { hasText: 'fewer magic numbers' }).getByRole('button', { name: 'Open in diff' }).click()
    await expect(page.locator('#overall-review')).toBeInViewport()
  })

  test('an overall review comment can be answered right in its box, and the reply joins the thread', async ({ page }) => {
    await open(page)
    const at = Date.parse('2026-01-01T02:00:00Z')
    await page.evaluate(
      at => localStorage.setItem('sent:adrian/parents-gate', JSON.stringify([
        { id: 9, kind: 'summary', path: 'Review', side: 'new', line: 0, text: 'Is this a good idea?', sentAt: at, answeredAt: at + 60_000, answer: { ref: 'c1', status: 'replied', text: 'I would keep it.' } },
      ])),
      at,
    )
    await page.reload()
    const box = page.locator('#overall-review')
    const field = box.locator('textarea[data-reply-key]')
    await field.fill('Why not a native date input?')
    await api(server.base, '/state', { ...stateOf('graphite'), updatedAt: Date.now() })
    await page.waitForTimeout(1000)
    await expect(field).toHaveValue('Why not a native date input?')
    await expect(field).toBeFocused()
    await field.press('ControlOrMeta+Enter')
    await expect.poll(actions).toEqual([
      expect.objectContaining({ type: 'review', comments: [expect.objectContaining({ kind: 'summary', replyTo: 9, text: 'Why not a native date input?' })] }),
    ])
    await api(server.base, '/actions', { ids: (await actions()).map(a => a.id) })
    await expect(box.locator('.comment-body')).toHaveCount(2)
    await expect(box.locator('textarea[data-reply-key]')).toHaveValue('')
  })

  test('screenshots Claude attaches to a reply show with it, and only those are served', async ({ page }) => {
    await open(page)
    const shot = join(process.cwd(), 'tests/visual/screenshots/review.spec.mjs/overall-review.png')
    const other = join(process.cwd(), 'tests/visual/screenshots/review.spec.mjs/conversations.png')
    await api(server.base, '/state', { ...stateOf('graphite'), replies: { 9: { ref: 'c1', status: 'replied', text: 'Here is how it looks now.', images: [shot] } } })
    await page.evaluate(() => localStorage.setItem('sent:adrian/parents-gate', JSON.stringify([{ id: 9, kind: 'summary', path: 'Review', side: 'new', line: 0, text: 'Show me how it looks.', sentAt: Date.now() }])))
    await page.reload()
    const img = page.locator('#overall-review .reply-images img')
    await expect(img).toHaveCount(1)
    await expect.poll(() => img.evaluate(el => el.naturalWidth)).toBeGreaterThan(0)
    const status = path => page.evaluate(async src => (await fetch(src)).status, `/image?path=${encodeURIComponent(path)}&t=${TOKEN}`)
    expect(await status(shot)).toBe(200)
    expect(await status(other)).toBe(404)
  })

  test('a click enlarges a description image after its signed GitHub URL expired', async ({ page }) => {
    const url = 'https://private-user-images.githubusercontent.com/1/shot.png?jwt=signed'
    let requests = 0
    await page.route(url, route =>
      ++requests === 1
        ? route.fulfill({ path: 'tests/visual/screenshots/review.spec.mjs/overall-review.png', headers: { 'cache-control': 'max-age=2592000' } })
        : route.fulfill({ status: 404 }),
    )
    await open(page)
    const state = stateOf('graphite')
    for (const row of state.rows) if (row.pr) row.pr.bodyHtml = `<p><a href="${url}"><img src="${url}" alt="The new dialog" width="100"></a></p>`
    await api(server.base, '/state', state)
    const img = page.locator('#description img')
    await expect.poll(() => img.evaluate(el => el.naturalWidth)).toBeGreaterThan(100)
    const large = page.locator('#lightbox img')

    await img.click()
    await expect(page.getByRole('dialog', { name: 'Enlarged image' })).toBeVisible()
    await expect(large).toHaveAttribute('alt', 'The new dialog')
    expect((await large.boundingBox()).width).toBeGreaterThan(100)
    await page.keyboard.press('Escape')
    await expect(large).toBeHidden()

    await page.locator('#description a').press('Enter')
    await expect(large).toBeVisible()
    await large.click()
    await expect(large).toBeHidden()
    expect(requests).toBe(1)
    expect(page.context().pages()).toHaveLength(1)
  })

  test('conversations fold by hand, stay folded after a reload and open again on news', async ({ page }) => {
    await seed(page)
    await page.locator('[data-view="conversations"]').click()
    const cards = page.locator('#conversations .conversation')
    await cards.nth(1).locator('.conversation-head code').click()
    await expect(cards.nth(1)).toHaveClass(/folded/)
    await expect(cards.nth(1).locator('.msg')).toBeHidden()
    await page.reload()
    await page.locator('[data-view="conversations"]').click()
    await expect(cards.nth(1)).toHaveClass(/folded/)
    await page.locator('[data-act="fold-all"]').click()
    await expect(page.locator('#conversations .conversation.folded')).toHaveCount(3)
    await expect(page.locator('[data-act="fold-all"]')).toHaveText('Expand all')
    await page.locator('[data-act="fold-all"]').click()
    await expect(page.locator('#conversations .conversation.folded')).toHaveCount(0)

    // Claude answering a folded conversation opens it again
    await cards.nth(1).locator('[data-act="fold-conversation"]').first().click()
    await expect(cards.nth(1)).toHaveClass(/folded/)
    const state = stateOf('graphite')
    await api(server.base, '/state', { ...state, replies: { 3: { ref: 'c3', status: 'reply', text: 'Yes, first name only.' } } })
    await expect(page.locator('#conversations .conversation').first()).toContainText('Yes, first name only.')
    await expect(page.locator('#conversations .conversation').first()).not.toHaveClass(/folded/)

    // the same fold works on the diff, by clicking the conversation's header
    await page.locator('[data-view="diff"]').click()
    const thread = page.locator('#diff .comment.thread', { hasText: 'Why these numbers?' })
    await expect(thread).not.toHaveClass(/folded/)
    await thread.locator('.comment-head').first().click()
    await expect(thread).toHaveClass(/folded/)
    await expect(thread.getByText('Product asked for ten times the old values.')).toBeHidden()
    await thread.locator('.comment-head').first().click()
    await expect(thread).not.toHaveClass(/folded/)
  })

  test('mark as read and unread by hand', async ({ page }) => {
    await seed(page)
    await page.locator('[data-view="conversations"]').click()
    const first = page.locator('#conversations .conversation').first()
    await first.locator('[data-act="toggle-read"]').click()
    await expect(first).not.toHaveClass(/unread/)
    await expect(first.locator('[data-act="toggle-read"]')).toHaveText('Mark as unread')
    await first.locator('[data-act="toggle-read"]').click()
    await expect(page.locator('#conversations .conversation').first()).toHaveClass(/unread/)
  })
})

test.describe('reviewer picker', () => {
  test('people seen before show right away, before GitHub answers', async ({ page }) => {
    server = await startServer(repos.stack)
    const state = stateOf('graphite')
    state.people = [
      { login: 'carla', name: 'Carla Example', avatarUrl: '' },
      { login: 'finn', name: 'Finn Example', avatarUrl: '' },
    ]
    await api(server.base, '/state', state)
    await page.goto(`${server.base}/?t=${TOKEN}#branch=adrian%2Fparents-gate`)
    await page.locator('[data-act="reviewers"]').first().click()
    await page.locator('#picker input').fill('car')
    const carla = page.locator('#picker [data-person="carla"]')
    await expect(carla).toBeVisible()
    await expect(page.locator('#picker [data-person="finn"]')).toHaveCount(0)
    await carla.click()
    await expect(carla).toHaveClass(/selected/)
  })
})

test.describe('label picker', () => {
  test('labels from GitHub can be added to the PR', async ({ page }) => {
    server = await startServer(repos.stack)
    await api(server.base, '/state', stateOf('graphite'))
    await page.goto(`${server.base}/?t=${TOKEN}#branch=adrian%2Fparents-gate`)
    await page.locator('[data-act="labels"]').first().click()
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'labels-load' })])
    const [load] = await actions()
    const labels = [{ name: 'needs-qa', color: 'fbca04', description: 'Check on staging' }]
    await api(server.base, '/actions', { ids: [load.id], results: { [load.id]: { ok: true, data: labels } } })
    await page.locator('#picker [data-person="needs-qa"]').click()
    await page.locator('#diff').click({ position: { x: 5, y: 5 } })
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'labels-set', add: ['needs-qa'], remove: [] })])
    await expect(page.locator('.pr-info .label', { hasText: 'needs-qa' })).toBeVisible()
  })
})

test.describe('keyboard', () => {
  test('labels can be picked with the arrow keys, Enter and Escape', async ({ page }) => {
    server = await startServer(repos.stack)
    await api(server.base, '/state', stateOf('graphite'))
    await page.goto(`${server.base}/?t=${TOKEN}#branch=adrian%2Fparents-gate`)
    await page.locator('[data-act="labels"]').first().click()
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'labels-load' })])
    const [load] = await actions()
    const labels = [
      { name: 'needs-qa', color: 'fbca04', description: 'Check on staging' },
      { name: 'size/m', color: 'fef2c0', description: '' },
      { name: 'size/s', color: 'fef2c0', description: '' },
    ]
    await api(server.base, '/actions', { ids: [load.id], results: { [load.id]: { ok: true, data: labels } } })
    await expect(page.locator('#picker [data-person]')).toHaveCount(3)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('#picker .person.active')).toHaveAttribute('data-person', 'size/m')
    await page.keyboard.press('Enter')
    await expect(page.locator('#picker [data-person="size/m"]')).toHaveClass(/selected/)
    await page.keyboard.type('size/s')
    await expect(page.locator('#picker .person.active')).toHaveAttribute('data-person', 'size/s')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    await expect.poll(actions).toEqual([expect.objectContaining({ type: 'labels-set', add: ['size/m', 'size/s'], remove: [] })])
  })

  test('the version menu opens on its selection and keeps focus while arrowing through it', async ({ page }) => {
    await open(page, { repo: 'versions', branch: 'adrian/shared-story-intro' })
    await expect(page.locator('#versions .commit')).toHaveCount(3)
    await page.locator('[data-act="versions"]').focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('[data-version-pick="from"][value="0"]')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator('[data-act="versions"]')).toHaveText(/v1 → v3/)
    await expect(page.locator('[data-version-pick="from"][value="1"]')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator('.version-popover')).toHaveCount(0)
    await expect(page.locator('[data-act="versions"]')).toBeFocused()
  })
})

test.describe('reviewing', () => {
  test('comment fields grow with their text up to half the window', async ({ page }) => {
    await open(page)
    const line = page.locator('#diff section.file[data-file="src/gate.ts"] td.ln[data-side="new"][data-line="1"]')
    await line.hover()
    await line.locator('.add-comment').click()
    const field = page.locator('.composer textarea')
    await field.fill(Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join('\n'))
    const fits = () => field.evaluate(el => el.scrollHeight <= el.clientHeight + 1)
    expect(await fits()).toBe(true)
    await field.fill(Array.from({ length: 200 }, (_, i) => `line ${i + 1}`).join('\n'))
    expect(await fits()).toBe(false)
    expect((await field.boundingBox()).height).toBeLessThanOrEqual(page.viewportSize().height / 2 + 1)
  })

  test('⌘↵ adds a comment to the review and ⇧⌘↵ sends it to Claude now, as the buttons show', async ({ page }) => {
    await open(page)
    const comment = async (file, text) => {
      const line = page.locator(`#diff section.file[data-file="${file}"] td.ln[data-side="new"][data-line="1"]`).first()
      await line.hover()
      await line.locator('.add-comment').click()
      await page.locator('.composer textarea').fill(text)
    }
    await comment('src/gate.ts', 'Into the review')
    await expect(page.locator('.composer [data-act="save"] kbd')).toHaveText(/↵/)
    await expect(page.locator('.composer [data-act="send-now"] kbd')).toHaveText(/⇧.*↵/)
    await page.keyboard.press('ControlOrMeta+Enter')
    await expect(page.locator('[data-act="review"] .count')).toHaveText('1')
    expect((await actions()).filter(a => a.type === 'review')).toEqual([])
    await comment('src/feature.ts', 'Straight to Claude')
    await page.keyboard.press('ControlOrMeta+Shift+Enter')
    await expect.poll(async () => (await actions()).filter(a => a.type === 'review')).toEqual([expect.objectContaining({ comments: [expect.objectContaining({ text: 'Straight to Claude' })] })])
  })

  test('a line comment goes into one review sent to Claude', async ({ page }) => {
    await open(page)
    const line = page.locator('#diff section.file[data-file="src/gate.ts"] td.ln[data-side="new"][data-line="1"]')
    await line.hover()
    await line.locator('.add-comment').click()
    await page.locator('.composer textarea').fill('Use a named constant for the age')
    await page.locator('.composer [data-act="save"]').click()
    await expect(page.locator('[data-act="review"] .count')).toHaveText('1')

    await page.locator('[data-act="review"]').first().click()
    await page.locator('#summary').fill('Nearly there.')
    await page.locator('#submit [data-act="send"]').click()
    await expect.poll(actions).toEqual([
      expect.objectContaining({
        type: 'review',
        branch: 'adrian/parents-gate',
        comments: [expect.objectContaining({ kind: 'summary', text: 'Nearly there.' }), expect.objectContaining({ path: 'src/gate.ts', line: 1, side: 'new', text: 'Use a named constant for the age' })],
      }),
    ])
    await api(server.base, '/actions', { ids: (await actions()).map(a => a.id) })
    await page.locator('[data-act="review"]').first().click()
    await expect(page.locator('#submit [data-act="send"]')).toHaveText(/^Send to Claude.?⌘↵$/)
  })

  test('a draft comment moves with its line when lines above it change', async ({ page }) => {
    await open(page)
    const at = n => page.locator(`#diff section.file[data-file="src/feature.ts"] td.ln[data-side="new"][data-line="${n}"]`)
    await at(4).last().hover()
    await at(4).last().locator('.add-comment').click()
    await page.locator('.composer textarea').fill('Why 400?')
    await page.locator('.composer [data-act="save"]').click()
    const file = join(repos.stack, 'src/feature.ts')
    const before = readFileSync(file, 'utf8')
    try {
      writeFileSync(file, `// added\n// above\n${before}`)
      await api(server.base, '/state', { ...stateOf('graphite'), updatedAt: Date.now() })
      await expect(at(6).last()).toHaveClass(/commented/)
      await page.locator('[data-act="review"]').first().click()
      await page.locator('#submit [data-act="send"]').click()
      await expect.poll(actions).toEqual([expect.objectContaining({ comments: [expect.objectContaining({ path: 'src/feature.ts', line: 6, text: 'Why 400?' })] })])
    } finally {
      writeFileSync(file, before)
    }
  })

  test('a suggestion is highlighted while written, and Tab indents inside it only', async ({ page }) => {
    await open(page)
    const line = page.locator('#diff section.file[data-file="src/gate.ts"] td.ln[data-side="new"][data-line="1"]')
    await line.hover()
    await line.locator('.add-comment').click()
    const field = page.locator('.composer textarea')
    await field.fill('Simpler:')
    await page.locator('.composer [data-act="suggest"]').click()
    await expect(page.locator('.composer .mirror .hljs-keyword').first()).toHaveText('export')
    await expect(page.locator('.composer')).toHaveScreenshot('suggestion-composer.png')
    // the textarea's own text is invisible: the caret only lines up if both wrap the same
    const box = sel => page.locator(sel).evaluate(el => [el.clientWidth, el.scrollHeight, getComputedStyle(el).paddingLeft, getComputedStyle(el).fontSize])
    expect(await box('.composer .mirror')).toEqual(await box('.composer textarea'))

    // the caret sits after the block: Tab leaves the field
    await page.keyboard.press('Tab')
    await expect(field).not.toBeFocused()
    await field.focus()
    await field.evaluate(el => el.setSelectionRange(el.value.indexOf('export'), el.value.indexOf('export')))
    await page.keyboard.press('Tab')
    await expect(field).toBeFocused()
    expect(await field.inputValue()).toContain('```suggestion\n  export const isOpen')
    await page.keyboard.press('Shift+Tab')
    expect(await field.inputValue()).toContain('```suggestion\nexport const isOpen')
  })

  test('clicking the same line again keeps the text being written', async ({ page }) => {
    await open(page)
    const line = page.locator('#diff section.file[data-file="src/gate.ts"] td.ln[data-side="new"][data-line="1"]')
    await line.click()
    await page.locator('.composer textarea').fill('Half-written thought')
    await line.click()
    await expect(page.locator('.composer textarea')).toHaveValue('Half-written thought')
    await line.hover()
    await line.locator('.add-comment').click()
    await expect(page.locator('.composer textarea')).toHaveValue('Half-written thought')
  })

  test('a long file comment on an added file spans the file and leaves the code its half', async ({ page }) => {
    await open(page)
    const file = page.locator('#diff section.file.half.new-side').first()
    await file.locator('[data-file-comment]').click({ force: true })
    await page.locator('.composer textarea').fill('Why the move to a new file? '.repeat(30))
    await page.locator('.composer [data-act="save"]').click()
    const width = sel => file.locator(sel).first().evaluate(el => el.getBoundingClientRect().width)
    const body = await width('.file-body')
    expect(await width('.file-comments')).toBe(body)
    expect(await width('.file-body > table')).toBeCloseTo(body / 2, 0)
  })

  test('GitHub threads show on their lines', async ({ page }) => {
    await open(page)
    const file = page.locator('#diff section.file[data-file="src/feature.ts"]')
    await expect(file.getByText('Could this be simpler? (1)')).toBeVisible()
    await expect(file.getByText('albert').first()).toBeVisible()
  })

  test('a note sent to Claude sits between the GitHub replies written before and after it', async ({ page }) => {
    const state = stateOf('graphite')
    const thread = state.rows.find(r => r.branch === 'adrian/parents-gate').pr.threads[0]
    const reply = (body, createdAt) => ({ ...thread.comments[0], author: 'adrian', body, bodyHtml: `<p>${body}</p>`, createdAt })
    thread.comments.push(reply('Earlier reply', '2026-01-01T01:00:00Z'), reply('Later reply', '2026-01-01T02:30:00Z'))
    server = await startServer(repos.stack)
    await api(server.base, '/state', state)
    await page.clock.setFixedTime(new Date('2026-01-01T03:00:00Z'))
    await page.goto(`${server.base}/?t=${TOKEN}#branch=adrian%2Fparents-gate`)
    await page.evaluate(
      ({ thread, at }) =>
        localStorage.setItem('sent:adrian/parents-gate', JSON.stringify([
          { id: 1, kind: 'thread', thread: { id: thread.id }, path: thread.path, side: 'new', line: thread.line, text: thread.comments[0].body, note: 'Note for Claude', sentAt: at },
        ])),
      { thread, at: Date.parse('2026-01-01T02:00:00Z') },
    )
    await page.reload()
    const card = page.locator('#diff .comment.gh', { hasText: 'Could this be simpler? (1)' })
    await expect(card.locator('.gh-thread .gh-comment .markdown')).toHaveText(['Could this be simpler? (1)', 'Earlier reply', 'Note for Claude', 'Later reply'])
  })

  test('the Comments panel lists GitHub threads and jumps to them', async ({ page }) => {
    await open(page)
    await page.locator('[data-act="comments"]').click()
    await page.locator('[data-act="comments-tab"][data-tab="github"]').click()
    const items = page.locator('#comments-list .comment-item')
    await expect(items).toHaveCount(3)
    await expect(items.first()).toContainText('src/feature.ts:2')
    await expect(items.first()).toContainText('Could this be simpler? (1)')
    await page.locator('[data-act="gh-filter"][data-filter="resolved"]').click()
    await expect(items).toHaveCount(0)
    await page.locator('[data-act="gh-filter"][data-filter="all"]').click()
    await items.nth(2).click()
    await expect(page.locator('#diff .comment.gh', { hasText: 'Could this be simpler? (3)' })).toBeInViewport()
  })

  test('GitHub threads on long paths keep the path on its own full-width line in the Comments panel', async ({ page }) => {
    const state = stateOf('graphite')
    const [thread] = state.rows.find(r => r.branch === 'adrian/parents-gate').pr.threads
    Object.assign(thread, { path: 'src/frontend/memoir/de-lebensbuch/stories/leaving-home/pages/question-military-service.ts', outdated: true, resolved: true })
    thread.comments.push({ ...thread.comments[0], author: 'vomira', body: 'A long reply that still has to wrap nicely inside the narrow comments panel.' })
    server = await startServer(repos.stack)
    await api(server.base, '/state', state)
    await page.clock.setFixedTime(new Date('2026-01-01T03:00:00Z'))
    await page.goto(`${server.base}/?t=${TOKEN}#branch=adrian%2Fparents-gate`)
    await page.locator('[data-act="comments"]').click()
    await page.locator('[data-act="comments-tab"][data-tab="github"]').click()
    await page.locator('[data-act="gh-filter"][data-filter="all"]').click()
    const item = page.locator('#comments-list .comment-item', { hasText: 'question-military-service' })
    const [itemBox, pathBox] = [await item.locator('.where').boundingBox(), await item.locator('.where > code').boundingBox()]
    expect(pathBox.width).toBeCloseTo(itemBox.width, 0)
    await expect(page.locator('#comments-panel')).toHaveScreenshot('comments-panel-github-long-path.png')
  })

  test('the uncommitted switch shows only the working copy', async ({ page }) => {
    await open(page)
    await page.locator('[data-uncommitted="only"]').click()
    const changed = page.locator('#diff section.file').filter({ hasNotText: 'No longer changed' })
    await expect(changed).toHaveCount(2)
    await expect(changed.nth(0)).toHaveAttribute('data-file', 'src/gate.ts')
    await expect(changed.nth(1)).toHaveAttribute('data-file', 'notes.md')
    // GitHub threads on a file outside this view stay reachable
    await expect(page.locator('#diff section.file[data-file="src/feature.ts"]')).toContainText('No longer changed')
  })

  test('marking a file viewed counts it and survives a reload', async ({ page }) => {
    await open(page)
    const total = await page.locator('#diff section.file').count()
    await page.locator('[data-viewed="src/gate.ts"]').check()
    await expect(page.locator('#files-progress')).toHaveText(`1 / ${total} viewed`)
    await page.reload()
    await expect(page.locator('#files-progress')).toHaveText(`1 / ${total} viewed`)
  })

  test('segmented controls are radio groups the arrow keys switch', async ({ page }) => {
    await open(page)
    const split = page.getByRole('radio', { name: 'Split' })
    await expect(split).toHaveAttribute('aria-checked', 'true')
    await split.focus()
    await page.keyboard.press('ArrowRight')
    const unified = page.getByRole('radio', { name: 'Unified' })
    await expect(unified).toHaveAttribute('aria-checked', 'true')
    await expect(unified).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('radio', { name: 'Split' })).toBeFocused()
    await page.getByRole('radio', { name: 'Diff' }).focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('radio', { name: /^Conversations/ })).toHaveAttribute('aria-checked', 'true')
  })

  test('dragging the sidebar edge resizes it and the width survives a reload', async ({ page }) => {
    await open(page)
    const handle = await page.locator('#sidebar-resize').boundingBox()
    await page.mouse.move(handle.x + 3, handle.y + 200)
    await page.mouse.down()
    await page.mouse.move(420, handle.y + 200, { steps: 4 })
    await page.mouse.up()
    const width = () => page.locator('#sidebar').evaluate(el => Math.round(el.getBoundingClientRect().width))
    await expect.poll(width).toBe(420)
    await page.reload()
    await expect.poll(width).toBe(420)
    await page.locator('#sidebar-resize').dblclick()
    await expect.poll(width).toBe(300)
  })
})

test('a lost connection shows a big alert', async ({ page }) => {
  await open(page)
  await page.route('**/state?*', route => route.abort())
  await server.stop()
  await expect(page.locator('#offline-alert')).toBeVisible({ timeout: 10_000 })
  await expect(page).toHaveScreenshot('offline-alert.png')
})

test('hidden lines unfold 20 at a time, and all at once from the file header', async ({ page }) => {
  await open(page, { state: 'untracked', repo: 'plain', branch: 'adrian/quick-fix' })
  const file = page.locator('section.file[data-file="src/long.ts"]')
  const code = file.locator('table.diff')
  await file.getByRole('button', { name: 'Expand 20 lines up' }).click()
  await expect(code).toContainText('item27 = 27')
  await expect(code).not.toContainText('item26 = 26')
  await expect(file.getByRole('button', { name: 'Expand 20 lines down' })).toHaveCount(0)
  await file.getByRole('button', { name: 'Expand all lines' }).click()
  await expect(code).toContainText('item1 = 1')
  await expect(code).toContainText('item60 = 60')
})

test('during a restack a branch’s diff shows only its own changes', async () => {
  const repo = restackRepo()
  try {
    server = await startServer(repo.dir)
    const rows = [
      { branch: 'b', parent: 'a', base: repo.aBefore, isCurrent: true, lane: '<svg/>' },
      { branch: 'a', parent: 'main', lane: '<svg/>' },
      { branch: 'main', isTrunk: true, lane: '<svg/>' },
    ]
    await api(server.base, '/state', { trunk: 'main', current: 'b', rows })
    const files = async () => [...(await api(server.base, '/diff?branch=b')).diff.matchAll(/^diff --git a\/(\S+)/gm)].map(m => m[1])
    // a was rebased, b not yet
    expect(await files()).toEqual(['b.txt', 'shared.txt'])
    // b stops on a conflict: the worktree holds the half-rebased b
    repo.rebaseB()
    expect(await files()).toEqual(['b.txt', 'shared.txt'])
  } finally {
    rmSync(repo.dir, { recursive: true, force: true })
  }
})
