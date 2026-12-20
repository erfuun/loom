import { DirectionProvider, MantineProvider, UnstyledButton, Input } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useDisclosure } from '@mantine/hooks'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { useSyncExternalStore, useState, type ReactNode } from 'react'
import { language, t, problem } from './public/locale.ts'
import { paths } from './public/ui.ts'
const subscribe = (update: () => void) => {
  document.addEventListener('localechange', update)
  return () => document.removeEventListener('localechange', update)
}
export function mount(node: Element, content: ReactNode) {
  const root = createRoot(node)
  flushSync(() =>
    root.render(
      <DirectionProvider>
        <MantineProvider withGlobalClasses={false} withCssVariables={false}>
          {content}
        </MantineProvider>
      </DirectionProvider>,
    ),
  )
  return () => root.unmount()
}
type Values = Record<string, string>
interface Field {
  name: string
  label: string
  value: string
  options?: string[]
  example?: string
  icon?: keyof typeof paths
}
type Props = {
  fields: Field[]
  save: (values: Values) => Promise<void>
  draft?: string
  cancel?: () => void
}
export function Editor({ fields, save, draft, cancel }: Props) {
  const lang = useSyncExternalStore(subscribe, () => language)
  const [busy, actions] = useDisclosure(false)
  const [error, report] = useState('')
  const form = useForm<Values>({
    initialValues: draft ? (JSON.parse(sessionStorage.getItem(draft) ?? '{}') ?? {}) : {},
    onValuesChange(values) {
      if (draft) sessionStorage.setItem(draft, JSON.stringify(values))
    },
  })
  const value = (f: Field) => form.values[f.name] ?? (f.example ? t(f.example, lang) : f.value)
  async function submit() {
    if (busy) return
    const data = Object.fromEntries(fields.map((f) => [f.name, value(f)]))
    if (Object.values(data).some((v) => !v.trim())) {
      report('INVALID_TEXT')
      return
    }
    actions.open()
    try {
      await save(data)
    } catch (e) {
      report(e instanceof Error ? e.message : 'INTERNAL_ERROR')
    } finally {
      actions.close()
    }
  }
  return (
    <form aria-busy={busy} onSubmit={form.onSubmit(submit)}>
      {fields.map((f) => {
        const props = {
          id: 'field-' + f.name,
          name: f.name,
          required: true,
          value: value(f),
          onChange: (
            e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
          ) => {
            form.setFieldValue(f.name, e.target.value)
            report('')
          },
        }
        return (
          <label key={f.name} htmlFor={'field-' + f.name}>
            {f.icon && (
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d={paths[f.icon]} />
              </svg>
            )}
            <span>{t(f.label, lang)}</span>
            {f.options ? (
              <select {...props}>
                {f.options.map((v) => (
                  <option key={v} value={v}>
                    {t(v, lang)}
                  </option>
                ))}
              </select>
            ) : draft ? (
              <textarea {...props} rows={2} dir="auto" maxLength={4000} />
            ) : (
              <Input unstyled {...props} dir="auto" />
            )}
          </label>
        )
      })}
      <div role="alert">{error && problem(error, lang)}</div>
      <div className="line">
        {draft ? (
          <small role="status">
            {Object.keys(form.values).length > 0 && t('Draft saved in this tab', lang)}
          </small>
        ) : (
          <UnstyledButton unstyled id="close" type="button" onClick={cancel}>
            {t('Cancel', lang)}
          </UnstyledButton>
        )}
        <UnstyledButton unstyled type="submit" className="primary" disabled={busy}>
          {busy ? t('Saving…', lang) : t(draft ? 'Submit scope' : 'Save', lang)}
        </UnstyledButton>
      </div>
    </form>
  )
}

type Controls = {
  q: HTMLInputElement
  search: HTMLInputElement
  user: HTMLSelectElement
  repo: HTMLSelectElement
  tracker: HTMLAnchorElement
  save: HTMLButtonElement
  add: HTMLButtonElement
  drawer: HTMLDialogElement
  dialog: HTMLDialogElement
}
export function control<K extends string>(id: K) {
  const node = document.getElementById(id)
  if (!node) throw Error('Missing element ' + id)
  return node as K extends keyof Controls ? Controls[K] : HTMLElement
}
export type Copy = string | (() => string)
