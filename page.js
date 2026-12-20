const buttons=document.querySelectorAll('.steps button')
buttons.forEach((button,index)=>button.onclick=()=>{
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
 document.querySelectorAll('article').forEach((item,i)=>item.hidden=i!==index)
})
const copy=document.querySelector('#copy')
const label=copy.textContent
let timer
copy.onclick=async()=>{
 try{
 await navigator.clipboard.writeText(document.querySelector('pre code').textContent)
 copy.textContent=copy.dataset.ok
 }catch{
 copy.textContent=copy.dataset.error
 }
 clearTimeout(timer)
 timer=setTimeout(()=>copy.textContent=label,2500)
}
