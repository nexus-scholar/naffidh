import type {Locale} from './compiler.ts';
import {ui as messages} from './ui.ts';

// Preserve the language choice from builds predating the Naffidh name.
const key='flow-algo-studio.language';
export let locale:Locale='ar';
export let ui=messages.ar;

function apply(next:Locale){
  locale=next;
  ui=messages[next];
  document.documentElement.lang=next;
  document.documentElement.dir=next==='ar'?'rtl':'ltr';
  document.title=next==='ar'?'نَفِّذْ — Naffidh':'Naffidh — Algorithm Studio';
}

export function initLocale(){
  let saved:string|null=null;
  try{saved=localStorage.getItem(key);}catch{/* Storage can be disabled on file URLs. */}
  apply(saved==='en'?'en':'ar');
}

export function switchLanguage(){
  apply(locale==='ar'?'en':'ar');
  try{localStorage.setItem(key,locale);}catch{/* Use the selection for this session. */}
}

const titles:Record<string,string>={
  'rectangle-perimeter':'Perimeter of a rectangle',
  'triangle-perimeter':'Perimeter of an equilateral triangle',
  'square-area':'Area of a square',
  'rectangle-area':'Area of a rectangle',
  'square-perimeter':'Perimeter of a square',
  'remaining-length':'Remaining length of rope',
  'shopping-cost':'Total shopping cost',
  'book-pages-left':'Pages left to read',
  'combined-time':'Total time for two activities',
  'daily-steps':'Daily step count',
  'boxes-items':'Books in boxes',
  'saving-target-left':'Amount left to save',
};
export function exampleTitle(example:{id:string;title:string}){
  return locale==='ar'?example.title:titles[example.id]??example.id;
}
