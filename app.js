(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const C = window.AliceCrypto;
  const store = window.ALICE_INVITATIONS;
  const records = Array.isArray(store?.records) ? store.records : [];
  let inviteCode = '', formHref = '', portraitUrl = null, portraitGeneration = 0;
  const preview = Boolean(window.ALICE_PREVIEW_CODE);
  function message(el, text, ok=false) {
    el.hidden = !text; el.textContent = text || ''; el.classList.toggle('ok',ok);
  }
  function showText(id,text){$(id).textContent=text||''}
  function humanDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return value || 'A definir';
    const [y,m,d]=value.split('-').map(Number);
    const date=new Date(y,m-1,d);
    const formatted=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(date);
    return formatted.charAt(0).toLocaleUpperCase('pt-BR')+formatted.slice(1);
  }
  function validForm(value) {
    try{
      const url=new URL(value);
      if(url.protocol!=='https:' || url.hostname!=='docs.google.com' || !/^\/forms\/d\/(e\/)?[A-Za-z0-9_-]+\/viewform\/?$/.test(url.pathname))return '';
      url.hash='';url.searchParams.set('embedded','true');
      return url.href;
    }catch{return ''}
  }
  function configureForm(data) {
    formHref=validForm(data.formUrl);
    $('online-rsvp').hidden=!formHref&&!preview;
    $('form-wrap').hidden=true;$('rsvp-frame').removeAttribute('src');
    $('show-form').firstElementChild.textContent='Confirmar presença';
    $('mock-form-region').hidden=Boolean(formHref)||!preview;
    $('rsvp-frame').hidden=!formHref;
    $('form-open-tab').hidden=!formHref;
    $('mock-rsvp').reset();message($('mock-status'),'');
    if(formHref){const url=new URL(formHref);url.searchParams.delete('embedded');$('form-open-tab').href=url.href;}
  }
  function clearPortrait(){
    portraitGeneration++;
    const image=$('alice-cutout');
    image.hidden=true;
    $('alice-medallion').hidden=true;
    image.removeAttribute('src');
    $('photo-stage').classList.remove('has-alice');
    if(portraitUrl){URL.revokeObjectURL(portraitUrl);portraitUrl=null;}
  }
  async function loadPortrait(code){
    clearPortrait();
    const generation=portraitGeneration;
    if(!window.ALICE_PHOTO)return;
    try{
      const bytes=await C.decryptPortrait(code,window.ALICE_PHOTO);
      if(generation!==portraitGeneration)return;
      portraitUrl=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
      const image=$('alice-cutout');
      image.src=portraitUrl;
      await image.decode();
      if(generation!==portraitGeneration)return;
      $('photo-stage').classList.add('has-alice');
      $('alice-medallion').hidden=false;
      image.hidden=false;
    }catch(error){if(generation===portraitGeneration){clearPortrait();console.warn('Foto do convite indisponível.');}}
  }
  function openInvite(data,code){
    inviteCode=C.format(code);
    loadPortrait(code);
    $('locked').hidden=true; $('opened').hidden=false;
    showText('welcome-title', 'Você é nosso convidado!');
    $('demo-note').hidden=!data.demo;
    showText('event-date',humanDate(data.date));
    const [h,m]=String(data.time||'').split(':');
    showText('event-time',data.time ? 'Às '+h+'h'+(m==='00'?'':m) : 'Horário a definir');
    showText('event-place',data.place || 'Local a definir');
    showText('event-address',data.address || '');
    $('event-address').hidden=!data.address;
    $('event-note-row').hidden=!data.note; showText('event-note',data.note);
    $('deadline').hidden=!data.deadline; showText('deadline',data.deadline?'Responda até '+humanDate(data.deadline)+'.':'');
    configureForm(data);
    $('rsvp-unavailable').hidden=Boolean(formHref)||preview;
    if(location.hash!=='#convite='+encodeURIComponent(inviteCode)){
      try{history.replaceState(null,'','#convite='+encodeURIComponent(inviteCode));}catch{}
    }
    // On automatic opening, avoid stealing focus from the visitor.
    if(!location.hash){$('welcome-title').setAttribute('tabindex','-1'); $('welcome-title').focus({preventScroll:true});}
  }
  async function verify(code){
    message($('unlock-status'),'');
    if(!C?.isValidCode(code)){message($('unlock-status'),'Digite um código completo de 16 caracteres.');return;}
    if(!window.crypto?.subtle){message($('unlock-status'),'Abra o convite em um navegador atualizado por HTTPS.');return;}
    if(!store || store.version!==1){message($('unlock-status'),'Não foi possível carregar o convite. Tente novamente mais tarde.');return;}
    $('unlock-btn').disabled=true;$('unlock-btn').firstElementChild.textContent='Abrindo…';
    try{
      const id=await C.hash(code);
      const record=records.find(x=>x.id===id);
      if(!record){message($('unlock-status'),'Convite não encontrado. Confira o link ou solicite-o ao responsável.');return;}
      const data=await C.decrypt(code,record);
      if(!data || typeof data!=='object')throw new Error('Dados inválidos');
      openInvite(data,code);
    }catch(e){console.error(e);message($('unlock-status'),'Não foi possível abrir este convite. Confira o link ou fale com o responsável.');}
    finally{$('unlock-btn').disabled=false;$('unlock-btn').firstElementChild.textContent='Revelar convite';}
  }
  $('unlock-form').addEventListener('submit',e=>{e.preventDefault();verify($('invite-code').value);});
  $('invite-code').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase();});
  $('close-invite').addEventListener('click',()=>{
    clearPortrait();inviteCode='';formHref='';$('rsvp-frame').removeAttribute('src');$('opened').hidden=true;$('locked').hidden=false;$('invite-code').value='';
    try{history.replaceState(null,'',location.pathname+location.search);}catch{}
    $('invite-code').focus();
  });
  $('show-form').addEventListener('click',()=>{
    if(!formHref&&!preview)return;
    const wrap=$('form-wrap');
    if(wrap.hidden){if(formHref)$('rsvp-frame').src=formHref;wrap.hidden=false;$('show-form').firstElementChild.textContent='Recolher formulário';}
    else{wrap.hidden=true;$('show-form').firstElementChild.textContent='Confirmar presença';}
  });
  $('mock-rsvp').addEventListener('change',()=>{
    const yes=$('mock-rsvp').elements['mock-attendance'].value==='yes';
    $('mock-count').hidden=!yes;$('mock-count-label').hidden=!yes;$('mock-count').required=yes;
  });
  $('mock-rsvp').addEventListener('submit',e=>{
    e.preventDefault();if(!preview)return;
    message($('mock-status'),'Resposta de teste concluída! Na versão final, ela será registrada e o responsável receberá os avisos configurados. Nenhum aviso foi enviado neste teste.',true);
  });
  const automatic=new URLSearchParams(location.hash.slice(1)).get('convite') || window.ALICE_PREVIEW_CODE;
  if(automatic){$('invite-code').value=automatic;verify(automatic);}
})();
