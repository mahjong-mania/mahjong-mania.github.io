'use strict';
(()=>{
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;},signed=n=>(n>0?'+':'')+n.toLocaleString('ja-JP');
 function mountGems(target,getRule){
  const box=el('details',undefined,'gem-reference');box.id='active-gem-reference';const summary=el('summary','宝石の効果（採用中）'),body=el('div');box.append(summary,body);target.append(box);
  function refresh(){const E=JewelOffline,rule=getRule();body.replaceChildren();if(!rule){body.append(el('p','対局開始後に、採用されている宝石の効果を表示します。'));return;}
   const gems=E.Replay.rules4(rule).gemTiles;if(rule.nekkyou)body.append(el('p','ハードモード：表・裏に表示された宝石の効果を同種の通常牌にも付与。アメジストの倍率は1＋使用枚数です。'));
   for(const g of Object.values(gems)){const card=el('section',undefined,'gem-reference-card');card.append(el('h3',(/^[金赤]5[ps]$/.test(g.name)?g.name.replace('5p','5筒').replace('5s','5索'):g.name)+' ／ '+E.TileChips.label(g.base)),el('p',g.han+'翻 ／ '+(g.effect==='fixed'?'祝儀＋'+g.chips+'枚':g.description||'祝儀＋'+g.chips+'枚')));if(g.effect==='amethyst')card.append(el('p',rule.nekkyou?'祝儀＋'+g.chips+'枚。全祝儀を（1＋アメジスト枚数）倍。':'祝儀＋'+g.chips+'枚。1枚ごとに全祝儀を2倍。'));else if(g.effect==='lapis')card.append(el('p','最終翻数と同じ枚数の祝儀。'));else if(g.effect!=='fixed'&&g.chips)card.append(el('p','基本祝儀＋'+g.chips+'枚。'));if(g.wildcard)card.append(el('p','万能牌：'+g.wildcard));body.append(card);}
   if(!Object.keys(gems).length)body.append(el('p','このルールでは宝石を採用していません。'));
  }box.addEventListener('toggle',()=>{if(box.open)refresh();});return {refresh,root:box};
 }
 function roomChips(target,info,names){target.replaceChildren();target.classList.add('room-chip-panel');target.append(el('h2','ルーム内の累積チップ'));if(!info){target.append(el('p','ルームに接続すると表示します。'));return;}
  target.append(el('p',info.completedMatches+'対局の確定累計（順位＋祝儀）'));const table=el('table');const head=el('tr');head.append(el('th','プレイヤー'),el('th','累積収支'));table.append(head);info.totals.forEach((n,id)=>{const row=el('tr');row.dataset.player=id;row.append(el('th',names[id]||'CPU '+(id+1)),el('td',signed(n)+'枚'));table.append(row);});target.append(table,el('p','同じルーム・同じ席で集計。対局中の未確定収支は含みません。新しい部屋・サーバー再起動でリセットします。','room-chip-note'));
 }
 let zoom;
 function publicHand({name,text,tile}){
  if(!zoom){zoom=el('dialog');zoom.id='public-hand-viewer';zoom.setAttribute('aria-labelledby','public-hand-title');document.body.append(zoom);}
  zoom.replaceChildren();const title=el('h2',name+' ／ オープンリーチ');title.id='public-hand-title';const close=el('button','卓へ戻る');close.type='button';close.onclick=()=>zoom.close();zoom.append(title,close,el('p','公開されている手牌を、正面向きで表示しています。'));const [hand,...melds]=text.split(','),row=el('div',undefined,'public-hand-large');row.append(...JewelOffline.J.rawTiles(hand).map(tile));zoom.append(row);for(const m of melds){const group=el('div',undefined,'public-hand-large public-hand-meld');group.append(...JewelOffline.J.rawTiles(m).map(tile));zoom.append(group);}if(!zoom.open)zoom.showModal();
 }
 function bindPublicHand(node,getData){node.classList.add('open-hand');node.tabIndex=0;node.setAttribute('role','button');node.setAttribute('aria-label',getData().name+'のオープン手牌を拡大');node.title='タップして公開手牌を拡大';node.onclick=()=>publicHand(getData());node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();publicHand(getData());}};}
 globalThis.TableTools={mountGems,roomChips,publicHand,bindPublicHand};
})();
