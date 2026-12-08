/* Boot and hash-state controller. */
(()=>{
'use strict';
const D=window.D,R=window.RADAR,$=id=>document.getElementById(id);
if(!D){document.body.innerHTML='<main class="empty">RADAR data missing</main>';return}
function applyHash(){
  const parts=location.hash.replace(/^#\/?/,'').split('/').filter(Boolean),B=window.Board;
  document.body.classList.toggle('detail-focus',parts[0]==='detail');
  if(parts[0]==='detail'&&parts[1]&&D.bySlug.has(decodeURIComponent(parts[1]))){
    B.state.selected=decodeURIComponent(parts[1]);B.renderBoard();
  }else if(parts[0]==='filter'&&parts[1]){
    document.body.classList.remove('detail-focus');
    const wanted=parts[1]==='watchlist'?'core':parts[1];
    if([...$('segment').options].some(o=>o.value===wanted)){B.state.segment=wanted;if(wanted==='queue'&&B.state.sort==='value')B.state.sort='priority';$('segment').value=wanted;$('sort').value=B.state.sort;B.renderBoard()}
  }else if(parts[0]==='board'){
    document.body.classList.remove('detail-focus');B.renderBoard();
  }
}
function boot(){
  $('asof').textContent=R.as_of;
  $('sourceLine').textContent=R.source.replace(/^DefiLlama\s*/,'DefiLlama · ');
  $('subtitle').textContent=`${R.board_size} rankable pre-token protocols · ${R.totals.watchlist_covered}/${R.watchlist_size} watchlist covered · deterministic from ${R.as_of}`;
  window.Board.setupControls();window.Method.renderAll();window.Board.renderBoard();applyHash();
  window.addEventListener('hashchange',applyHash);
}
boot();
})();
