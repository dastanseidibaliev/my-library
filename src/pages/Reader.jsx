import { isPages, assetUrl } from '../utils/assetUrl';
import { useState,useEffect,useRef } from 'react';
import { Link,useParams } from 'react-router-dom';
import { Cover } from '../components/BookCard';
import Comments from '../components/Comments';
import { paginate,wikiText } from '../utils/readerPages';
import { editKey,localEdits,saveEdit,removeEdit,exportEdits } from '../utils/readingEdits';
const volumes=['Том 1','Том 2','Том 3','Том 4','Эпилог'];
function savedNumber(key){try{return Math.max(0,parseInt(localStorage.getItem(key),10)||0);}catch{return 0;}}
function saveNumber(key,value){try{localStorage.setItem(key,String(value));}catch{}}
function ReadingView({book,user}) {
  const id=String(book.id), isWar=id==='201', hasFull=!isPages&&Boolean(book.fullText);
  const [mode,setMode]=useState('short'),[part,setPart]=useState(0),[result,setResult]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[font,setFont]=useState(19);
  const [position,setPosition]=useState(()=>savedNumber(`lh7-${id}-short-0`)),paper=useRef(null);
  const [edits,setEdits]=useState(localEdits),[published,setPublished]=useState({}),[draft,setDraft]=useState(null),[notice,setNotice]=useState('');
  const admin=user?.role==='ADMIN';
  useEffect(()=>{fetch(assetUrl('/reading-edits.json')).then(r=>r.ok?r.json():{}).then(d=>{if(d&&typeof d==='object'&&!Array.isArray(d))setPublished(d);}).catch(()=>{});},[]);
  useEffect(()=>{if(mode!=='full'||!hasFull)return;const controller=new AbortController();fetch(`/api/text/${id}?part=${part}`,{signal:controller.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);return d;}).then(d=>{const text=d.type==='wiki'?wikiText(d.text):d.text;const pages=paginate(text,3500);if(!pages.length)throw Error('Текст пуст');setResult({part,pages});setError('');}).catch(e=>{if(e.name!=='AbortError')setError('Полный текст не загрузился. Повторите попытку или выберите краткую версию.');});return()=>controller.abort();},[id,part,mode,hasFull,retry]);
  const full=mode==='full'&&hasFull&&result?.part===part;
  const pages=mode==='full'?(full?result.pages:[]):paginate((book.readerContent?.length?book.readerContent:[book.description||'Описание пока не добавлено.']).join('\n\n'),550);
  const page=Math.min(Math.max(position,0),Math.max(pages.length-1,0));
  const key=editKey(id,mode,part,page), original=pages[page]||'', text=edits[key]??(typeof published[key]==='string'?published[key]:original);
  function turn(n){setDraft(null);setNotice('');setPosition(n);saveNumber(`lh7-${id}-${mode}-${part}`,n);paper.current?.scrollIntoView({block:'start',behavior:'smooth'});}
  function changeMode(m,p=0){if(m===mode&&p===part)return;setDraft(null);setNotice('');setError('');setResult(null);setMode(m);setPart(p);setPosition(savedNumber(`lh7-${id}-${m}-${p}`));}
  function save(){if(!draft?.trim())return setNotice('Текст не может быть пустым.');try{setEdits(saveEdit(key,draft.trim()));setDraft(null);setNotice('Изменение сохранено в этом браузере.');}catch{setNotice('Не удалось сохранить. Проверьте свободное место.');}}
  return <main className="container section reader-layout"><Link to="/books" className="text-link">← В каталог</Link><div className="reader-heading"><div className="reader-thumb"><Cover book={book}/></div><div><span className="eyebrow">{book.category}</span><h1>{book.title}</h1><p className="muted">{book.author}</p><p>{book.description}</p><button type="button" className="text-link" onClick={()=>document.getElementById('comments')?.scrollIntoView({behavior:'smooth'})}>Отзывы читателей ↓</button></div></div>
    <div className="reader-tools mode-tools"><button className={mode==='short'?'primary-btn':'outline-btn'} onClick={()=>changeMode('short')}>Краткая версия</button>{hasFull&&<button className={mode==='full'?'primary-btn':'outline-btn'} onClick={()=>changeMode('full')}>Полный текст</button>}{book.pdf&&<a href={assetUrl(book.pdf)} className="outline-btn" target="_blank" rel="noreferrer">PDF ↗</a>}{isWar&&mode==='full'&&<label>Том <select value={part} onChange={e=>changeMode('full',Number(e.target.value))}>{volumes.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>}</div>
    {mode==='full'&&!full&&<p className="notice" role="status">{error||'Загружаем открытый текст…'} {error&&<button className="outline-btn" onClick={()=>{setError('');setRetry(r=>r+1);}}>Повторить</button>}</p>}
    {pages.length>0&&<section ref={paper} className="reader-paper paged-reader"><div className="reader-top"><strong>{mode==='full'?`Полный текст · ${isWar?'русский':'английский'}`:'Краткое содержание · не оригинал'}</strong><div className="font-buttons"><button className="outline-btn" aria-label="Уменьшить шрифт" disabled={font<=15} onClick={()=>setFont(n=>n-2)}>А−</button><button className="outline-btn" aria-label="Увеличить шрифт" disabled={font>=27} onClick={()=>setFont(n=>n+2)}>А+</button></div></div>
    {(edits[key]!==undefined||published[key]!==undefined)&&<small className="muted">Отредактированная версия страницы</small>}
    {draft!==null?<textarea className="page-editor" aria-label="Текст страницы" rows={14} value={draft} onChange={e=>setDraft(e.target.value)}/>:<div className="reading-text" style={{fontSize:font}}>{text.split('\n\n').map((p,i)=><p key={i}>{p}</p>)}</div>}
    {admin&&<div className="reader-tools edit-tools">{draft===null?<><button className="outline-btn" onClick={()=>setDraft(text)}>✎ Изменить страницу</button>{edits[key]!==undefined&&<button className="outline-btn" onClick={()=>{setEdits(removeEdit(key));setNotice('Локальное изменение удалено.');}}>Отменить правку</button>}<button className="outline-btn" onClick={()=>exportEdits({...published,...edits})}>Экспорт правок</button></>:<><button className="primary-btn" onClick={save}>Сохранить</button><button className="outline-btn" onClick={()=>setDraft(null)}>Отмена</button></>}</div>}{notice&&<p role="status" className="muted">{notice}</p>}
    <div className="reading-nav"><button className="outline-btn" disabled={page===0||draft!==null} onClick={()=>turn(page-1)}>← Назад</button><span>Страница {page+1} из {pages.length}</span><button className="primary-btn" disabled={page>=pages.length-1||draft!==null} onClick={()=>turn(page+1)}>Далее →</button></div>{full&&isWar&&page===pages.length-1&&part<4&&<button className="outline-btn" onClick={()=>changeMode('full',part+1)}>Следующий том →</button>}</section>}
    {(isPages||mode==='full')&&book.readSources?.length>0&&<div className="reader-tools source-links"><span className="muted">Источники текста:</span>{book.readSources.map(s=><a key={s.url} className="text-link" href={s.url} target="_blank" rel="noreferrer">{s.label} ↗</a>)}</div>}
    <>{isPages?<section id="comments" className="comments-panel"><h2>Отзывы читателей</h2><p className="muted">Общие отзывы требуют отдельного сервера. В версии GitHub Pages отправка отключена.</p></section>:<Comments bookId={id} admin={admin}/>}</></main>;
}
export default function Reader({books,user}){const {id}=useParams();const book=books.find(b=>String(b.id)===id);return book?<ReadingView key={id} book={book} user={user}/>:<main className="container section"><h1>Книга не найдена</h1><Link to="/books">В каталог</Link></main>;}
