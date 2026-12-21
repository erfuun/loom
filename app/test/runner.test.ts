import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { run } from '../github.ts'
import { checks, git } from '../runner.ts'

test('git helper strips inherited hook GIT_DIR and targets cwd only', async () => {
  const outer = mkdtempSync(join(tmpdir(), 'loom-outer-'))
  const inner = mkdtempSync(join(tmpdir(), 'loom-inner-'))
  const saved = {
    GIT_DIR: process.env.GIT_DIR,
    GIT_WORK_TREE: process.env.GIT_WORK_TREE,
    GIT_INDEX_FILE: process.env.GIT_INDEX_FILE,
  }
  try {
    await git(outer, 'init', '-b', 'main')
    await git(inner, 'init', '-b', 'main')
    process.env.GIT_DIR = join(outer, '.git')
    process.env.GIT_WORK_TREE = outer
    process.env.GIT_INDEX_FILE = join(outer, '.git', 'index')
    writeFileSync(join(inner, 'note.txt'), 'isolated\n')
    await run('git', ['add', 'note.txt'], inner)
    await git(
      inner,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@localhost',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-m',
      'test: inner commit',
    )
    assert.equal(await git(outer, 'status', '--porcelain'), '')
    assert.match(await git(inner, 'log', '-n', '1', '--oneline'), /inner commit/)
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
    rmSync(outer, { recursive: true, force: true })
    rmSync(inner, { recursive: true, force: true })
  }
})

test('checks reports clear error for repos without Thread or Docker package layout', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'loom-unsupported-'))
  const out = mkdtempSync(join(tmpdir(), 'loom-out-'))
  try {
    await git(repo, 'init', '-b', 'main')
    writeFileSync(join(repo, 'README.md'), '# Bare repo\n')
    await git(repo, 'add', 'README.md')
    await git(
      repo,
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@localhost',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-m',
      'chore: init',
    )
    await assert.rejects(
      () => checks(repo, undefined, out),
      (err: Error & { status?: number }) => {
        assert.equal(err.status, 409)
        assert.equal(err.message, 'EXTERNAL_REPO_UNSUPPORTED_USE_AI_PROJECTS')
        return true
      },
    )
  } finally {
    rmSync(repo, { recursive: true, force: true })
    rmSync(out, { recursive: true, force: true })
  }
})
