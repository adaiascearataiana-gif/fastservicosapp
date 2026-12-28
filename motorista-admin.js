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
    var host=document.getElementById('fastMotCadastroLista');if(!host||!window.bancoDados)return;
    var list=(bancoDados.motoristas||[]).filter(function(m){return m.origem==='FAST Motorista'||m.aprovacaoStatus});
    if(!list.length){host.innerHTML='<p style="color:var(--text-muted);font-size:12px">Nenhum cadastro recebido do app Motorista.</p>';return}
    host.innerHTML=list.slice().sort(function(a,b){return String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||''))}).map(function(m){
      var c=cls(m.aprovacaoStatus||m.status),docs=Array.isArray(m.documentos)?m.documentos:[];
      var docHtml=docs.map(function(d){
        var src=urlDocumento(d.url||d.data);if(!src)return'';
        var label=escM(String(d.tipo||'documento').replace(/_/g,' ')),preview='<img src="'+escM(src)+'" alt="'+label+'">';
        return /^https:\/\//i.test(src)?'<a href="'+escM(src)+'" target="_blank" rel="noopener noreferrer">'+preview+label+'</a>':'<span>'+preview+label+'</span>';
      }).join('');
      var id=escM(String(m.id==null?'':m.id));
      return '<article class="fast-mot-admin-card '+c+'"><div style="display:flex;justify-content:space-between;gap:8px"><b>'+escM(m.nome||'Motorista')+'</b><span class="badge-status">'+escM(m.aprovacaoStatus||m.status||'Cadastro novo')+'</span></div><div class="fast-mot-admin-grid"><div><b>CPF</b>'+escM(m.cpf||'—')+'</div><div><b>CNH / Categoria</b>'+escM((m.cnh||'—')+' / '+(m.cnhCategoria||'—'))+'</div><div><b>Veículo</b>'+escM((m.placa||'—')+' · '+(m.veiculo||'—'))+'</div><div><b>Contato</b>'+escM(m.email||m.telefone||'—')+'</div></div><div class="fast-mot-admin-docs">'+docHtml+'</div>'+(m.motivoNegacao?'<p style="color:#dc2626"><b>Motivo:</b> '+escM(m.motivoNegacao)+'</p>':'')+'<div class="fast-mot-admin-actions"><button class="analise" data-fast-mot-action="analise" data-fast-mot-id="'+id+'">Analisar</button><button class="aprovar" data-fast-mot-action="aprovar" data-fast-mot-id="'+id+'">Aprovar</button><button class="negar" data-fast-mot-action="negar" data-fast-mot-id="'+id+'">Negar</button><button style="background:#475569" data-fast-mot-action="editar" data-fast-mot-id="'+id+'">Ver cadastro completo</button></div></article>';
    }).join('');
  };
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
  async function avisar(m){try{var r=await fetch(SUPABASE_URL.replace('/rest/v1','')+'/functions/v1/motorista-status-email',{method:'POST',headers:supabaseHeaders(),body:JSON.stringify({email:m.email,nome:m.nome,status:m.aprovacaoStatus,motivo:m.motivoNegacao||''})});if(!r.ok)throw Error('HTTP '+r.status);return true}catch(e){console.warn('Aviso por e-mail não confirmado:',e);return false}}
  window.fastMotStatus=async function(id,status,motivo){
    var m=(bancoDados.motoristas||[]).find(function(x){return String(x.id)===String(id)});if(!m)return;
    m.aprovacaoStatus=status;m.status=status==='Motorista aprovado'?'Ativo':status;m.motivoNegacao=motivo||'';m.updatedAt=new Date().toISOString();
    salvarStorage();
    var confirmado=false;
    try{confirmado=typeof sincronizarAgora==='function'&&(await sincronizarAgora())===true;}catch(e){console.warn('Persistência remota do motorista não confirmada:',e)}
    fastMotRenderCadastros();renderizarMotoristas();
    if(confirmado){var emailOk=await avisar(m);mostrarToast(status==='Motorista aprovado'?'Motorista aprovado e sincronizado.':'Status sincronizado.'+(emailOk?' Aviso enviado.':' Aviso por e-mail pendente.'),'success');}
    else{mostrarToast('Alteração salva neste aparelho. Sincronização com a nuvem ainda não confirmada; e-mail não enviado.','warning');}
  };
  window.fastMotNegar=function(id){var motivo=prompt('Informe o motivo da negativa. Ele será mostrado ao motorista:');if(!motivo||!motivo.trim())return;fastMotStatus(id,'Motorista negado',motivo.trim())};
  var old=window.renderizarMotoristas;window.renderizarMotoristas=function(){var out=old&&old.apply(this,arguments);setTimeout(fastMotRenderCadastros,0);return out};
  addEventListener('DOMContentLoaded',function(){setTimeout(fastMotRenderCadastros,800)});
})();