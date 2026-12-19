// The showcase has its own bilingual UI. Studio stays a standalone classroom example.
export const messages = {
  fa: {
    title: 'رزرو استودیوی رادیو',
    hint: 'یک ساعت برای فردا انتخاب کنید. زمان‌ها به وقت جهانی هستند.',
    submit: 'رزرو استودیو',
    saved: 'رزرو شد',
    selected: 'انتخاب شد',
    busy: 'در حال رزرو…',
    taken: 'رزرو شده',
    error: 'وضعیت رزرو را دوباره بررسی کنید.',
  },
  en: {
    title: 'Radio studio booking',
    hint: 'Choose one hour tomorrow. All times are UTC.',
    submit: 'Reserve studio',
    saved: 'Reserved for',
    selected: 'Selected',
    busy: 'Reserving…',
    taken: 'Taken',
    error: 'Check availability before trying again.',
  },
}
export const booking = `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>رزرو استودیوی رادیو</title>
<style>
@font-face{font-family:Vazirmatn;src:url('/vazirmatn.woff2') format('woff2')}
body{font:18px/1.7 Vazirmatn,system-ui,sans-serif;color:#16273a;background:#f7f6ef;max-width:680px;padding:24px;margin:auto}
button{font:inherit;padding:10px 16px;border:1px solid #637187;color:inherit;background:white;border-radius:8px;cursor:pointer}
button[aria-pressed=true],#confirm{background:#193558;color:white}
button:disabled{opacity:.6}
#slots{display:flex;flex-wrap:wrap;gap:10px}
</style></head><body><main>
<button type="button" data-loom-language>English</button>
<h1>رزرو استودیوی رادیو</h1><p id="hint"></p><div id="slots"></div><p id="status" role="status"></p><button type="button" disabled id="confirm">رزرو استودیو</button>
</main>
<script type="module">
const catalog=${JSON.stringify(messages)}
const el=id=>document.getElementById(id)
const toggle=document.querySelector('[data-loom-language]')
let lang=localStorage.getItem('language')==='en'?'en':'fa'
let selected='',status='',loading=false,rows=[]
function render(){
 const fa=lang==='fa',m=catalog[lang]
 document.documentElement.lang=lang
 document.documentElement.dir=fa?'rtl':'ltr'
 document.title=m.title
 document.querySelector('h1').textContent=m.title
 el('hint').textContent=m.hint
 toggle.textContent=fa?'English':'فارسی'
 toggle.lang=fa?'en':'fa'
 const time=value=>new Intl.DateTimeFormat(fa?'fa-IR':'en-GB',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value))
 el('confirm').disabled=loading||status!=='selected'
 el('confirm').textContent=m.submit
 el('status').textContent=(m[status]||'')+(['saved','selected'].includes(status)?' '+time(selected):'')
 el('slots').replaceChildren()
 for(const row of rows){
 const b=document.createElement('button')
 b.type='button'
 b.textContent=time(row.slot)+(row.available?'':' · '+m.taken)
 b.disabled=loading||!row.available
 b.setAttribute('aria-pressed',String(row.slot===selected))
 b.onclick=()=>{selected=row.slot;status='selected';render();document.querySelector('[aria-pressed=true]').focus()}
 el('slots').append(b)
 }
}
toggle.onclick=()=>{lang=lang==='fa'?'en':'fa';localStorage.setItem('language',lang);render()}
async function load(){
 try{rows=await (await fetch('/api/slots')).json()}catch{status='error'}
 loading=false;render()
}
el('confirm').onclick=async()=>{
 loading=true;status='busy';render()
 try{
 const result=await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slot:selected})})
 status=result.ok?'saved':'error'
 }catch{status='error'}
 await load()
}
render()
load()
</script></body></html>`
