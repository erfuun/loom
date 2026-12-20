import {
  Button,
  MantineProvider,
  DirectionProvider,
  Paper,
  Title,
  Text,
  Stack,
  Group,
  SimpleGrid,
} from '@mantine/core'
import { createRoot } from 'react-dom/client'
import { useState, useEffect } from 'react'
import '@mantine/core/styles.css'
import { orders, input, type Order } from '../contracts/orders.ts'
import messages from './messages.json' with { type: 'json' }
const actions = {
  allocate: 'allocated',
  reserve: 'reserved',
  station: 'assigned',
  release: 'released',
  backorder: 'queued',
} as const
type Action = keyof typeof actions
function Warehouse() {
  const [lang, setLang] = useState<'fa' | 'en'>(
    localStorage.getItem('language') === 'en' ? 'en' : 'fa',
  )
  const [data, setData] = useState<Order[]>([])
  const [selected, select] = useState('')
  const [states, set] = useState<Record<string, string>>({})
  const t = messages[lang],
    dir = lang === 'fa' ? 'rtl' : 'ltr'
  const row = data.find((o) => o.id === selected)
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    document.title = t.title
    localStorage.setItem('language', lang)
  }, [lang, dir, t])
  useEffect(() => {
    fetch('/api/orders')
      .then((r) => r.json())
      .then((raw) => setData(orders.parse(raw)))
      .catch(() => set({ load: 'error' }))
  }, [])
  function control(action: Action, disabled = false) {
    if (!row) return null
    const { id } = row
    const status = states[id + action]
    const update = (value: string) => set((old) => ({ ...old, [id + action]: value }))
    const done = actions[action]
    async function submit() {
      update('busy')
      try {
        const result = await fetch('/api/' + action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
        })
        if (!result.ok || input.parse(await result.json()).id !== id) throw Error()
        const field =
          action === 'reserve' ? 'inventory' : action === 'station' ? 'station' : 'state'
        setData((old) =>
          old.map((o) => (o.id !== id ? o : orders.element.parse({ ...o, [field]: done }))),
        )
        update('done')
      } catch {
        update('error')
      }
    }
    const success =
      status === 'done' || row.state === done || row.inventory === done || row.station === done
    return (
      <div>
        {success ? (
          <Text fw={700} c="#07554d" id={action + '-result'} role="status">
            {t[done]} <bdi>{id}</bdi>
          </Text>
        ) : (
          <Button
            fullWidth
            color="#07554d"
            style={
              disabled || status === 'busy'
                ? { color: '#475569', background: '#e2e8f0' }
                : { color: 'white', background: '#07554d' }
            }
            id={action}
            data-loom-key={id}
            disabled={disabled || status === 'busy'}
            onClick={submit}
          >
            {status === 'busy' ? t.busy : t[action]}
          </Button>
        )}
        {status === 'error' && (
          <Text c="#991b1b" role="alert" id={action + '-error'}>
            {t.retry}
          </Text>
        )}
      </div>
    )
  }
  return (
    <DirectionProvider initialDirection={dir} detectDirection={false}>
      <MantineProvider
        theme={{ fontFamily: 'Vazirmatn, sans-serif', defaultRadius: 'md', focusRing: 'always' }}
      >
        <main dir={dir}>
          <Stack gap="lg">
            <Group justify="space-between">
              <Title order={1} size="h2">
                {t.title}
              </Title>
              <Button
                color="dark"
                variant="outline"
                data-loom-language
                onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}
              >
                {lang === 'fa' ? 'English' : 'فارسی'}
              </Button>
            </Group>
            <Text>{t.hint}</Text>
            {states.load && (
              <button type="button" onClick={() => location.reload()}>
                {t.retry}
              </button>
            )}
            <SimpleGrid cols={3}>
              {data.map((o) => (
                <Button
                  key={o.id}
                  id={'order-' + o.id}
                  data-loom-key={o.id}
                  aria-pressed={selected === o.id}
                  color="dark"
                  variant={selected === o.id ? 'filled' : 'outline'}
                  onClick={() => select(o.id)}
                  aria-label={t.choose + ' ' + o.id}
                >
                  {o.id}
                </Button>
              ))}
            </SimpleGrid>
            {row && (
              <Paper withBorder p="lg" shadow="xs">
                <Stack>
                  <Group justify="space-between">
                    <Title order={2} size="h3">
                      <bdi>{row.id}</bdi>
                    </Title>
                    <Text fw={700}>{t[row.state]}</Text>
                  </Group>
                  {control('allocate')}
                  {row.state === 'allocated' && (
                    <>
                      <Text>{row.available ? t.ready : t.empty}</Text>
                      {row.available ? (
                        <>
                          <Text size="sm">{t.wait}</Text>
                          <SimpleGrid cols={{ base: 1, sm: 2 }}>
                            <Stack gap="xs">
                              <Text fw={600}>{t.stock}</Text>
                              {control('reserve')}
                            </Stack>
                            <Stack gap="xs">
                              <Text fw={600}>{t.desk}</Text>
                              {control('station')}
                            </Stack>
                          </SimpleGrid>
                          {control(
                            'release',
                            row.inventory !== 'reserved' || row.station !== 'assigned',
                          )}
                        </>
                      ) : (
                        control('backorder')
                      )}
                    </>
                  )}
                  {row.state === 'released' && control('release')}
                  {row.state === 'queued' && control('backorder')}
                </Stack>
              </Paper>
            )}
          </Stack>
        </main>
      </MantineProvider>
    </DirectionProvider>
  )
}
createRoot(document.getElementById('root') as HTMLElement).render(<Warehouse />)
