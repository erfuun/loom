import { Projects } from './projects.tsx'
import { UnstyledButton } from '@mantine/core'
import { mount } from './reference/components.tsx'
import { decorate } from './reference/public/ui.ts'
import { start } from './public/client.ts'
function App() {
  return (
    <>
      <header>
        <div className="bar">
          <strong dir="ltr" data-icon="loom">
            Loom
          </strong>
          <span className="crumb" data-i18n="Change workspace"></span>
          <span className="identity" data-i18n="Local"></span>
          <a
            id="tracker"
            href="http://127.0.0.1:14311"
            target="_blank"
            rel="noreferrer"
            data-i18n="Open tracker ↗"
          >
            پیگیری پروژه ↖
          </a>
          <UnstyledButton unstyled className="switch" type="button" lang="en">
            English
          </UnstyledButton>
        </div>
      </header>
      <Projects />
      <div className="layout">
        <aside>
          <label data-icon="repo" htmlFor="repo">
            <span data-i18n="REPOSITORY">مخزن</span>
          </label>
          <select id="repo"></select>
          <UnstyledButton
            unstyled
            id="import"
            hidden
            type="button"
            data-i18n="Import GitHub issues"
          >
            دریافت درخواست‌ها از گیت‌هاب
          </UnstyledButton>
          <hr />
          <div className="line">
            <h2 data-i18n="Issues">درخواست‌ها</h2>
            <span id="count"></span>
          </div>
          <div className="search" data-icon="search">
            <input
              type="search"
              id="search"
              data-label="Filter issues"
              aria-label="جست‌وجوی درخواست‌ها"
              data-hint="Search issues or labels"
              placeholder="جست‌وجوی درخواست یا برچسب"
            />
          </div>
          <nav
            data-label="Issue list"
            aria-label="فهرست درخواست‌ها"
            id="queue"
            className="issueQueue"
          ></nav>
        </aside>
        <main id="main">
          <UnstyledButton unstyled id="back" type="button" data-i18n="← All issues">
            همهٔ درخواست‌ها →
          </UnstyledButton>
          <div id="notice" role="status">
            در حال بارگذاری فضای کار…
          </div>
          <article id="change"></article>
        </main>
      </div>
      <dialog id="dialog">
        <UnstyledButton unstyled className="switch" type="button" lang="en">
          English
        </UnstyledButton>
        <h2 id="heading" data-i18n="Review action">
          بررسی عملیات
        </h2>
        <div id="content"></div>
        <UnstyledButton unstyled type="button" id="dismiss" data-i18n="Close">
          بستن
        </UnstyledButton>
      </dialog>
    </>
  )
}
const root = document.getElementById('root')
if (!root) throw Error('Missing root')
mount(root, <App />)
decorate()
void start()
