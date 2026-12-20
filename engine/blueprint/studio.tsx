import {
  Button,
  MantineProvider,
  DirectionProvider,
  Paper,
  Title,
  Text,
  SimpleGrid,
} from '@mantine/core'
import { createRoot } from 'react-dom/client'
import { useState, useEffect } from 'react'
import '@mantine/core/styles.css'
import { slots, booking } from '../contracts/booking.ts'
import messages from './messages.json' with { type: 'json' }
type Slot = { slot: string; available: boolean }
function Studio() {
  const [lang, setLang] = useState<'fa' | 'en'>(
    localStorage.getItem('language') === 'en' ? 'en' : 'fa',
  )
  const [data, setData] = useState<Slot[]>([])
  const [choice, select] = useState('')
  const [pending, hold] = useState(false)
  const [state, set] = useState<'selected' | 'busy' | 'saved' | 'confirmed' | 'error' | ''>('')
  const fa = lang === 'fa',
    m = messages[lang],
    dir = fa ? 'rtl' : 'ltr'
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    document.title = m.title
    localStorage.setItem('language', lang)
  }, [lang, dir, m.title])
  useEffect(() => {
    fetch('/api/slots')
      .then((r) => r.json())
      .then((x) => setData(slots.parse(x)))
      .catch(() => set('error'))
  }, [])
  async function submit() {
    if (!choice || state === 'busy') return
    set('busy')
    try {
      const response = await fetch(pending ? '/api/confirmations' : '/api/bookings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slot: choice }),
      })
      if (!response.ok || booking.parse(await response.json()).slot !== choice) throw Error()
      setData(data.map((s) => (s.slot === choice ? { ...s, available: false } : s)))
      hold(!pending)
      set(pending ? 'confirmed' : 'saved')
    } catch {
      set('error')
    }
  }
  return (
    <DirectionProvider key={dir} initialDirection={dir}>
      <MantineProvider
        theme={{ fontFamily: 'Vazirmatn,system-ui', primaryColor: 'indigo', primaryShade: 9 }}
      >
        <main dir={dir}>
          <Paper p="xl" radius="lg" shadow="md">
            <Button
              data-loom-language=""
              variant="outline"
              onClick={() => setLang(fa ? 'en' : 'fa')}
            >
              {fa ? 'English' : 'فارسی'}
            </Button>
            <Title my="lg">{m.title}</Title>
            <Text>{m.hint}</Text>
            <SimpleGrid id="slots" cols={2} my="lg">
              {data.map(({ slot, available }) => (
                <Button
                  size="md"
                  variant={choice === slot ? 'filled' : 'outline'}
                  key={slot}
                  data-loom-key={slot}
                  aria-pressed={choice === slot}
                  disabled={pending || !available || state === 'busy'}
                  onClick={() => {
                    select(slot)
                    set('selected')
                  }}
                >
                  {fa
                    ? slot.slice(11, 16).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
                    : slot.slice(11, 16)}{' '}
                  {!available && m.taken}
                </Button>
              ))}
            </SimpleGrid>
            <Button
              fullWidth
              size="lg"
              id={pending ? 'finalize' : 'confirm'}
              data-loom-key={choice}
              disabled={!choice || state === 'busy' || state === 'confirmed'}
              onClick={submit}
            >
              {pending ? m.finalize : m.submit}
            </Button>
            <p role="status" id="status">
              {state && m[state]}{' '}
              {(state === 'saved' || state === 'confirmed') && <bdi>{choice}</bdi>}
            </p>
            {state === 'error' && <span role="alert">{m.error}</span>}
          </Paper>
        </main>
      </MantineProvider>
    </DirectionProvider>
  )
}
const root = document.getElementById('root')
if (root) createRoot(root).render(<Studio />)
