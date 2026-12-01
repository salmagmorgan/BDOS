/* ---------- Platform adapter ---------- */
// Runs three ways: inside Claude's artifact preview (window.storage, shared), as a hosted artifact page (this browser's storage +
// the viewer's `downloads` / `sample` capabilities), or opened as a plain file (this browser's storage).
const BDOS_STORE = (function(){
  let ls = null; try{ const t='__bdos_t'; window.localStorage.setItem(t,'1'); window.localStorage.removeItem(t); ls = window.localStorage; }catch(e){ ls = null; }
  const mem = {}, P = 'bdos-art:', mode = window.storage ? 'artifact' : (ls ? 'browser' : 'memory');
  return { mode,
    async get(key){ if(mode==='artifact') return window.storage.get(key, true); const v = ls ? ls.getItem(P+key) : mem[key]; if(v==null) throw new Error('not found'); return {key, value:v}; },
    async set(key, value){ if(mode==='artifact') return window.storage.set(key, value, true); if(ls) ls.setItem(P+key, value); else mem[key] = value; return {key, value}; },
    async delete(key){ if(mode==='artifact') return window.storage.delete(key, true); if(ls) ls.removeItem(P+key); else delete mem[key]; return {key, deleted:true}; },
    async list(prefix){ if(mode==='artifact') return window.storage.list(prefix, true); const keys = []; if(ls){ for(let i=0;i<ls.length;i++){ const k = ls.key(i); if(k && k.startsWith(P+prefix)) keys.push(k.slice(P.length)); } } else Object.keys(mem).forEach(k=>{ if(k.startsWith(prefix)) keys.push(k); }); return {keys, prefix}; }
  };
})();
function bdosDataUrlToBlob(u){
  const m = /^data:([^;,]*)(;base64)?,([\s\S]*)$/.exec(u||''); if(!m) return null;
  const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); const bytes = new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], {type:m[1]||'application/octet-stream'});
}
// hand a generated file to the viewer: through the hosted page's `downloads` capability when there is one, otherwise a normal download link
async function bdosSaveFile(filename, data){
  try{
    if(window.claude && typeof window.claude.use==='function'){
      const dl = await window.claude.use('downloads');
      if(dl){
        try{ await dl.save({filename, data}); return true; }
        catch(e){ const c = e && e.code;
          if(c==='declined') return false;
          if(c==='host_unavailable'){ showToast('This device can’t save files — open the page in a browser on a computer.'); return false; }
          if(c==='rejected_extension'){ showToast('That file type can’t be saved from here.'); return false; } }
      }
    }
  }catch(e){}
  const blob = data instanceof Blob ? data : new Blob([data]);
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 4000);
  return true;
}
async function bdosWritePptx(pptx, fileName){
  const blob = await pptx.write({outputType:'blob'});
  return bdosSaveFile(/\.pptx$/i.test(fileName) ? fileName : fileName+'.pptx', blob);
}
