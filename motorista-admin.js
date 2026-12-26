(function(){
  try{if(!('bancoDados'in window))Object.defineProperty(window,'bancoDados',{configurable:true,get:function(){return bancoDados}})}catch(e){}
  window.editarMotorista=window.editarMotorista||function(id){return abrirModalEditarMotorista(id)};
  function cls(s){s=String(s||'').toLowerCase();if(/aprov|ativo/.test(s))return'aprovado';if(/neg|bloque/.test(s))return'negado';if(/análise|analise|processo/.test(s))return'analise';return'novo'}
  function escM(v){return typeof escapeHtml==='function'?escapeHtml(String(v==null?'':v)):String(v==null?'':v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function urlDocumento(v){
    var raw=String(v||'').trim();if(!raw)return'';
    if(/^https:\/\//i.test(raw)){try{var u=new URL(raw,location.origin);return u.protocol==='https:'?u.href:''}catch(e){return''}}
    if(/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(raw))return raw;
    return'';
  }
  window.fastMotRenderCadastros=function(){
    if(!document.documentElement.dataset.fastMotActionsBound){
    document.documentElement.dataset.fastMotActionsBound='1';
    document.addEventListener('click',function(event){
      var button=event.target&&event.target.closest?event.target.closest('button[data-fast-mot-action]'):null;
      if(!button||!button.closest('#fastMotCadastroLista'))return;
      var id=button.getAttribute('data-fast-mot-id');if(!id)return;
      switch(button.getAttribute('data-fast-mot-action')){
        case'analise':window.fastMotStatus(id,'Em processo de aprovação');break;
        case'aprovar':window.fastMotStatus(id,'Motorista aprovado');break;
        case'negar':window.fastMotNegar(id);break;
        case'editar':window.editarMotorista(id);break;
      }
    });
  }
  async function avisar(m){try{await fetch(SUPABASE_URL.replace('/rest/v1','')+'/functions/v1/motorista-status-email',{method:'POST',headers:supabaseHeaders(),body:JSON.stringify({email:m.email,nome:m.nome,status:m.aprovacaoStatus,motivo:m.motivoNegacao||''})})}catch(e){console.warn('Aviso por e-mail ficará pendente:',e)}}
  window.fastMotStatus=function(id,status,motivo){
    var m=(bancoDados.motoristas||[]).find(function(x){return String(x.id)===String(id)});if(!m)return;
    m.aprovacaoStatus=status;m.status=status==='Motorista aprovado'?'Ativo':status;m.motivoNegacao=motivo||'';m.updatedAt=new Date().toISOString();
    salvarStorage();if(typeof sincronizarAgora==='function')sincronizarAgora();
    fastMotRenderCadastros();renderizarMotoristas();avisar(m);
    mostrarToast(status==='Motorista aprovado'?'Motorista liberado com sucesso.':'Status do cadastro atualizado.','success');
  };
  window.fastMotNegar=function(id){var motivo=prompt('Informe o motivo da negativa. Ele será mostrado ao motorista:');if(!motivo||!motivo.trim())return;fastMotStatus(id,'Motorista negado',motivo.trim())};
  var old=window.renderizarMotoristas;window.renderizarMotoristas=function(){var out=old&&old.apply(this,arguments);setTimeout(fastMotRenderCadastros,0);return out};
  addEventListener('DOMContentLoaded',function(){setTimeout(fastMotRenderCadastros,800)});
})();