/**
 * Pages are prerendered in Japanese. For other readers, keep the page hidden until React has
 * switched the language, so the Japanese text never shows. Runs in <head>, before the body.
 * The timer shows the page anyway if the app fails to start.
 */
export const firstPaint = `try{var s=localStorage.getItem('riffdays.locale');if((s==='ja'||s==='en'?s:navigator.language.indexOf('ja')===0?'ja':'en')!=='ja'){var d=document.documentElement;d.setAttribute('data-pending','');setTimeout(function(){d.removeAttribute('data-pending')},3000)}}catch(e){}`
