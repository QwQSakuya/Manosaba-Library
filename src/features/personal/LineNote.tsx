import { useRef, useState } from 'react';
import { Cross } from '../../components/Chooser';
import { dismiss } from '../../components/dismiss';
import type { Translate } from '../../i18n/interface';
import { changeNote, createNote } from './personal-store';

export function LineNote({t,target,title,quote}:{t:Translate;target:string;title:string;quote:string}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [body,write]=useState('');
  const [busy,wait]=useState(false);
  const [failed,fail]=useState(false);
  const [saved,mark]=useState(false);
  function close(){
    if(!busy)dismiss(ref.current,()=>ref.current?.close());
  }
  async function save(){
    if(busy || !body.trim())return;
    wait(true);
    try {
      await changeNote(null,createNote(title,body,target));
      write('');mark(true);
      dismiss(ref.current,()=>ref.current?.close());
    } catch { fail(true); }
    finally { wait(false); }
  }
  return <>
    <button className="source-toggle" onClick={()=>{fail(false);ref.current?.showModal();}}>{t('myLibNewNote')}</button>
    {saved&&<a className="note-saved" href="#library/notes">✓ {t('myLibNotes')}</a>}
    <dialog ref={ref} className="margin-note" aria-label={t('myLibNewNote')}
      onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();close();}}>
      <form onSubmit={e=>{e.preventDefault();void save();}}>
        <div><span>{title}</span><button type="button" aria-label={t('close')} disabled={busy} onClick={close}><Cross/></button></div>
        <blockquote>{quote}</blockquote>
        <textarea autoFocus aria-label={t('myLibNoteBody')} placeholder={t('myLibNoteBody')} value={body}
          maxLength={20000} rows={5} onChange={e=>write(e.target.value)}/>
        {failed&&<p role="alert">{t('myLibStoreFailed')}</p>}
        <button type="submit" disabled={busy||!body.trim()}>{t('myLibSaveNote')}　⟶</button>
      </form>
    </dialog>
  </>;
}
