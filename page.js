const one=s=>document.querySelector(s)
const copy=one('#copy'),label=copy.querySelector('span'),original=label.textContent
let timer
function switcher(group,items){
 const buttons=document.querySelectorAll(group+' button')
 buttons.forEach((button,index)=>button.onclick=()=>{
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
 items.forEach(s=>document.querySelectorAll(s).forEach((el,i)=>el.hidden=i!==index))
 label.textContent=original
 })
}
switcher('#mode',['pre','.next div'])
switcher('#tour',['.frame img','.notes p'])
copy.onclick=async()=>{
 const cmd=one('pre:not([hidden]) code')
 try{
 await navigator.clipboard.writeText(cmd.textContent)
 label.textContent=copy.dataset.ok
 }catch{
 getSelection().selectAllChildren(cmd)
 label.textContent=copy.dataset.error
 }
 clearTimeout(timer)
 timer=setTimeout(()=>label.textContent=original,2200)
}
const viewer=one('dialog')
one('#zoom').onclick=one('.frame').onclick=()=>{
 viewer.querySelector('div').replaceChildren(one('.frame img:not([hidden])').cloneNode())
 viewer.showModal()
 viewer.querySelector('div').scrollLeft=0
}
viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
