import { useState, useEffect, useSyncExternalStore, useRef, type FormEvent } from 'react'
import type { ProjectDetail, ProjectList } from '../engine/dashboard.ts'
import { Markdown } from './markdown.tsx'
import { parseWireframeMockup, type MockupToken, type MockupViewport } from './mockup.ts'
import { language, digits, stamp } from './reference/public/locale.ts'
import { workflowProgress, type RoleState } from './workflow-status.ts'
const l = (fa: string, en: string) => (language === 'fa' ? fa : en)
const label = (k: string) =>
  (
    ({
      discovery: l('شناخت نیازها', 'Discovery'),
      questions: l('پرسش‌ها', 'Questions'),
      review: l('بررسی محدوده', 'Scope review'),
      approved: l('تأیید شده', 'Approved'),
      building: l('ساخت و آزمون', 'Build and test'),
      blocked: l('متوقف شده', 'Blocked'),
      ready: l('آمادهٔ تحویل', 'Ready'),
      handoff: l('تحویل در ویرایشگر', 'Editor handoff'),
      fixture: l('نمونهٔ آزمایشی', 'Scripted example'),
      product: l('محصول', 'Product'),
      experience: l('طراحی', 'Design'),
      research: l('پژوهش', 'Research'),
      lead: l('معماری', 'Architecture'),
      web: l('رابط کاربری', 'Frontend'),
      server: l('سرور', 'Backend'),
      tests: l('آزمون', 'Tests'),
      ops: l('عملیات', 'Operations'),
      integrate: l('یکپارچه‌سازی', 'Integration'),
      repair: l('اصلاح', 'Repair'),
      audit: l('بازبینی', 'Audit'),
      visual: l('بازبینی بصری', 'Visual review'),
      quality: l('کیفیت', 'Quality'),
      start: l('شروع', 'Started'),
      finish: l('پایان', 'Finished'),
      failed: l('ناموفق', 'Failed'),
      stage: l('مرحله', 'Stage'),
      verification: l('راستی‌آزمایی', 'Verification'),
      'repair-needed': l('نیاز به اصلاح', 'Repair required'),
      run: l('ادامهٔ کار', 'Continue run'),
      export: l('دریافت کد', 'Export source'),
      deploy: l('اجرای محلی', 'Deploy locally'),
      stop: l('توقف', 'Stop'),
      rollback: l('بازگشت', 'Rollback'),
      deployed: l('اجرا شد', 'Deployed'),
      exported: l('ذخیره شد', 'Exported'),
      stopped: l('متوقف شد', 'Stopped'),
    }) as Record<string, string>
  )[k] ?? k
function splitRepair(text: string): { title?: string; body: string } {
  const idx = text.indexOf(': ')
  if (idx > 0 && idx <= 140 && !text.slice(0, idx).includes('\n')) {
    return { title: text.slice(0, idx).trim(), body: text.slice(idx + 2).trim() }
  }
  return { body: text }
}
const roleStateLabel = (state: RoleState) =>
  state === 'done'
    ? l('انجام شد', 'Done')
    : state === 'running'
      ? l('در حال اجرا', 'Running')
      : state === 'failed'
        ? l('ناموفق', 'Failed')
        : state === 'interrupted'
          ? l('متوقف شد', 'Interrupted')
          : l('در انتظار', 'Pending')
const subscribe = (refresh: () => void) => {
  document.addEventListener('localechange', refresh)
  window.addEventListener('hashchange', refresh)
  return () => {
    document.removeEventListener('localechange', refresh)
    window.removeEventListener('hashchange', refresh)
  }
}
const snapshot = () => language + location.hash
function errorText(code: string) {
  if (code === 'STALE' || code === 'BUSY')
    return l(
      'پروژه تغییر کرده یا در حال اجراست. تازه‌سازی کنید.',
      'Project changed or busy. Refresh before continuing.',
    )
  if (code === 'INVALID_ANSWER')
    return l('پاسخ با ساختار تعیین‌شده مطابقت ندارد.', 'Answer does not match the task schema.')
  if (code === 'INTERRUPTED')
    return l(
      'اجرای پیشین قطع شد. وضعیت را بررسی و ادامه دهید.',
      'Previous operation interrupted. Check progress before resuming.',
    )
  if (code === 'EXISTS') return l('این شناسه قبلاً استفاده شده است.', 'This ID is already in use.')
  return (
    l(
      'عملیات کامل نشد. ورودی و وضعیت ابزار را بررسی کنید.',
      'Operation did not complete. Check inputs and tool status.',
    ) +
    ' · ' +
    code
  )
}
async function request<T>(path: string, body?: unknown): Promise<T> {
  const token = body ? (await (await fetch('/api/token')).json()).csrf : ''
  const res = await fetch('/api/ai' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-csrf-token': token },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) throw Error(data.code)
  return data
}
function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault()
  return Object.fromEntries(new FormData(e.currentTarget))
}
function next(p: ProjectList['projects'][number]) {
  if (p.running) return l('در حال اجرا', 'Running')
  if (p.error) return errorText(p.error)
  if (p.waiting.length) return l('پاسخ به وظایف', 'Answer tasks') + ' · ' + digits(p.waiting.length)
  if (p.provider === 'fixture') return l('مشاهدهٔ نمونه', 'Inspect example')
  return p.stage === 'ready'
    ? l('مشاهدهٔ نتایج', 'View results')
    : p.stage === 'review'
      ? l('تصمیم مالک', 'Owner decision')
      : p.stage === 'questions'
        ? l('پاسخ به پرسش‌ها', 'Answer questions')
        : p.stage === 'blocked'
          ? l('بازنگری محدوده', 'Revise scope')
          : label('run')
}
function renderMockupTokens(tokens: MockupToken[], keyPrefix: string) {
  return tokens.map((tok, i) => {
    const key = keyPrefix + '-' + i
    if (tok.type === 'text') return <span key={key}>{tok.text}</span>
    if (tok.type === 'input') return <span key={key} className="mInput" aria-hidden="true" />
    if (tok.type === 'meter') {
      return (
        <span key={key} className="mMeter" aria-hidden="true">
          {Array.from({ length: tok.total }, (_, idx) => (
            <i key={key + '-d-' + idx} className={idx < tok.filled ? 'mDot on' : 'mDot'} />
          ))}
        </span>
      )
    }
    if (tok.type === 'warn')
      return (
        <span key={key} className="mBadge mWarn">
          {tok.text}
        </span>
      )
    if (tok.type === 'out')
      return (
        <span key={key} className="mBadge mOut">
          {tok.text}
        </span>
      )
    if (tok.type === 'search')
      return (
        <span key={key} className="mSearch">
          {tok.text}
        </span>
      )
    if (tok.type === 'cta')
      return (
        <span key={key} className="mCta">
          {tok.text}
        </span>
      )
    return (
      <span key={key} className="mChip">
        {tok.text}
      </span>
    )
  })
}
function ConceptPreview({
  projectId,
  concept,
}: {
  projectId: string
  concept: Record<string, string>
}) {
  const [viewport, setViewport] = useState<MockupViewport>('desktop')
  const [mode, setMode] = useState<'mockup' | 'wireframe'>('mockup')
  const hasWorkerMockup = Boolean(concept.mockup?.trim())
  const sketch = (viewport === 'mobile' ? concept.mobile : concept.desktop) || concept.desktop || ''
  const parsed = !hasWorkerMockup ? parseWireframeMockup(sketch, concept.name || 'Design') : null
  return (
    <div className="aiPreview">
      <div className="aiPreviewBar">
        <fieldset className="aiSegmented" aria-label={l('نمای صفحه', 'Viewport')}>
          <button
            type="button"
            aria-pressed={viewport === 'desktop'}
            onClick={() => setViewport('desktop')}
          >
            {l('رایانه', 'Desktop')}
          </button>
          <button
            type="button"
            aria-pressed={viewport === 'mobile'}
            onClick={() => setViewport('mobile')}
          >
            {l('موبایل', 'Mobile')}
          </button>
        </fieldset>
        <fieldset className="aiSegmented" aria-label={l('حالت نمایش', 'Preview mode')}>
          <button type="button" aria-pressed={mode === 'mockup'} onClick={() => setMode('mockup')}>
            {l('پیش‌نمایش', 'Mockup')}
          </button>
          <button
            type="button"
            aria-pressed={mode === 'wireframe'}
            onClick={() => setMode('wireframe')}
          >
            {l('طرح متنی', 'Wireframe')}
          </button>
        </fieldset>
      </div>
      {mode === 'mockup' ? (
        <div className={viewport === 'mobile' ? 'aiDeviceFrame mobile' : 'aiDeviceFrame'}>
          <div className="aiDeviceChrome" aria-hidden="true">
            <span className="aiDots">
              <i />
              <i />
              <i />
            </span>
            <span className="aiDeviceTitle">
              {concept.name} · {viewport === 'mobile' ? '375px' : '1280px'}
            </span>
          </div>
          {hasWorkerMockup ? (
            <iframe
              sandbox=""
              src={
                '/api/ai/' +
                encodeURIComponent(projectId) +
                '/mockup?concept=' +
                encodeURIComponent(concept.name) +
                '&lang=' +
                (language === 'fa' ? 'fa' : 'en')
              }
              title={`${concept.name} (${viewport})`}
              className={viewport === 'mobile' ? 'aiMockupFrame mobile' : 'aiMockupFrame'}
            />
          ) : (
            parsed && (
              <div className="aiMockupCanvas" dir="ltr">
                {parsed.caption && <div className="mCaption">{parsed.caption}</div>}
                {parsed.header.length > 0 && (
                  <div className="mTop">
                    {parsed.header.map((row, rIdx) => (
                      <div key={'h-' + rIdx} className="mTopRow">
                        {renderMockupTokens(row, 'h-' + rIdx)}
                      </div>
                    ))}
                  </div>
                )}
                <div className={parsed.columns.length > 1 ? 'mSplit' : 'mStack'}>
                  {parsed.columns.map((col, cIdx) => (
                    <div key={'c-' + cIdx} className={cIdx === 1 ? 'mCol mSide' : 'mCol'}>
                      {col.map((group, gIdx) => (
                        <div key={'g-' + cIdx + '-' + gIdx} className="mCard">
                          {group.map((row, rIdx) => (
                            <div key={'r-' + cIdx + '-' + gIdx + '-' + rIdx} className="mLine">
                              {renderMockupTokens(row, 't-' + cIdx + '-' + gIdx + '-' + rIdx)}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      ) : (
        <pre className="aiWireframe" dir="ltr">
          <code>{sketch}</code>
        </pre>
      )}
    </div>
  )
}
export function Projects() {
  useSyncExternalStore(subscribe, snapshot)
  const [section, id, issue] = location.hash.slice(1).split('/')
  const active = section === 'projects'
  const title = l('پروژه‌های هوش مصنوعی', 'AI projects')
  return (
    <>
      <nav className="workspaceTabs" aria-label={l('فضای کار', 'Workspace')}>
        <a href="#issues" aria-current={!active ? 'page' : undefined}>
          {l('تغییرات مخزن', 'Repository changes')}
        </a>
        <a id="projectsLink" href="#projects" aria-current={active ? 'page' : undefined}>
          {title}
        </a>
      </nav>
      {active && (
        <main id="aiProjects" className="ai" key={location.hash}>
          <Panel id={id === 'issue' && issue ? '' : id || ''} issue={issue} title={title} />
        </main>
      )}
    </>
  )
}
function Panel({ id, issue, title }: { id: string; issue?: string; title: string }) {
  const [index, setIndex] = useState<ProjectList>()
  const [p, set] = useState<ProjectDetail>()
  const [err, fail] = useState('')
  const [sending, send] = useState(false)
  const [task, view] = useState({ key: '', text: '' })
  const [more, expand] = useState(false)
  const [image, show] = useState('')
  const epoch = useRef(0)
  const base = '/' + id
  async function refresh() {
    const n = ++epoch.current
    try {
      await fetch('/api/session')
      const list = await request<ProjectList>('')
      const project = id ? await request<ProjectDetail>(base) : undefined
      if (n === epoch.current) {
        setIndex(list)
        set(project)
        fail('')
      }
    } catch (e) {
      if (n === epoch.current) fail((e as Error).message)
    }
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    void refresh()
    return () => {
      epoch.current++
    }
  }, [id])
  useEffect(() => {
    if (sending) return
    const active = p?.running || (!id && index?.projects.some((x) => x.running))
    let disposed = false
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      clearTimeout(timer)
      if (disposed || document.hidden) return
      await refresh()
      if (!disposed) schedule()
    }
    function schedule() {
      timer = setTimeout(poll, active ? 1200 : 3000)
    }
    const onVisibility = () => {
      clearTimeout(timer)
      if (!document.hidden) void poll()
    }
    document.addEventListener('visibilitychange', onVisibility)
    schedule()
    return () => {
      disposed = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [index, p, sending, id])
  async function act(action: string, data: Record<string, unknown> = {}, createId = '') {
    if (sending) return
    const n = ++epoch.current
    send(true)
    fail('')
    try {
      const result = await request<ProjectDetail>(
        '/' + (createId || id) + '/' + action,
        p ? { ...data, version: p.version } : data,
      )
      if (n !== epoch.current) return
      if (createId) {
        location.hash = 'projects/' + createId
        return
      }
      set(result)
      view({ key: '', text: '' })
      show('')
    } catch (e) {
      if (n === epoch.current) fail((e as Error).message)
    } finally {
      send(false)
    }
  }
  const tabs = index?.projects.filter((row) => !issue || row.issue === issue)
  const live = p?.routes.some((r) => r.provider !== 'handoff')
  const locked = sending || p?.running
  const run =
    p && ['discovery', 'approved', 'building'].includes(p.stage) && p.provider !== 'fixture'
  const confirm = (action: string, data: Record<string, unknown> = {}) => {
    if (
      p &&
      window.confirm(
        label(action) +
          ' · ' +
          id +
          ' · ' +
          (action === 'rollback' ? p.releases.at(-2)?.release : p.release),
      )
    )
      void act(action, { ...data, confirm: p.version })
  }
  return (
    <>
      <div className="aiLine">
        {id || issue ? <a href="#projects">‹ {title}</a> : <h1>{title}</h1>}
        <button type="button" disabled={sending} onClick={refresh}>
          {l('تازه‌سازی', 'Refresh')}
        </button>
      </div>
      {err && (
        <div role="alert" className="bad">
          {errorText(err)}
        </div>
      )}
      {!index && !err && <p role="status">{l('در حال بارگذاری…', 'Loading…')}</p>}
      {index && !id && (
        <div className="aiGrid">
          <section>
            <h2>
              {issue ? (
                <a href={'#issue/' + issue}>
                  {l('درخواست', 'Issue')} <bdi>{issue}</bdi>
                </a>
              ) : (
                l('پروژه‌های محلی', 'Local projects')
              )}{' '}
              · {digits(tabs?.length)}
            </h2>
            {!tabs?.length && (
              <p>
                {l(
                  'پروژه‌ای پیدا نشد. برای اتصال، پروژه را باز کنید.',
                  'No matching projects. Open a project to link it.',
                )}
              </p>
            )}
            {tabs?.map((row) => (
              <a className="aiCard" key={row.id} href={'#projects/' + row.id}>
                <div className="aiLine">
                  <bdi>{row.id}</bdi>
                  <small>{label(row.stage)}</small>
                </div>
                <span dir="auto">{row.idea}</span>
                <small>
                  {label(row.provider)} · {next(row)} · {stamp(row.updated)}
                </small>
              </a>
            ))}
          </section>
          <section className="aiCreate">
            <h2>{l('پروژهٔ تازه', 'New project')}</h2>
            <form
              id="aiCreate"
              onSubmit={(e) => {
                const { project, ...data } = fields(e)
                void act('create', data, String(project))
              }}
            >
              <label>
                {l('شناسهٔ انگلیسی پروژه', 'Project ID')}
                <input
                  name="project"
                  dir="ltr"
                  pattern="[a-z]([a-z0-9]|-){0,47}"
                  required
                  placeholder="my-project"
                />
              </label>
              <label>
                {l('چه چیزی، برای چه کسی و با چه هدفی؟', 'What should we build, for whom and why?')}
                <textarea dir="auto" name="idea" maxLength={8000} required />
              </label>
              <label>
                {l('روش اجرا', 'Provider')}
                <select name="provider">
                  {index.providers.map((k) => (
                    <option value={k} key={k}>
                      {label(k)}
                    </option>
                  ))}
                </select>
              </label>
              <small>
                {l(
                  'ایجاد پروژه به‌تنهایی هیچ درخواستی به مدل نمی‌فرستد.',
                  'Creating a project sends no model requests.',
                )}
              </small>
              <button type="submit" className="primary" disabled={sending}>
                {l('ایجاد پروژه', 'Create project')}
              </button>
            </form>
          </section>
        </div>
      )}
      {index && p && (
        <>
          <div
            className="hero"
            data-version={p.version}
            data-stage={p.stage}
            data-running={p.running}
            data-error={p.error || ''}
          >
            <div className="aiLine">
              <bdi>{p.id}</bdi>
              <span>
                {label(p.provider)} · {label(p.stage)}
              </span>
            </div>
            <h1 dir="auto">{p.idea}</h1>
            <div role="status">
              {next(p)} · {l('دور', 'Round')} {digits(p.round)} · {l('اصلاح', 'Repairs')}{' '}
              {digits(p.attempt)}
            </div>
          </div>
          <div className="aiGrid">
            <div>
              {p.failure && p.failure.length > 0 && (
                <section className="aiRepairs" aria-label={l('موارد اصلاح', 'Repair items')}>
                  <div className="aiLine">
                    <h2>{l('موارد اصلاح', 'Repair items')}</h2>
                    <span className="aiRepairCount">{digits(p.failure.length)}</span>
                  </div>
                  <ol className="aiRepairList">
                    {p.failure.map((f, i) => {
                      const { title, body } = splitRepair(f)
                      return (
                        <li className="aiRepairItem" key={String(i) + f}>
                          <span className="aiRepairIndex" aria-hidden="true">
                            {digits(i + 1)}
                          </span>
                          <div className="aiRepairContent">
                            {title && (
                              <strong className="aiRepairTitle" dir="auto">
                                {title}
                              </strong>
                            )}
                            <p className="aiRepairBody" dir="auto">
                              {body}
                            </p>
                          </div>
                        </li>
                      )
                    })}
                  </ol>
                </section>
              )}
              {p.stage === 'questions' && (
                <section>
                  <h2>{label('questions')}</h2>
                  {p.pending?.map((q) => (
                    <div className="aiPrompt" key={q.question}>
                      <strong dir="auto">{q.question}</strong>
                      <p dir="auto">{q.impact}</p>
                      <ul>
                        {q.options.map((option) => (
                          <li dir="auto" key={option}>
                            {option}
                          </li>
                        ))}
                      </ul>
                      <small>
                        {l('پیشنهاد', 'Recommendation')} · <bdi>{q.recommendation}</bdi>
                      </small>
                    </div>
                  ))}
                </section>
              )}
              {p.scope && (
                <section>
                  <h2>{l('مسیرهای طراحی', 'Design directions')}</h2>
                  {p.scope.experience?.concepts?.map((c) => (
                    <details key={c.name} className="aiConceptCard">
                      <summary className="aiConceptSummary">
                        <bdi>{c.name}</bdi>
                        {c.name === p.scope?.experience.recommended && (
                          <span className="aiRecommended">★ {l('پیشنهادی', 'Recommended')}</span>
                        )}
                      </summary>
                      <ConceptPreview projectId={id} concept={c} />
                      <dl className="aiConcept">
                        {c[language] && (
                          <div>
                            <dt>{l('متن رابط', 'Interface copy')}</dt>
                            <dd className="aiCopy" dir="auto">
                              {c[language]}
                            </dd>
                          </div>
                        )}
                        {Object.entries({
                          navigation: l('پیمایش', 'Navigation'),
                          interaction: l('تعامل', 'Interaction'),
                          typography: l('تایپوگرافی', 'Typography'),
                          tradeoff: l('محدودیت', 'Tradeoff'),
                        }).map(([k, name]) => {
                          const value = c[k]
                          if (!value) return null
                          return (
                            <div key={k}>
                              <dt>{name}</dt>
                              <dd dir="auto">
                                <Markdown text={value} />
                              </dd>
                            </div>
                          )
                        })}
                      </dl>
                    </details>
                  ))}
                  <Markdown text={p.scope.experience?.rationale} />
                  {p.design &&
                    Object.entries({
                      spec: l('مشخصات', 'Specification'),
                      plan: l('برنامهٔ اجرا', 'Implementation plan'),
                      contract: l('قرارداد فنی', 'Technical contract'),
                      risks: l('ریسک‌ها', 'Risks'),
                    }).map(([key, name]) => (
                      <details key={key}>
                        <summary>{name}</summary>
                        <Markdown text={p.design?.[key as keyof typeof p.design]} />
                      </details>
                    ))}
                  <details id="aiScope">
                    <summary>
                      {l('محدوده، معماری و مسیرهای آزمون', 'Full scope, architecture and journeys')}
                    </summary>
                    <textarea
                      readOnly
                      aria-label={l('جزئیات', 'Details')}
                      dir="auto"
                      value={JSON.stringify(p.scope, null, 2)}
                    />
                  </details>
                  <p>
                    {l('شناسهٔ بررسی', 'Review ID')} <code id="reviewId">{p.review}</code>
                  </p>
                  {p.stage === 'review' && p.provider !== 'fixture' && (
                    <form
                      id="aiApprove"
                      onSubmit={(e) => {
                        const data = fields(e)
                        if (window.confirm(l('تأیید محدوده', 'Approve scope') + ' · ' + p.review))
                          void act('approve', { ...data, review: p.review })
                      }}
                    >
                      <label>
                        {l('نام مالک', 'Owner alias')}
                        <input required name="owner" />
                      </label>
                      <button className="primary" disabled={locked} type="submit">
                        {l('تأیید محدوده', 'Approve scope')} · {p.review}
                      </button>
                    </form>
                  )}
                </section>
              )}
              {p.waiting.length > 0 && (
                <section>
                  <h2>{l('وظایف در انتظار پاسخ', 'Pending handoffs')}</h2>
                  {p.waiting.map((key) => (
                    <button
                      type="button"
                      disabled={locked}
                      key={key}
                      data-task={key}
                      onClick={async () => {
                        view({ key, text: '' })
                        try {
                          const answer = await request<{ text: string }>(base + '/task?key=' + key)
                          view((old) => (old.key === key ? { key, text: answer.text } : old))
                        } catch (e) {
                          fail((e as Error).message)
                        }
                      }}
                    >
                      {label(key.split('-')[0])} · <bdi>{key}</bdi>
                    </button>
                  ))}
                  {task.text && (
                    <form
                      key={task.key}
                      id="aiHandoff"
                      onSubmit={(e) => void act('handoff', { ...fields(e), key: task.key })}
                    >
                      <textarea
                        readOnly
                        aria-label={l('جزئیات', 'Details')}
                        dir="auto"
                        value={task.text}
                      />
                      <label>
                        {l('پاسخ JSON', 'JSON answer')}
                        <textarea name="answer" dir="ltr" required />
                      </label>
                      <button type="submit" disabled={locked}>
                        {l('ثبت پاسخ', 'Submit answer')}
                      </button>
                    </form>
                  )}
                </section>
              )}
              {run && (
                <section>
                  <h2>{l('اجرای گردش کار', 'Workflow run')}</h2>
                  {live && (
                    <>
                      <p>
                        {l(
                          'اطلاعات پروژه و کد ممکن است به ابزارهای زیر ارسال شوند و اعتبار مصرف کنند.',
                          'Project context and source may be sent to these providers and consume credits.',
                        )}
                      </p>
                      <ul className="aiRoutes">
                        {workflowProgress(p.routes, p.events, p.running).map((r) => (
                          <li key={r.role} data-state={r.state}>
                            <span>
                              <strong>{label(r.role)}</strong> · {label(r.provider)}{' '}
                              {r.model && <bdi>{r.model}</bdi>}
                            </span>
                            <span className={'aiRouteState ' + r.state}>
                              {roleStateLabel(r.state)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <button
                    id="aiRun"
                    className="primary"
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      if (
                        !live ||
                        window.confirm(
                          l(
                            'اجازهٔ استفاده از ابزارهای فهرست‌شده برای این اجرا؟',
                            'Authorize listed providers for this run?',
                          ),
                        )
                      )
                        void act('run', live ? { consent: p.version } : {})
                    }}
                  >
                    {locked ? l('در حال اجرا…', 'Running…') : label('run')}
                  </button>
                </section>
              )}
              {p.provider !== 'fixture' && (
                <section>
                  <form id="aiAnswer" key={p.round} onSubmit={(e) => void act('answer', fields(e))}>
                    <label>
                      {p.stage === 'questions'
                        ? l('پاسخ شما', 'Your answers')
                        : l(
                            'بازنگری محدوده و شروع دور جدید',
                            'Revise scope and begin another round',
                          )}
                      <textarea name="answer" dir="auto" required />
                    </label>
                    <button type="submit" disabled={locked}>
                      {l('ثبت و بازگشت به بررسی', 'Submit for review')}
                    </button>
                  </form>
                </section>
              )}
              {p.reviews && Object.keys(p.reviews).length > 0 && (
                <section>
                  <h2>{l('نتیجهٔ بازبینی کیفیت و امنیت', 'Quality and audit reviews')}</h2>
                  {Object.entries(p.reviews).map(([role, r]) => (
                    <details key={role} open={r.verdict !== 'pass'}>
                      <summary>
                        <bdi>{role}</bdi> · <span>{r.verdict}</span>
                      </summary>
                      {r.evidence && <Markdown text={r.evidence} />}
                      {r.issues.length > 0 && (
                        <ul>
                          {r.issues.map((issue, idx) => (
                            <li dir="auto" key={role + '-' + idx}>
                              {issue}
                            </li>
                          ))}
                        </ul>
                      )}
                    </details>
                  ))}
                </section>
              )}
              {p.visual && (
                <section>
                  <h2>{label('visual')}</h2>
                  <p dir="auto">{p.visual.comparison}</p>
                  <ul>
                    {p.visual.findings.map((item, i) => (
                      <li key={i} dir="auto">
                        <strong>{item.location}</strong> · {item.severity} · {item.observation} ·{' '}
                        {item.fix}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {(p.release || p.captures.length > 0) && (
                <section>
                  <h2>
                    {l('شواهد آزمون', 'Test evidence')}
                    {p.release ? ' · ' + digits(p.cases?.length) : ''}
                  </h2>
                  {p.health && <p dir="ltr">{p.health}</p>}
                  {p.checks && (
                    <details>
                      <summary>{l('کنترل کیفیت', 'Quality checks')}</summary>
                      <textarea
                        readOnly
                        aria-label={l('جزئیات', 'Details')}
                        value={JSON.stringify(p.checks, null, 2)}
                      />
                    </details>
                  )}
                  {p.cases?.map((c) => (
                    <details key={c.key}>
                      <summary>
                        <bdi>{c.key}</bdi>
                      </summary>
                      {c.decision && (
                        <p>
                          {l('مسیر', 'Route')} · <bdi>{c.decision}</bdi>
                        </p>
                      )}
                      {c.joined && (
                        <p>
                          {l('اجرای هم‌زمان تأیید شد', 'Verified parallel join')} ·{' '}
                          <bdi>{c.overlap.join(' + ')}</bdi>
                        </p>
                      )}
                      {c.steps?.map((step) => (
                        <div key={step.step} className="aiLine">
                          <code>{step.write}</code>
                          <span>
                            {digits(step.attempts)} {l('تلاش', 'attempts')}
                          </span>
                        </div>
                      ))}
                      {c.persisted && (
                        <small>{l('ماندگاری داده تأیید شد', 'Persistence verified')}</small>
                      )}
                    </details>
                  ))}
                  {p.captures.length > 0 && (
                    <label>
                      {l('تصویر آزمون', 'Test screenshot')}
                      <select id="aiCapture" value={image} onChange={(e) => show(e.target.value)}>
                        <option value="">—</option>
                        {p.captures.map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {image && p.captures.includes(image) && (
                    <img
                      alt={image}
                      src={
                        '/api/ai/' +
                        id +
                        '/capture?key=' +
                        encodeURIComponent(image) +
                        '&round=' +
                        p.round +
                        '&attempt=' +
                        p.attempt
                      }
                    />
                  )}
                </section>
              )}
            </div>
            <div>
              <section>
                <h2>{l('درخواست مرتبط', 'Linked issue')}</h2>
                {p.issue && (
                  <a href={'#issue/' + p.issue}>
                    <bdi>{p.issue}</bdi>
                  </a>
                )}
                <select
                  aria-label={l('انتخاب درخواست', 'Choose issue')}
                  id="aiLink"
                  value={p.issue ?? ''}
                  disabled={locked}
                  onChange={(e) => void act('link', { issue: e.target.value })}
                >
                  <option value="">{l('بدون اتصال', 'Unlinked')}</option>
                  {index.issues.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </section>
              {(p.release || p.releases.length > 0) && (
                <section>
                  <h2>{l('تحویل محلی', 'Local delivery')}</h2>
                  {p.release && (
                    <>
                      <code id="releaseId">{p.release}</code>
                      <button
                        disabled={locked}
                        type="button"
                        id="aiExport"
                        hidden={!!p.exported}
                        onClick={() => confirm('export')}
                      >
                        {label('export')}
                      </button>
                      {p.exported && (
                        <p dir="ltr" id="aiExported">
                          {p.exported}
                        </p>
                      )}
                      <form
                        id="aiDeploy"
                        onSubmit={(e) => confirm('deploy', { ...fields(e), release: p.release })}
                      >
                        <label>
                          {l('درگاه محلی', 'Local port')}
                          <input
                            type="number"
                            name="port"
                            required
                            min="1024"
                            max="65535"
                            defaultValue="3000"
                          />
                        </label>
                        <button type="submit" disabled={locked}>
                          {label('deploy')}
                        </button>
                      </form>
                    </>
                  )}
                  {p.releases.map((r, i) => (
                    <p key={r.release + String(i)}>
                      <bdi>
                        {r.release} · {r.port}
                      </bdi>
                      {r.running && (
                        <a href={'http://127.0.0.1:' + r.port} target="_blank" rel="noreferrer">
                          {l('مشاهدهٔ برنامه', 'Open app')}
                        </a>
                      )}
                    </p>
                  ))}
                  {p.releases.at(-1)?.running && (
                    <button
                      disabled={locked}
                      id="aiStop"
                      type="button"
                      onClick={() => confirm('stop')}
                    >
                      {label('stop')}
                    </button>
                  )}
                  {p.releases.length > 1 && (
                    <form id="aiRollback" onSubmit={(e) => confirm('rollback', fields(e))}>
                      <label>
                        {l('مسئول', 'Operator')}
                        <input required name="operator" />
                      </label>
                      <label>
                        {l('علت بازگشت', 'Rollback reason')}
                        <input required name="reason" />
                      </label>
                      <button type="submit" disabled={locked}>
                        {label('rollback')}
                      </button>
                    </form>
                  )}
                </section>
              )}
              <section>
                <h2>{l('تاریخچهٔ اجرا', 'Run history')}</h2>
                <small>
                  {digits(p.calls)} {l('فراخوانی', 'calls')}
                </small>
                <ol>
                  {p.events
                    .slice()
                    .reverse()
                    .slice(0, more ? undefined : 12)
                    .map((event, i) => (
                      <li key={event.at + String(i)}>
                        <strong>
                          {[event.type, event.role, event.stage]
                            .filter(Boolean)
                            .map((k) => label(String(k)))
                            .join(' · ')}
                        </strong>
                        <small>
                          {event.provider && label(event.provider)} {stamp(event.at)}
                        </small>
                        {event.detail && <p dir="auto">{event.detail}</p>}
                        {event.items && event.items.length > 0 && (
                          <details className="aiEventItems">
                            <summary>
                              {digits(event.items.length)} {l('مورد', 'issues')}
                            </summary>
                            <ul>
                              {event.items.map((item, idx) => (
                                <li key={String(idx) + item} dir="auto">
                                  {splitRepair(item).title ?? item}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </li>
                    ))}
                </ol>
                {p.events.length > 12 && (
                  <button type="button" onClick={() => expand(!more)}>
                    {more ? l('کمتر', 'Show less') : l('نمایش همه', 'Show all')}
                  </button>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </>
  )
}
