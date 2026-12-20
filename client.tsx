import { UnstyledButton } from '@mantine/core'
import { mount } from './components.tsx'
import { decorate } from './public/ui.ts'
import { start } from './public/client.ts'
function App() {
  return (
    <>
      <header>
        <div className="bar">
          <strong dir="ltr" data-icon="thread">
            Thread
          </strong>
          <span className="crumb" data-i18n="Design team"></span>
          <label className="user">
            <span className="avatar" id="avatar" aria-hidden="true">
              A
            </span>
            <select id="user" data-label="Demo identity">
              <option>Ada</option>
              <option>Sam</option>
              <option>Jo</option>
            </select>
          </label>
          <UnstyledButton unstyled className="switch" type="button" lang="en">
            English
          </UnstyledButton>
        </div>
      </header>
      <main>
        <div className="hero">
          <div className="date" data-icon="calendar">
            <span id="today"></span>
          </div>
          <h1 data-i18n="Team issues">درخواست‌های تیم</h1>
          <div id="progress"></div>
          <UnstyledButton unstyled type="button" className="primary" id="add" data-icon="plus">
            <span data-i18n="New issue"></span>
          </UnstyledButton>
        </div>
        <p role="status" id="message"></p>
        <div className="columns">
          <section data-label="Issues" className="panel">
            <div className="actions">
              <div className="modes">
                <UnstyledButton unstyled type="button" id="grid" data-icon="grid">
                  <span data-i18n="Board"></span>
                </UnstyledButton>
                <UnstyledButton unstyled type="button" id="lines" data-icon="lines">
                  <span data-i18n="List"></span>
                </UnstyledButton>
              </div>
              <div className="search" data-icon="search">
                <input
                  type="search"
                  data-label="Search issues"
                  id="q"
                  data-hint="Search title, status, label or person"
                />
              </div>
              <UnstyledButton unstyled type="button" hidden id="save" data-icon="save">
                <span data-i18n="Save view"></span>
              </UnstyledButton>
            </div>
            <div id="views"></div>
            <div id="filters"></div>
            <div id="list"></div>
            <UnstyledButton
              unstyled
              type="button"
              hidden
              id="more"
              data-i18n="Load more"
            ></UnstyledButton>
          </section>
          <section className="panel" data-label="Issue details" id="detail"></section>
        </div>
        <details id="members">
          <summary data-i18n="Manage team"></summary>
          <div id="team"></div>
        </details>
      </main>
      <dialog id="drawer" data-label="Issue details">
        <div className="drawerHead">
          <UnstyledButton
            unstyled
            type="button"
            id="return"
            data-i18n="Back to board"
          ></UnstyledButton>
          <UnstyledButton unstyled type="button" id="locale"></UnstyledButton>
        </div>
      </dialog>
      <dialog id="dialog">
        <UnstyledButton unstyled className="switch" type="button" lang="en">
          English
        </UnstyledButton>
        <h2 id="heading">ویرایش</h2>
        <div id="fields"></div>
      </dialog>
    </>
  )
}
const root = document.getElementById('root')
if (!root) throw Error('Missing root')
mount(root, <App />)
decorate()
void start()
