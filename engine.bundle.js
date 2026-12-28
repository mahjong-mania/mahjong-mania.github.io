/* Includes majiang-core, MIT. See THIRD_PARTY_NOTICES.md */
(function(){const modules={"offline/engine.js":function(module,exports,require){
'use strict';
const Flowers=require("offline/four-flowers.js");
const CpuProfiles=require("offline/cpu-profiles.js");
const ReactionGate=require("offline/reaction-gate.js");
const M = require("vendor/majiang-core/lib/index.js");
const J=require("offline/jewels.js");
const CustomFour=require("offline/custom-four.js"),Special=require("offline/special-rules.js");
const ResultRules=require("offline/result-rules.js");
const TileChips=require("offline/tile-chips.js");
const Replay=require("offline/replay.js")({M,J});
const Physical=require("offline/physical.js")(M);
const PAYOUT = [50,25,-25,-50];
const UNLOCK_YAKU = ['平和','断幺九','一盃口','三色同順','一気通貫','混全帯幺九','七対子','対々和','三暗刻','三色同刻','混老頭','小三元','混一色','純全帯幺九','二盃口','清一色'];
function rule(extra={}) {
 if(extra.customFour){if(extra.nekkyou)throw Error('カスタムルールとハードモードは同時に使用できません');const c=CustomFour.validate(extra.customFour);return {...rule({...extra,customFour:null,gemSelection:[]}),customFour:c,customRuleName:c.name,nekkyou:c.gemMode==='hard'&&c.gemSelection.length>0,jewelSelectedOnly:true,jewelBonus:!!c.gemSelection.length,fullJewel:!!c.gemSelection.length,unlockedYaku:null,gemSelection:c.gemSelection,gemTiles:CustomFour.gems(c),pocchiModes:[],whitePocchi:c.tiles.some(t=>t.base==='z5')||c.gemSelection.some(id=>J.BY_ID[id].base==='z5'),pocchiAmethyst:c.gemSelection.includes('amethyst-white'),goldPocchi:c.gemSelection.includes('gold-pocchi'),ganePocchi:c.gemSelection.includes('gane-pocchi'),...(c.noDeadWall?{'裏ドラあり':false,'カンドラあり':false,'カン裏あり':false}: {})};}

 for(const key of ['四家立直流局あり','四風連打流局あり'])if(extra[key]!==undefined&&typeof extra[key]!=='boolean')throw Error('途中流局設定が不正です');
 if(extra.cpuLevel!==undefined)CpuProfiles.validate(extra.cpuLevel);
 const modes=extra.pocchiModes||[extra.pocchiMode||'amethyst-white'];
 const legacy={white:'topaz','amethyst-white':'amethyst-white',gold:'gold-pocchi',gane:'gane-pocchi'};
 const ids=extra.gemSelection||(extra.nekkyou?J.NEKKYOU_SELECTION:null)||['lapis','amethyst-p','tourmaline',...modes.map(x=>legacy[x]||x)];
 const gemTiles=J.configure(ids);
 return M.rule({openRiichi:true,openRiichiCost:2000,'カンドラ後乗せ':false,'四家立直流局あり':false,'四風連打流局あり':true,'場数':1,'延長戦方式':0,'本場点':1500,'切り上げ満貫あり':true,'場風牌':[1,3],'赤牌':{m:0,p:0,s:0},jewelBonus:true,fullJewel:true,...extra,unlockedYaku:extra.nekkyou?'全祝儀手役':extra.unlockedYaku,
  gemSelection:ids.slice(),gemTiles,pocchiModes:modes.slice(),whitePocchi:ids.some(x=>['topaz','amethyst-white'].includes(x)),pocchiAmethyst:ids.includes('amethyst-white'),goldPocchi:ids.includes('gold-pocchi'),ganePocchi:ids.includes('gane-pocchi')});
}
function actions(p,msg) {
 if(p._rule?.nekkyou)p._rule.jewelIndicators=p.model.shan?.baopai||[];
 const out=[]; const self=p._menfeng, hand=p.shoupai;
 if(msg.dealerChoice)return [{label:'連荘する',reply:{dealerPass:false}},{label:'親番を流す',reply:{dealerPass:true}}];
 if(!hand)return out;
 const z=msg.zimo||msg.gangzimo;
 const add=(label,reply)=>{if(reply.hule&&(J.has(p._rule,hand,'carnelian')||p._rule.gemTiles?.[msg.dapai?.p.slice(0,2)]?.effect==='carnelian')){out.push({label:label+'（祝儀優先）',reply:{...reply,jewelChoice:'chips'}});out.push({label:label+'（翻数優先）',reply:{...reply,jewelChoice:'han'}});}else out.push({label,reply});};
 if(z && z.l===self || msg.fulou && msg.fulou.l===self && !msg.fulou.m.match(/\d{4}/)) {
  if(z && p.allow_hule(hand,null,!!msg.gangzimo)) {
   add('ツモ',{hule:'-'});
   // A legal riichi wildcard draw must never fall through to tsumogiri.
   if(hand.lizhi&&J.wildcard(p._rule,hand))return out;
  }
  if(z) for(const m of p.get_gang_mianzi(hand)||[]) add('カン '+m,{gang:m});
  if(z && !hand.lizhi && p.allow_pingju(hand)) add('九種九牌',{pingju:true});
  for(const tile of p.get_dapai(hand)||[]) {
   if(hand.lizhi && tile!==hand._zimo+'_')continue;
   add('打牌 '+tile,{dapai:tile});
   if(z && p.allow_lizhi(hand,tile)){add('リーチ '+tile,{dapai:tile+'*'});if(p._rule.openRiichi&&(hand.menqian||J.has(p._rule,hand.clone().dapai(tile),'turquoise'))&&(p.model.defen?.[p.model.player_id[self]]??0)>=(p._rule.openRiichiCost||2000))add('オープンリーチ '+tile,{dapai:tile+'*',open:true});}
  }
 } else if(msg.dapai && msg.dapai.l!==self) {
  const d=msg.dapai, tile=d.p.slice(0,2)+'_+=-'[(4+d.l-self)%4];
  if(p.allow_hule(hand,tile)) add('ロン',{hule:'-'});
  for(const [name,fn] of [['ポン','get_peng_mianzi'],['チー','get_chi_mianzi'],['カン','get_gang_mianzi']])
   for(const m of p[fn](hand,tile)||[]) add(name+' '+m,{fulou:m});
  if(out.length) add('見送り',{});
 } else if(msg.gang && msg.gang.l!==self && !msg.gang.m.match(/^[mpsz]\d{4}$/)) {
  const g=msg.gang, tile=g.m[0]+g.m.slice(-1)+'_+=-'[(4+g.l-self)%4];
  if(p.allow_hule(hand,tile,true)) { add('ロン（槍槓）',{hule:'-'}); add('見送り',{}); }
 }
 return out;
}
const cpuBase=require("offline/cpu.js")(M,J),shouldPassDealer=require("offline/dealer-choice.js");
function cpu(p,options){if(options.some(o=>o.reply.dealerPass!==undefined)){const d=p.message.dealerChoice,pass=shouldPassDealer(d.points,d.self,d.round);return options.find(o=>o.reply.dealerPass===pass).reply;}return cpuBase(p,options);}
class Player extends M.Player {
 constructor(decide,onUpdate=()=>{}) {super();this.decide=decide;this.onUpdate=onUpdate;}
 action(msg,callback) {
  this.message=msg;
  super.action(msg,callback);
  if(!callback){this.applyOpenHands();globalThis.JewelMortal?.observe(this,msg);this.onUpdate(msg,this);}
 }
 allow_lizhi(hand,tile){if(this._rule.nekkyou)this._rule.jewelIndicators=this.model.shan?.baopai||[];return super.allow_lizhi(hand,tile);}
 applyOpenHands(){if(this.message.qipai)this.model.openRiichi=[false,false,false,false];for(const [l,text]of Object.entries(this.message.openHands||{})){this.model.shoupai[l]=M.Shoupai.fromString(text);this.model.openRiichi??=[false,false,false,false];this.model.openRiichi[l]=true;}}
 respond() {
  this.applyOpenHands();globalThis.JewelMortal?.observe(this,this.message);this.onUpdate(this.message,this);
  const callback=this._callback;
  // The base Player marks an offered winning discard as passed after this handler
  // returns. Capture legal reactions before an asynchronous riichi popup yields.
  const opts=actions(this,this.message);this._decisionOptions=opts;
  const present=(options,done)=>{this._decisionOptions=options;if(!options.length)return done({});this.decide(options,reply=>done(reply||{}),this.message,this);};
  const proceed=()=>{if(this._reactionGate)return this._reactionGate.collect(opts,present,callback);present(opts,callback);};
  if(this.message.pingju&&this.confirmDraw){let replied=false;return this.confirmDraw(this.message.pingju,()=>{if(replied)return;replied=true;proceed();},this);}
  if(this.message.hule&&this.confirmWin){let replied=false;return this.confirmWin(this.message.hule,()=>{if(replied)return;replied=true;proceed();},this);}
  if(this.message.dapai?.p.endsWith('*')&&this.confirmRiichi){let replied=false;return this.confirmRiichi(this.message.dapai,()=>{if(replied)return;replied=true;proceed();},this);}
  proceed();
 }

}
for(const type of ['kaiju','qipai','zimo','dapai','fulou','gang','hule','pingju','jieju'])Player.prototype['action_'+type]=function(){this.respond();};
function indicatorNumber(p){return J.number(p);}
function garnetValue(indicators=[],ura=[]){return J.garnet(indicators,ura);}
function bonus(h,points,unlockedYaku=null,gameRule=rule()){return J.bonus(h,points,unlockedYaku,gameRule);}

function transfer(chips,winner,loser,n) {
 if(loser===null){for(let id=0;id<4;id++)if(id!==winner){chips[id]-=n;chips[winner]+=n;}}
 else{chips[loser]-=n;chips[winner]+=n;}
}
function openTargets(model,rules,self,tile,canRon=()=>true){
 const targets=[];for(let l=0;l<4;l++)if(l!==self&&model.openRiichi?.[l]&&canRon(l)){
  const h=model.shoupai[l],waits=M.Util.tingpai(Physical.normalized(h))||[];
  if((model.he[l]?._pai||[]).some(p=>waits.includes(M.Shoupai.normal_pai(p).slice(0,2))))continue;
  const r=M.Util.hule(h,tile.slice(0,2)+'_+=-'[(4+self-l)%4],M.Util.hule_param({rule:rules,menfeng:l,zhuangfeng:model.zhuangfeng||0,lizhi:3}));if(r?.defen)targets.push(l);
 }return targets;
}
class Game extends M.Game {
 constructor(players,done,extra={}) {
  super(players,done,rule({unlockedYaku:UNLOCK_YAKU[Math.floor(Math.random()*UNLOCK_YAKU.length)],...extra}),'宝石麻雀 — Offline');
  this.replayRecord=Replay.create();this.replayRules=Replay.rules4(this._rule);this._openRiichi=[false,false,false,false];this.chips=[0,0,0,0];this.homeRun=[false,false,false,false];this.busted=new Set();this.bonusLog=[];
 }
 reply(id,reply){const p=this._players[id];if(!this._reply[id]&&p?.model?.shoupai?.[p._menfeng]&&p.message){const legal=p._decisionOptions||actions(p,p.message);if(legal.length)Replay.decision(this.replayRecord,id,p.controller||'unknown',reply,legal,{...Replay.fourView(p),chips:this.chips.slice()});}return super.reply(id,reply);}
 exportReplay(id='four-'+this.replayRecord.startedAt){if(!this._paipu.rank?.length)throw Error('牌譜は対局終了後に出力できます');return Replay.finish('four',id,this._model.player.map((name,id)=>({id,name,controller:this._players[id].controller||'unknown'})),this.replayRules,this.replayRecord,settle(this._paipu),this._paipu);}
 qipai(shan){this._flowerPaid=[[],[],[],[]];this._dealerPass=false;this._dealerChoiceOffered=false;this._homeRunStart=this.homeRun.slice();this._openTrap=false;this._trapTargets=[];return super.qipai(shan);}
 dapai(tile){
  const m=this.model,view={...m,openRiichi:this._openRiichi},legal=this.get_dapai(),targets=t=>openTargets(view,this._rule,m.lunban,t,l=>this._neng_rong[l]);
  this._openTrap=!m.shoupai[m.lunban].lizhi&&!!legal?.length&&!this.allow_hule()&&!this.get_gang_mianzi()?.length&&legal.every(t=>targets(t).length>0);
  this._trapTargets=this._openTrap?targets(tile):[];
  return super.dapai(tile);
 }
 reply_zimo(){const m=this.model,h=m.shoupai[m.lunban];if(h.lizhi&&J.wildcard(this._rule,h)&&this.allow_hule()&&!this.get_reply(m.lunban).hule)this._reply[m.player_id[m.lunban]]={hule:'-'};return super.reply_zimo();}
 reply_dapai(){if(this._openTrap)for(const l of this._trapTargets)if(this.allow_hule(l))this._reply[this.model.player_id[l]]={hule:'-'};return super.reply_dapai();}
 allow_lizhi(tile){if(this._rule.nekkyou)this._rule.jewelIndicators=this.model.shan?.baopai||[];return super.allow_lizhi(tile);}
 captureDealerChoice(){if(this._dealerChoiceOffered&&this.get_reply(0).dealerPass===true)this._dealerPass=true;this._dealerChoiceOffered=false;}
 reply_hule(){this.captureDealerChoice();return super.reply_hule();}
 reply_pingju(){this.captureDealerChoice();return super.reply_pingju();}
 call_players(type,msg,timeout){
  if(this._rule.nekkyou)this._rule.jewelIndicators=this.model.shan?.baopai||[];
  const gate=['dapai','gang'].includes(type)&&this._players.length===4&&this._players.every(p=>p instanceof Player)?new ReactionGate():null;
  for(const player of this._players)player._reactionGate=gate;
  this._dealerChoiceOffered=false;
  const eligible=this._lianzhuang&&(type==='hule'&&this._hule.length===0||type==='pingju'&&msg[0].pingju.name==='荒牌平局'&&!!msg[0].pingju.shoupai[0]);
  if(eligible){const m=this.model,points=m.defen.slice();m.player_id.forEach((id,l)=>points[id]+=this._fenpei[l]);if(points.every(n=>n>=0&&n<55000)){this._dealerChoiceOffered=true;msg[0].dealerChoice={points,self:m.player_id[0],round:m.zhuangfeng*4+m.jushu};}}
if(!['hule','jieju'].includes(type)&&this._openRiichi?.some(Boolean)){const exposed={};for(let l=0;l<4;l++)if(this._openRiichi[l])exposed[l]=this.model.shoupai[l].toString();for(const m of msg)m.openHands=exposed;}return super.call_players(type,msg,timeout);}
 add_paipu(msg) {
  if(msg.pingju)msg.pingju.finalHands=this.model.shoupai.map(h=>h.toString());
  const flowerMessage=msg.qipai||msg.zimo||msg.gangzimo;
  if(flowerMessage?.flowers&&this._rule.customFour?.flowerCopies){const effects=this._rule.customFour.flowerRules;for(const [seat,after]of flowerMessage.flowers.entries()){const delta=Flowers.springDelta(this._flowerPaid[seat]||[],after,effects);if(delta)transfer(this.chips,this.model.player_id[seat],null,delta);this._flowerPaid[seat]=after.slice();}flowerMessage.chipBalances=this.chips.slice();}
  if(msg.qipai){msg.qipai.chipBalances=this.chips.slice();if(this._rule.customFour?.homeRun)msg.qipai.homeRun=this.homeRun.slice();}
  if(msg.hule){
   const before=this.chips.slice();
   const h=msg.hule;h.openTrap=!!this._openTrap&&h.baojia!==null;const ids=this.model.player_id, winner=ids[h.l], loser=h.baojia===null?null:ids[h.baojia];
   h.pocchiAmethyst=this._rule.pocchiAmethyst;
   h.indicators=this.model.shan.baopai;
   h.garnetUra=this.model.shan.fubaopai || [];
   h.winningTile=M.Shoupai.fromString(h.shoupai)._zimo;
   h.unlockedYaku=this._rule.unlockedYaku;
   h.unlockedChips=(h.hupai||[]).some(y=>y.name===h.unlockedYaku)?5:0;
   h.chipBreakdown=J.bonusBreakdown(h,this.model.defen[winner],this._rule.unlockedYaku,this._rule);
   if(h.flowerCount){const hand=M.Shoupai.fromString(h.shoupai),f=Flowers.chipLines({tiles:h.flowers,rules:this._rule.customFour.flowerRules,raw:J.rawTiles(h.shoupai),normal:t=>M.Shoupai.normal_pai(t).slice(0,2),wall:this.model.shan._pai.slice(this.model.shan._reserve).reverse(),riichi:!!this._lizhi[h.l],open:!hand.menqian,ippatsu:!!this._yifa[h.l],pocchi:!!h.pocchiAs});h.flowerEffects=f.details;h.chipBreakdown.lines.push(...f.lines);h.chipBreakdown.subtotal+=f.lines.reduce((a,l)=>a+l.amount,0);h.chipBreakdown.perPayer=h.chipBreakdown.subtotal*(h.chipBreakdown.multiplier||1);}
   const n=h.chipBreakdown.perPayer,home=this._rule.customFour?.homeRun,prior=this._homeRunStart||this.homeRun,willBust=ids.filter((id,seat)=>id!==winner&&this.model.defen[id]>=0&&this.model.defen[id]+h.fenpei[seat]<0&&!this.busted.has(id));
   let total=0;const chipTransfers=[];for(const payer of ids.filter(id=>id!==winner&&(loser===null||id===loser))){const factor=home&&n>0?Special.homeRunFactor(prior,winner,payer,willBust):1,amount=n*factor;transfer(this.chips,winner,payer,amount);total+=amount;chipTransfers.push({from:payer,to:winner,amount,multiplier:factor});}if(home){h.homeRunBefore=prior.slice();this.homeRun=Special.homeRunNext(this.homeRun,[winner],ids.filter((id,seat)=>h.fenpei[seat]<0));h.homeRun=this.homeRun.slice();h.homeRunTransfers=chipTransfers;}
   const victims=[];
   for(let seat=0;seat<4;seat++) {
    const id=ids[seat];
    if(this.model.defen[id]>=0 && this.model.defen[id]+h.fenpei[seat]<0 && !this.busted.has(id)) {
     transfer(this.chips,winner,id,(this._rule.customFour?.tobiChips??(this._rule.nekkyou?5:10))*(home?Special.homeRunFactor(prior,winner,id,willBust):1));this.busted.add(id);victims.push(id);
    }
   }
   h.tobiChips=this._rule.customFour?.tobiChips??(this._rule.nekkyou?5:10);h.jewelChips=n;h.jewelTotal=total;h.chipWinner=winner;h.chipLoser=loser;h.chipBalances=this.chips.slice();h.chipDelta=this.chips.map((v,id)=>v-before[id]);h.tobi=victims;this.bonusLog.push({winner,loser,n,victims});
  }
  Replay.event(this.replayRecord,Object.keys(msg)[0],msg);
  super.add_paipu(msg);
 }
 last() { if(this._dealerPass&&this._lianzhuang){this._lianzhuang=false;this.model.changbang=0;}if(this.model.defen.some(n=>n>=55000)) {this.cold=true;return this.delay(()=>this.jieju(),0);}return super.last(); }
 jieju() {if(this.cold&&(this._rule.nekkyou||this._rule.customFour?.coldChips)&&!this._coldAwarded){this._coldAwarded=true;const winner=this.model.defen.indexOf(Math.max(...this.model.defen));transfer(this.chips,winner,null,this._rule.customFour?.coldChips??3);}this._paipu.nekkyou=!!this._rule.nekkyou;if(this._rule.customFour)this._paipu.customFour=CustomFour.validate(this._rule.customFour);this._paipu.bonusChips=this.chips.slice();this._paipu.cold=!!this.cold;return super.jieju();}
}
function settle(paipu) {return paipu.defen.map((points,id)=>({id,points,rank:paipu.rank[id],rankChips:(paipu.customFour?.rankChips||(paipu.nekkyou?[15,5,-5,-15]:PAYOUT))[paipu.rank[id]-1],bonusChips:paipu.bonusChips?.[id]||0}));}
function saveResult(storage,id,results,rule) {
 const key='jewel-offline-results-v1'; let record;
 try {record=JSON.parse(storage.getItem(key)||'{"games":[],"totals":{}}');}catch{throw Error('保存データを読み取れません。既存データは変更していません。');}
 if(!record||!Array.isArray(record.games)||!record.totals)throw Error('保存データの形式が不正です');
 if(record.games.some(g=>g.id===id))return record;
 for(const r of results){const t=record.totals[r.id]||{rankChips:0,bonusChips:0,games:0};record.totals[r.id]={rankChips:t.rankChips+r.rankChips,bonusChips:t.bonusChips+r.bonusChips,games:t.games+1};}
 record.games.push({id,at:new Date().toISOString(),results,ruleMeta:ResultRules.four(rule)});storage.setItem(key,JSON.stringify(record));return record;
}
module.exports={M,J,Special,CustomFour,ResultRules,TileChips,CpuProfiles,Physical,UNLOCK_YAKU,indicatorNumber,garnetValue,rule,actions,cpu,openTargets,Player,Game,bonus,transfer,settle,saveResult};
module.exports.Replay=require("offline/replay.js")(module.exports);
module.exports.Sanma=require("offline/sanma/index.js")(module.exports);
module.exports.RuleExchange=require("offline/rule-exchange.js")(module.exports);


},
"offline/four-flowers.js":function(module,exports,require){
'use strict';
// Four-player adaptation of the seasonal sanma effects. Old profiles retain one han/one chip per flower.
const CHOICES={spring:['legacy','tulip','linked','fixed','off'],summer:['legacy','rank','han','off'],autumn:['legacy','double','dora','chips','off'],winter:['legacy','dice','alice','tulip','chips','off']};
const SEASONS=Object.keys(CHOICES);
function validate(value){if(value!==undefined&&(!value||typeof value!=='object'||Array.isArray(value)))throw Error('花牌の効果が不正です');return Object.fromEntries(SEASONS.map(k=>{const v=value?.[k]??'legacy';if(!CHOICES[k].includes(v))throw Error('花牌の効果が不正です');return [k,v];}));}
function counts(tiles=[]){return SEASONS.map((_,i)=>tiles.filter(t=>t==='f'+(i+1)).length);}
function legacy(tiles,rules){return counts(tiles).reduce((v,n,i)=>v+(rules[SEASONS[i]]==='legacy'?n:0),0);}
function springDelta(before,after,rules){if(rules.spring==='fixed')return after.length-before.length;if(rules.spring==='linked')return counts(after)[0]*after.length-counts(before)[0]*before.length;return 0;}
function hanLines(tiles,rules,raw,normal,dora){const n=counts(tiles),lines=[],fives=raw.map(normal).filter(t=>/^[mps]5$/.test(t)),add=(name,fanshu)=>{if(fanshu)lines.push({name,fanshu});};add('花牌',legacy(tiles,rules));if(rules.summer==='han')add('夏の加翻',n[1]);if(n[2]&&rules.autumn==='dora')add('秋ドラ',n[2]*fives.length);if(n[2]&&rules.autumn==='double')add('秋・五のドラ倍増',fives.length+fives.reduce((a,t)=>a+dora.filter(x=>x===t).length,0));return lines;}
function upgradedBase(base,fu,han,summer){for(let i=0;i<summer;i++){if(base<2000){han++;base=Math.min(2000,fu*2**(2+han));}else if(base<3000)base=3000;else if(base<4000)base=4000;else if(base<6000)base=6000;else if(base<8000)base=8000;}return base;}
function reveal({raw,wall,normal,tulip=false,width=1,open=false,guarantee=0}){const tiles=raw.map(normal),reveals=[];let chips=0,safety=guarantee;for(let i=0;i+width<=wall.length;i+=width){const group=wall.slice(i,i+width);let hits=0;for(const p of group){if(p[0]==='f')continue;const t=normal(p),s=t[0],n=Number(t[1]),lo=s==='z'&&n>=5?5:1,hi=s==='z'?(n>=5?7:4):9,choices=tulip?[t,s+(n===lo?hi:n-1),s+(n===hi?lo:n+1)]:[t];hits+=tiles.filter(x=>choices.includes(x)).length;}reveals.push({tiles:group,hits});chips+=hits*(tulip||open?1:2);if(!hits){if(safety)safety--;else break;}}return {chips,reveals};}
function chipLines({tiles,rules,raw,normal,wall,riichi,open,ippatsu,pocchi,rng=Math.random}){const n=counts(tiles),lines=[],details=[],add=(label,amount)=>{if(amount)lines.push({label,amount});};add('花牌',legacy(tiles,rules));if(rules.autumn==='chips')add('秋の祝儀',n[2]);if(rules.winter==='chips')add('冬の祝儀',2*n[3]);if(n[0]&&rules.spring==='tulip'&&riichi){const r=reveal({raw,wall,normal,tulip:true});add('春・チューリップ',r.chips);details.push({season:'spring',...r});}if(n[3]&&['alice','tulip'].includes(rules.winter)){const tulip=rules.winter==='tulip'||n[3]>=2,r=reveal({raw,wall,normal,tulip,width:rules.winter==='tulip'&&n[3]>=2?2:1,open,guarantee:Number(!!ippatsu)+Number(!!pocchi)});add('冬・'+(tulip?'チューリップ':'アリス'),r.chips);details.push({season:'winter',...r});}if(n[3]&&rules.winter==='dice'){const rolls=Array.from({length:n[3]},()=>1+Math.floor(rng()*6));add('冬・サイコロ',rolls.reduce((a,b)=>a+b,0));details.push({season:'winter',rolls});}return {lines,details};}
module.exports={CHOICES,validate,counts,springDelta,hanLines,upgradedBase,chipLines};

},
"offline/cpu-profiles.js":function(module,exports,require){
'use strict';
const learned=require("offline/cpu-weights.js");
const BASE={wait:6,gem:1,ready:10,readyCap:180,defense:500,defenseReady:100,riichi:28,chipValue:250,callCost:80,placement:0};
const CANDIDATES={
 balanced:{wait:8,gem:1.1,ready:12,readyCap:220,defense:350,defenseReady:70,riichi:35,chipValue:500,callCost:65,placement:.2},
 fast:{wait:12,gem:.8,ready:9,readyCap:180,defense:220,defenseReady:45,riichi:42,chipValue:400,callCost:45,placement:.1},
 chip:{wait:8,gem:1.6,ready:14,readyCap:260,defense:300,defenseReady:60,riichi:40,chipValue:1000,callCost:45,placement:.2},
 safe:{wait:9,gem:1.1,ready:12,readyCap:220,defense:450,defenseReady:95,riichi:30,chipValue:650,callCost:70,placement:.35},
 push:{wait:10,gem:1.2,ready:12,readyCap:230,defense:120,defenseReady:25,riichi:48,chipValue:750,callCost:35,placement:.1},
 speed:{wait:16,gem:.7,ready:8,readyCap:160,defense:180,defenseReady:40,riichi:50,chipValue:500,callCost:25,placement:.15}
};
function validate(level){if(!['beginner','standard','expert'].includes(level))throw Error('CPUの強さが不正です');return level;}
function profile(level='standard',mode='four-standard'){
 validate(level);
 if(level==='beginner')return {...BASE,beginner:true,wait:3,gem:.15,ready:0,defense:300,defenseReady:80,riichi:12,callCost:140};
 if(level==='standard')return {...BASE};
 const name=learned.selected?.[mode]||'balanced';return {...BASE,...CANDIDATES[name],...(learned.nextPolicy?.[mode]||{})};
}
module.exports={BASE,CANDIDATES,validate,profile,metadata:learned};


},
"offline/cpu-weights.js":function(module,exports,require){
'use strict';
module.exports={
  "version": 4,
  "status": "reward_search_validated",
  "trainedUntil": "2026-10-29T20:00:00.000Z",
  "evaluationFinishedAt": "2026-10-29T20:35:01.471Z",
  "completedGames": 116592,
  "trainingGames": 102144,
  "evaluationGames": 14448,
  "minimumRequestedGames": 100000,
  "minimumMet": true,
  "selected": {
    "four-standard": "standard",
    "four-hard": "push",
    "sanma-general": "fast",
    "sanma-house": "chip"
  },
  "validation": {
    "four-standard": {
      "candidate": "standard",
      "testedCandidate": "standard",
      "metrics": {
        "n": 1808,
        "meanDifference": 0.053650442477876106,
        "ci95": [
          -0.04911790502383477,
          0.15641878997958697
        ],
        "meanRank": 2.525442477876106,
        "rankChipEV": -0.7051991150442478,
        "bonusChipEV": -0.31360619469026546,
        "totalChipEV": -1.0188053097345133,
        "baselineTotalChipEV": -1.0724557522123894,
        "pairedComponents": {
          "rankChipDifference": 0.041482300884955754,
          "bonusChipDifference": 0.012168141592920354,
          "rankDifference": -0.0011061946902654867
        }
      },
      "confidence": "no_statistically_confirmed_improvement",
      "fallback": null
    },
    "four-hard": {
      "candidate": "push",
      "testedCandidate": "push",
      "metrics": {
        "n": 1804,
        "meanDifference": 0.10144124168514412,
        "ci95": [
          -0.9854738493891143,
          1.1883563327594024
        ],
        "meanRank": 2.494456762749446,
        "rankChipEV": 0.05543237250554324,
        "bonusChipEV": -0.2394678492239468,
        "totalChipEV": -0.18403547671840353,
        "baselineTotalChipEV": -0.28547671840354766,
        "pairedComponents": {
          "rankChipDifference": 0.04988913525498891,
          "bonusChipDifference": 0.05155210643015521,
          "rankDifference": -0.004988913525498891
        }
      },
      "confidence": "no_statistically_confirmed_improvement",
      "fallback": null
    },
    "sanma-general": {
      "candidate": "fast",
      "testedCandidate": "fast",
      "metrics": {
        "n": 1804,
        "meanDifference": 0.8143015521064302,
        "ci95": [
          0.15237500459877984,
          1.4762280996140804
        ],
        "meanRank": 2.005543237250554,
        "rankChipEV": 0.03325942350332594,
        "bonusChipEV": -0.1762749445676275,
        "totalChipEV": -0.14301552106430154,
        "baselineTotalChipEV": -0.9573170731707317,
        "pairedComponents": {
          "rankChipDifference": 0.31042128603104213,
          "bonusChipDifference": 0.503880266075388,
          "rankDifference": -0.020509977827051
        }
      },
      "confidence": "paired_95_percent_model_comparison",
      "fallback": null
    },
    "sanma-house": {
      "candidate": "chip",
      "testedCandidate": "chip",
      "metrics": {
        "n": 1808,
        "meanDifference": 0.054756637168141595,
        "ci95": [
          -0.7120043283644798,
          0.821517602700763
        ],
        "meanRank": 2.023783185840708,
        "rankChipEV": -0.4756637168141593,
        "bonusChipEV": 0.5022123893805309,
        "totalChipEV": 0.02654867256637168,
        "baselineTotalChipEV": -0.02820796460176991,
        "pairedComponents": {
          "rankChipDifference": 0.022123893805309734,
          "bonusChipDifference": 0.03263274336283186,
          "rankDifference": -0.0011061946902654867
        }
      },
      "confidence": "no_statistically_confirmed_improvement",
      "fallback": null
    }
  },
  "nextPolicy": {
    "four-standard": {
      "lookaheadWeight": 35,
      "tacticalDefense": true,
      "placementEV": true
    },
    "sanma-general": {
      "lookaheadValueWeight": 0.4,
      "valueBudget": 64
    }
  },
  "nextStudy": {
    "completedGames": 26136,
    "pairs": 13068,
    "failures": 0,
    "baseline": "v1.1.0 expert",
    "finishedAt": "2026-10-29T23:22:01.387Z",
    "validation": {
      "four-standard": {
        "variant": "careful",
        "phase": "fresh_confirmation",
        "adopted": true,
        "metrics": {
          "pairs": 4096,
          "meanDifference": 1.49462890625,
          "ci95": [
            0.542436365148318,
            2.446821447351682
          ],
          "rankChipDifference": 1.4892578125,
          "bonusChipDifference": 0.00537109375,
          "latency": {
            "calls": 289022,
            "meanMs": 1.0912530916746737,
            "maxMs": 77.94938599993475,
            "buckets": [
              183088,
              70106,
              32464,
              3004,
              271,
              87,
              2,
              0,
              0,
              0
            ],
            "bounds": [
              1,
              2,
              5,
              10,
              20,
              50,
              100,
              200,
              500,
              "Infinity"
            ]
          }
        },
        "p95UpperMs": 5,
        "fallback": null
      },
      "four-hard": {
        "variant": "careful",
        "phase": "first_evaluation_rejected",
        "adopted": false,
        "metrics": {
          "pairs": 1026,
          "meanDifference": 0.28460038986354774,
          "ci95": [
            -1.4751725544092151,
            2.044373334136311
          ],
          "rankChipDifference": 0.6237816764132553,
          "bonusChipDifference": -0.3391812865497076,
          "latency": {
            "calls": 59014,
            "meanMs": 1.3429336686550868,
            "maxMs": 51.85670000000391,
            "buckets": [
              32950,
              15421,
              9112,
              1327,
              184,
              19,
              1,
              0,
              0,
              0
            ],
            "bounds": [
              1,
              2,
              5,
              10,
              20,
              50,
              100,
              200,
              500,
              "Infinity"
            ]
          }
        },
        "p95UpperMs": 5,
        "fallback": "previous expert unchanged"
      },
      "sanma-general": {
        "variant": "careful",
        "phase": "first_evaluation_rejected",
        "adopted": false,
        "metrics": {
          "pairs": 1026,
          "meanDifference": -1.0243664717348928,
          "ci95": [
            -2.013064868611685,
            -0.03566807485810053
          ],
          "rankChipDifference": -0.05847953216374269,
          "bonusChipDifference": -0.9658869395711501,
          "latency": {
            "calls": 120210,
            "meanMs": 0.6903372423674615,
            "maxMs": 32.4742870000191,
            "buckets": [
              93793,
              14877,
              9885,
              1551,
              96,
              8,
              0,
              0,
              0,
              0
            ],
            "bounds": [
              1,
              2,
              5,
              10,
              20,
              50,
              100,
              200,
              500,
              "Infinity"
            ]
          }
        },
        "p95UpperMs": 5,
        "fallback": "previous expert unchanged"
      },
      "sanma-house": {
        "variant": "forecast",
        "phase": "fresh_confirmation",
        "adopted": false,
        "metrics": {
          "pairs": 4098,
          "meanDifference": 0.16447047340165935,
          "ci95": [
            -0.3060675512270459,
            0.6350084980303646
          ],
          "rankChipDifference": 0.1268911664226452,
          "bonusChipDifference": 0.037579306979014154,
          "latency": {
            "calls": 513708,
            "meanMs": 0.7042815267682611,
            "maxMs": 56.292820999980904,
            "buckets": [
              407967,
              52314,
              44595,
              8161,
              575,
              95,
              1,
              0,
              0,
              0
            ],
            "bounds": [
              1,
              2,
              5,
              10,
              20,
              50,
              100,
              200,
              500,
              "Infinity"
            ]
          }
        },
        "p95UpperMs": 5,
        "fallback": "previous expert unchanged"
      }
    }
  },
  "rewardStudy": {
    "baseline": "v1.1.1/code31 expert",
    "completedGames": 85064,
    "pairs": 42532,
    "failures": 0,
    "trainingGames": 68924,
    "evaluationGames": 16140,
    "trainingCutoff": "2026-10-30T03:00:00.000Z",
    "finishedAt": "2026-10-30T03:45:00.224Z",
    "validation": {
      "four-standard": {
        "variant": "valueCareful",
        "adopted": false,
        "metrics": {
          "pairs": 2018,
          "meanDifference": 0.711595639246779,
          "ci95": [
            -0.26014086014798443,
            1.6833321386415425
          ],
          "rankChipDifference": 0.33448959365708625,
          "bonusChipDifference": 0.37710604558969274,
          "latency": {
            "calls": 147602,
            "meanMs": 1.662277570247229,
            "maxMs": 81.01031399983913,
            "p95UpperMs": 10,
            "buckets": [
              94845,
              20818,
              18980,
              10791,
              2020,
              147,
              1,
              0,
              0,
              0
            ],
            "bounds": [
              1,
              2,
              5,
              10,
              20,
              50,
              100,
              200,
              500,
              "Infinity"
            ]
          }
        },
        "fallback": "v1.1.1 expert unchanged"
      },
      "four-hard": {
        "variant": "valueOnly",
        "adopted": false,
        "metrics": {
          "pairs": 2018,
          "meanDifference": 0.4380574826560951,
          "ci95": [
            -0.4756245460589572,
            1.3517395113711475
          ],
          "rankChipDifference": 0.024777006937561942,
          "bonusChipDifference": 0.4132804757185332,
          "latency": {
            "calls": 115443,
            "meanMs": 3.0840493873413797,
            "maxMs": 84.14015800133348,
            "p95UpperMs": 20,
            "buckets": [
              64263,
              16020,
              12269,
              12729,
              8267,
              1822,
              73,
              0,
              0,
              0
            ],
            "bounds": [
              1,
              2,
              5,
              10,
              20,
              50,
              100,
              200,
              500,
              "Infinity"
            ]
          }
        },
        "fallback": "v1.1.1 expert unchanged"
      },
      "sanma-general": {
        "variant": "valueFast",
        "adopted": true,
        "metrics": {
          "pairs": 2018,
          "meanDifference": 0.5267591674925669,
          "ci95": [
            0.03608458538962811,
            1.0174337495955057
          ],
          "rankChipDifference": 0.19821605550049554,
          "bonusChipDifference": 0.32854311199207137,
          "latency": {
            "calls": 228493,
            "meanMs": 1.0764099754351273,
            "maxMs": 64.41747099906206,
            "p95UpperMs": 10,
            "buckets": [
              180758,
              19201,
              11307,
              13600,
              3385,
              240,
              2,
              0,
              0,
              0
            ],
            "bounds": [
              1,
              2,
              5,
              10,
              20,
              50,
              100,
              200,
              500,
              "Infinity"
            ]
          }
        },
        "fallback": null
      },
      "sanma-house": {
        "variant": "value",
        "adopted": false,
        "metrics": {
          "pairs": 2016,
          "meanDifference": -0.07589285714285714,
          "ci95": [
            -0.9603671397536105,
            0.8085814254678964
          ],
          "rankChipDifference": 0.03968253968253968,
          "bonusChipDifference": -0.11557539682539683,
          "latency": {
            "calls": 251225,
            "meanMs": 1.070879735962051,
            "maxMs": 66.00070200115442,
            "p95UpperMs": 10,
            "buckets": [
              200353,
              20120,
              11900,
              14671,
              3843,
              335,
              3,
              0,
              0,
              0
            ],
            "bounds": [
              1,
              2,
              5,
              10,
              20,
              50,
              100,
              200,
              500,
              "Infinity"
            ]
          }
        },
        "fallback": "v1.1.1 expert unchanged"
      }
    }
  }
};


},
"offline/reaction-gate.js":function(module,exports,require){
'use strict';
// Ask every eligible winner first. Calls are offered only if everyone declines.
module.exports = class ReactionGate {
 constructor(size=4){this.size=size;this.entries=[];}
 collect(options,present,finish){
  const entry={options,present,finish};this.entries.push(entry);
  if(this.entries.length!==this.size)return;
  const winners=this.entries.filter(e=>e.options.some(a=>a.reply.hule));
  const calls=()=>{for(const e of this.entries){const options=e.options.filter(a=>!a.reply.hule);if(options.length)e.present(options,e.finish);else e.finish({});}};
  if(!winners.length)return calls();
  let left=winners.length;
  for(const e of winners){let answered=false;e.present(e.options.filter(a=>a.reply.hule||!Object.keys(a.reply).length),reply=>{
   if(answered)return;answered=true;e.answer=reply||{};
   if(--left)return;
   if(winners.some(w=>w.answer.hule)){for(const item of this.entries)item.finish(item.answer?.hule?item.answer:{});}
   else calls();
  });}
 }
};


},
"vendor/majiang-core/lib/index.js":function(module,exports,require){
/*!
 *  @kobalab/majiang-core v1.4.1
 *
 *  Copyright(C) 2021 Satoshi Kobayashi
 *  Released under the MIT license
 *  https://github.com/kobalab/majiang-core/blob/master/LICENSE
 */

"use strict";

module.exports = {
    rule:    require("vendor/majiang-core/lib/rule.js"),
    Shoupai: require("vendor/majiang-core/lib/shoupai.js"),
    Shan:    require("vendor/majiang-core/lib/shan.js"),
    He:      require("vendor/majiang-core/lib/he.js"),
    Board:   require("vendor/majiang-core/lib/board.js"),
    Game:    require("vendor/majiang-core/lib/game.js"),
    Player:  require("vendor/majiang-core/lib/player.js"),
    Util:    Object.assign(require("vendor/majiang-core/lib/xiangting.js"),
                           require("vendor/majiang-core/lib/hule.js"))
}



},
"vendor/majiang-core/lib/rule.js":function(module,exports,require){
/*
 *  Majinng.rule
 */
"use strict";

module.exports = function(param = {}) {

    let rule = {
        /* 点数関連 */
        '配給原点': 25000,
        '順位点':   ['20.0','10.0','-10.0','-20.0'],
        '連風牌は2符': false,

        /* 赤牌有無/クイタンなど */
        '赤牌':         { m: 1, p: 1, s: 1 },
        'クイタンあり': true,
        '喰い替え許可レベル': 0,
            // 0: 喰い替えなし, 1: スジ喰い替えあり,  2: 現物喰い替えもあり

        /* 局数関連 */
        '場数':             2,
            // 0: 一局戦, 1: 東風戦, 2： 東南戦, 4: 一荘戦
        '途中流局あり':     true,
        '流し満貫あり':     true,
        'ノーテン宣言あり': false,
        'ノーテン罰あり':   true,
        '最大同時和了数': 2,
            // 1: 頭ハネ, 2: ダブロンあり, 3: トリロンあり
        '連荘方式':         2,
            // 0: 連荘なし, 1: 和了連荘, 2: テンパイ連荘, 3: ノーテン連荘
        'トビ終了あり':     true,
        'オーラス止めあり': true,
        '延長戦方式':       1,
            // 0: 延長戦なし, 1: サドンデス, 2: 連荘優先サドンデス, 3: 4局固定

        /* リーチ/ドラ関連 */
        '一発あり':         true,
        '裏ドラあり':       true,
        'カンドラあり':     true,
        'カン裏あり':       true,
        'カンドラ後乗せ':   true,
        'ツモ番なしリーチあり':   false,
        'リーチ後暗槓許可レベル': 2,
            // 0: 暗槓不可, 1: 牌姿の変わる暗槓不可, 2： 待ちの変わる暗槓不可

        /* 役満関連 */
        '役満の複合あり':   true,
        'ダブル役満あり':   true,
        '数え役満あり':     true,
        '役満パオあり':     true,
        '切り上げ満貫あり': false,
    };

    for (let key of Object.keys(param)) {
        rule[key] = param[key];
    }

    return rule;
}



},
"vendor/majiang-core/lib/shoupai.js":function(module,exports,require){
/*
 *  Majiang.Shoupai
 */
"use strict";

module.exports = class Shoupai {

    static normal_pai(p) {
        return p[0] === 'z' ? p.replace(/[089A-C]/g, n=>({0:'5',8:'6',9:'4',A:'5',B:'5',C:'5'}[n])) : p.replace(/[0A-G]/g,n=>({D:'3',E:'3',F:'7',G:'7'}[n]||'5'));
    }

    static valid_pai(p) {
        if (p.match(/^(?:[mps][0-9A-G]|z[0-9A-C])_?\*?[\+\=\-]?$/)) return p;
    }

    static valid_mianzi(m) {

        if (m[0] === 'z') {
            const h = Shoupai.normal_pai(m);
            if (/^z([1-7])\1\1[+=-]\1?$/.test(h) || /^z([1-7])\1\1\1[+=-]?$/.test(h)) return m;
            return;
        }
        let h = m.replace(/0/g,'5');
        if (h.match(/^[mpsz]([0-9A-G])\1\1[\+\=\-]\1?$/)) {
            return m.replace(/([mpsz])05/,'$1'+'50');
        }
        else if (h.match(/^[mpsz]([0-9A-G])\1\1\1[\+\=\-]?$/)) {
            return m[0]+m.match(/[0-9A-G](?![\+\=\-])/g).sort().reverse().join('')
                       +(m.match(/[0-9A-G][\+\=\-]$/)||[''])[0];
        }
        else if (h.match(/^[mps][0-9A-G]+\-[0-9A-G]*$/)) {
            let hongpai = m.match(/0/);
            let nn = h.match(/[0-9A-G]/g).sort();
            if (nn.length != 3)                               return;
            if (+nn[0] + 1 != +nn[1] || +nn[1] + 1 != +nn[2]) return;
            h = h[0]+h.match(/[0-9A-G][\+\=\-]?/g).sort().join('');
            return hongpai ? h.replace(/5/,'0') : h;
        }
    }

    constructor(qipai = [], allowExtraSevens = false) {
        this._allowExtraSevens=allowExtraSevens===true;

        this._bingpai = {
            _:  0,
            m: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            p: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            s: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
            z: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        };
        this._fulou = [];
        this._zimo  = null;
        this._lizhi = false;

        for (let p of qipai) {
            if (p == '_') {
                this._bingpai._++;
                continue;
            }
            if (! (p = Shoupai.valid_pai(p)))       throw new Error(p);
            let s = p[0], n = ({A:10,B:11,C:12,D:13,E:14,F:15,G:16}[p[1]]??+p[1]);
            const base = +Shoupai.normal_pai(s+(({10:'A',11:'B',12:'C',13:'D',14:'E',15:'F',16:'G'}[n]??n)))[1];
            if (this._bingpai[s][base] >= (this._allowExtraSevens&&s!=='z'&&base===7?8:4)) throw new Error([this,p]);
            this._bingpai[s][n]++;
            if (base !== n) this._bingpai[s][base]++;
        }
    }

    static fromString(paistr = '', allowExtraSevens = false) {

        let fulou   = paistr.split(',');
        let bingpai = fulou.shift();

        let qipai = bingpai.match(/^_*/)[0].match(/_/g) || [];
        for (let suitstr of bingpai.match(/[mpsz][0-9A-G]+_*/g) || []) {
            let s = suitstr[0];
            for (let n of suitstr.match(/[0-9A-G]/g)) {
                if (s == 'z' && (n < 0 || 9 < n)) continue;
                qipai.push(s+n);
            }
            qipai = qipai.concat(suitstr.match(/_/g)||[]);
        }
        qipai = qipai.slice(0, 14 - fulou.filter(x=>x).length * 3);
        let zimo = qipai.length + fulou.length * 3 == 14 && qipai.slice(-1)[0];
        const shoupai = new Shoupai(qipai,allowExtraSevens);

        let last;
        for (let m of fulou) {
            if (! m) { shoupai._zimo = last; break }
            m = Shoupai.valid_mianzi(m);
            if (m) {
                shoupai._fulou.push(m);
                last = m;
            }
        }

        shoupai._zimo  = shoupai._zimo || zimo || null;
        shoupai._lizhi = bingpai.slice(-1) == '*';

        return shoupai;
    }

    toString() {

        let paistr = '';

        for (let s of ['m','p','s','z']) {
            let suitstr = s;
            let bingpai = this._bingpai[s];
            for (let n=1;n<=(s==='z'?7:9);n++) {
                const markers = s==='z'?({4:[9],5:[0,10,11,12],6:[8]}[n]||[]):({3:[13,14],5:[0,10,11,12],7:[15,16]}[n]||[]);
                let total=bingpai[n], special=0;
                for(const marker of markers){const ch=({10:'A',11:'B',12:'C',13:'D',14:'E',15:'F',16:'G'}[marker]??String(marker));let count=bingpai[marker]||0;if(this._zimo===s+ch){total--;count--;}special+=count;suitstr+=ch.repeat(Math.max(0,count));}
                if(this._zimo===s+n)total--;
                suitstr+=String(n).repeat(Math.max(0,total-special));
            }
            if (suitstr.length > 1) paistr += suitstr;
        }
        paistr += '_'.repeat(this._bingpai._ + (this._zimo == '_' ? -1 : 0));
        if (this._zimo && this._zimo.length <= 2) paistr += this._zimo;
        if (this._lizhi)                          paistr += '*';

        for (let m of this._fulou) {
            paistr += ',' + m;
        }
        if (this._zimo && this._zimo.length > 2) paistr += ',';

        return paistr;
    }

    clone() {

        const shoupai = new Shoupai();

        shoupai._bingpai = {
            _: this._bingpai._,
            m: this._bingpai.m.concat(),
            p: this._bingpai.p.concat(),
            s: this._bingpai.s.concat(),
            z: this._bingpai.z.concat(),
        };
        shoupai._fulou = this._fulou.concat();
        shoupai._zimo  = this._zimo;
        shoupai._lizhi = this._lizhi;
        shoupai._allowExtraSevens=this._allowExtraSevens;

        return shoupai;
    }

    fromString(paistr) {
        const shoupai = Shoupai.fromString(paistr);
        this._bingpai = {
            _: shoupai._bingpai._,
            m: shoupai._bingpai.m.concat(),
            p: shoupai._bingpai.p.concat(),
            s: shoupai._bingpai.s.concat(),
            z: shoupai._bingpai.z.concat(),
        };
        this._fulou = shoupai._fulou.concat();
        this._zimo  = shoupai._zimo;
        this._lizhi = shoupai._lizhi;

        return this;
    }

    decrease(s, n) {
        let bingpai = this._bingpai[s]; n = ({A:10,B:11,C:12,D:13,E:14,F:15,G:16}[n]??+n);
        const base = +Shoupai.normal_pai(s+(({10:'A',11:'B',12:'C',13:'D',14:'E',15:'F',16:'G'}[n]??n)))[1];
        const marker = s==='z' ? ({4:9,5:0,6:8}[base]) : base===5 ? 0 : undefined;
        const available = n===base ? bingpai[base]-(marker===undefined?0:bingpai[marker])-(base===5?bingpai[10]+(bingpai[11]||0)+(bingpai[12]||0):base===3?(bingpai[13]||0)+(bingpai[14]||0):base===7?(bingpai[15]||0)+(bingpai[16]||0):0) : bingpai[n];
        if (!available) {
            if (!this._bingpai._) throw new Error([this,s+n]);
            this._bingpai._--;
        } else {
            bingpai[n]--;
            if (base!==n) bingpai[base]--;
        }
    }

    zimo(p, check = true) {
        if (check && this._zimo)                    throw new Error([this, p]);
        if (p == '_') {
            this._bingpai._++;
            this._zimo = p;
        }
        else {
            if (! Shoupai.valid_pai(p))             throw new Error(p);
            let s = p[0], n = ({A:10,B:11,C:12,D:13,E:14,F:15,G:16}[p[1]]??+p[1]);
            let bingpai = this._bingpai[s];
            const base = +Shoupai.normal_pai(s+(({10:'A',11:'B',12:'C',13:'D',14:'E',15:'F',16:'G'}[n]??n)))[1];
            if (bingpai[base] >= (this._allowExtraSevens&&s!=='z'&&base===7?8:4)) throw new Error([this,p]);
            bingpai[n]++;
            if (base !== n) bingpai[base]++;
            this._zimo = s+(({10:'A',11:'B',12:'C',13:'D',14:'E',15:'F',16:'G'}[n]??n));
        }
        return this;
    }

    dapai(p, check = true) {
        if (check && ! this._zimo)                  throw new Error([this, p]);
        if (! Shoupai.valid_pai(p))                 throw new Error(p);
        let s = p[0], n = ({A:10,B:11,C:12,D:13,E:14,F:15,G:16}[p[1]]??+p[1]);
        this.decrease(s, p[1]);
        this._zimo = null;
        if (p.slice(-1) == '*') this._lizhi = true;
        return this;
    }

    fulou(m, check = true) {
        if (check && this._zimo)                    throw new Error([this, m]);
        if (m != Shoupai.valid_mianzi(m))           throw new Error(m);
        if (m.match(/[0-9A-G]{4}$/))                      throw new Error([this, m]);
        if (m.match(/[0-9A-G]{3}[\+\=\-][0-9A-G]$/))            throw new Error([this, m]);
        let s = m[0];
        for (let n of m.match(/[0-9A-G](?![\+\=\-])/g)) {
            this.decrease(s, n);
        }
        this._fulou.push(m);
        if (! m.match(/[0-9A-G]{4}/)) this._zimo = m;
        return this;
    }

    gang(m, check = true) {
        if (check && ! this._zimo)                  throw new Error([this, m]);
        if (check && this._zimo.length > 2)         throw new Error([this, m]);
        if (m != Shoupai.valid_mianzi(m))           throw new Error(m);
        let s = m[0];
        if (m.match(/[0-9A-G]{4}$/)) {
            for (let n of m.match(/[0-9A-G]/g)) {
                this.decrease(s, n);
            }
            this._fulou.push(m);
        }
        else if (m.match(/[0-9A-G]{3}[\+\=\-][0-9A-G]$/)) {
            let m1 = m.slice(0,5);
            let i = this._fulou.findIndex(m2 => m1 == m2);
            if (i < 0)                              throw new Error([this, m]);
            this._fulou[i] = m;
            this.decrease(s, m.slice(-1));
        }
        else                                        throw new Error([this, m]);
        this._zimo = null;
        return this;
    }

    get menqian() {
        return this._fulou.filter(m=>m.match(/[\+\=\-]/)).length == 0;
    }

    get lizhi() { return this._lizhi }

    get_dapai(check = true) {

        if (! this._zimo) return null;

        let deny = {};
        if (check && this._zimo.length > 2) {
            let m = this._zimo;
            let s = m[0];
            let n = + m.match(/[0-9A-G](?=[\+\=\-])/) || 5;
            deny[s+n] = true;
            if (! m.replace(/0/,'5').match(/^[mpsz]([0-9A-G])\1\1/)) {
                if (n < 7 && m.match(/^[mps][0-9A-G]\-[0-9A-G][0-9A-G]$/)) deny[s+(n+3)] = true;
                if (3 < n && m.match(/^[mps][0-9A-G][0-9A-G][0-9A-G]\-$/)) deny[s+(n-3)] = true;
            }
        }

        let dapai = [];
        if (! this._lizhi) {
            for (let s of ['m','p','s','z']) {
                let bingpai = this._bingpai[s];
                for (let n = 1; n <= (s==='z'?7:9); n++) {
                    if (bingpai[n] == 0)  continue;
                    if (deny[s+n])        continue;
                    if (s+n == this._zimo && bingpai[n] == 1) continue;
                    if (s==='z' && [4,5,6].includes(n)) {
                        const marker={4:9,5:0,6:8}[n];
                        if (bingpai[marker]>0 && (this._zimo!==s+marker || bingpai[marker]>1)) dapai.push(s+marker);
                        if (bingpai[n]>bingpai[marker]) dapai.push(s+n);
                    }
                    else if (n != 5) dapai.push(s+n);
                    else {
                        if (bingpai[0] > 0
                            && s+0 != this._zimo || bingpai[0] > 1)
                                                     dapai.push(s+0);
                        if (bingpai[0] < bingpai[5]) dapai.push(s+n);
                    }
                }
            }
        }
        if (this._zimo.length == 2) dapai.push(this._zimo + '_');
        return dapai;
    }

    get_chi_mianzi(p, check = true) {

        if (this._zimo) return null;
        if (! Shoupai.valid_pai(p))                     throw new Error(p);

        let mianzi = [];
        let s = p[0], n = + p[1] || 5, d = p.match(/[\+\=\-]$/);
        if (! d)                                        throw new Error(p);
        if (s == 'z' || d != '-') return mianzi;
        if (this._lizhi) return mianzi;

        let bingpai = this._bingpai[s];
        if (3 <= n && bingpai[n-2] > 0 && bingpai[n-1] > 0) {
            if (! check
                || (3 < n ? bingpai[n-3] : 0) + bingpai[n]
                        < 14 - (this._fulou.length + 1) * 3)
            {
                if (n-2 == 5 && bingpai[0] > 0) mianzi.push(s+'067-');
                if (n-1 == 5 && bingpai[0] > 0) mianzi.push(s+'406-');
                if (n-2 != 5 && n-1 != 5 || bingpai[0] < bingpai[5])
                                            mianzi.push(s+(n-2)+(n-1)+(p[1]+d));
            }
        }
        if (2 <= n && n <= 8 && bingpai[n-1] > 0 && bingpai[n+1] > 0) {
            if (! check || bingpai[n] < 14 - (this._fulou.length + 1) * 3) {
                if (n-1 == 5 && bingpai[0] > 0) mianzi.push(s+'06-7');
                if (n+1 == 5 && bingpai[0] > 0) mianzi.push(s+'34-0');
                if (n-1 != 5 && n+1 != 5 || bingpai[0] < bingpai[5])
                                            mianzi.push(s+(n-1)+(p[1]+d)+(n+1));
            }
        }
        if (n <= 7 && bingpai[n+1] > 0 && bingpai[n+2] > 0) {
            if (! check
                ||  bingpai[n] + (n < 7 ? bingpai[n+3] : 0)
                        < 14 - (this._fulou.length + 1) * 3)
            {
                if (n+1 == 5 && bingpai[0] > 0) mianzi.push(s+'4-06');
                if (n+2 == 5 && bingpai[0] > 0) mianzi.push(s+'3-40');
                if (n+1 != 5 && n+2 != 5 || bingpai[0] < bingpai[5])
                                            mianzi.push(s+(p[1]+d)+(n+1)+(n+2));
            }
        }
        return mianzi;
    }

    get_peng_mianzi(p) {

        if (this._zimo) return null;
        if (! Shoupai.valid_pai(p))                     throw new Error(p);

        let mianzi = [];
        let s = p[0], n = + p[1] || 5, d = p.match(/[\+\=\-]$/);
        if (! d)                                        throw new Error(p);
        if (this._lizhi) return mianzi;

        if(s==='z') {
            const base=+Shoupai.normal_pai(p)[1], marker={4:9,5:0,6:8}[base], b=this._bingpai.z;
            const special=marker===undefined?0:b[marker], normal=b[base]-special;
            for(let k=0;k<=2;k++) if(k<=special && 2-k<=normal)
                mianzi.push('z'+String(base).repeat(2-k)+String(marker).repeat(k)+p[1]+d);
            return mianzi;
        }

        let bingpai = this._bingpai[s];
        if (bingpai[n] >= 2) {
            if (n == 5 && bingpai[0] >= 2)  mianzi.push(s+'00'+p[1]+d);
            if (n == 5 && bingpai[0] >= 1 && bingpai[5] - bingpai[0] >=1)
                                            mianzi.push(s+'50'+p[1]+d);
            if (n != 5 || bingpai[5] - bingpai[0] >=2)
                                            mianzi.push(s+n+n+p[1]+d);
        }
        return mianzi;
    }

    get_gang_mianzi(p) {

        let mianzi = [];
        const honorGang=(base,called)=>{
            const b=this._bingpai.z, marker={4:9,5:0,6:8}[base], special=marker===undefined?0:b[marker];
            return 'z'+String(base).repeat(b[base]-special)+String(marker).repeat(special)+(called||'');
        };
        if(p && p[0]==='z') {
            if(this._zimo)return null;
            if(this._lizhi)return [];
            const base=+Shoupai.normal_pai(p)[1];
            return this._bingpai.z[base]===3 ? [honorGang(base,p.slice(1))] : [];
        }

        if (p) {
            if (this._zimo) return null;
            if (! Shoupai.valid_pai(p))                 throw new Error(p);

            let s = p[0], n = + p[1] || 5, d = p.match(/[\+\=\-]$/);
            if (! d)                                    throw new Error(p);
            if (this._lizhi) return mianzi;

            let bingpai = this._bingpai[s];
            if (bingpai[n] == 3) {
                if (n == 5) mianzi = [ s + '5'.repeat(3 - bingpai[0])
                                         + '0'.repeat(bingpai[0]) + p[1]+d ];
                else        mianzi = [ s+n+n+n+n+d ];
            }
        }
        else {
            if (! this._zimo) return null;
            if (this._zimo.length > 2) return null;
            let p = Shoupai.normal_pai(this._zimo);

            for (let s of ['m','p','s','z']) {
                let bingpai = this._bingpai[s];
                for (let n = 1; n <= (s==='z'?7:9); n++) {
                    if (bingpai[n] == 0) continue;
                    if(s==='z') {
                        if(bingpai[n]===4 && (!this._lizhi || p==='z'+n)) mianzi.push(honorGang(n));
                        if(!this._lizhi) for(const m of this._fulou) if(Shoupai.normal_pai(m).slice(0,4)==='z'+String(n).repeat(3)) {
                            const marker={4:9,5:0,6:8}[n], special=marker===undefined?0:bingpai[marker];
                            if(bingpai[n]>special)mianzi.push(m+n);
                            if(special)mianzi.push(m+marker);
                        }
                        continue;
                    }
                    if (bingpai[n] == 4) {
                        if (this._lizhi && s+n != p) continue;
                        if (n == 5) mianzi.push(s + '5'.repeat(4 - bingpai[0])
                                                  + '0'.repeat(bingpai[0]));
                        else        mianzi.push(s+n+n+n+n);
                    }
                    else {
                        if (this._lizhi) continue;
                        for (let m of this._fulou) {
                            if (m.replace(/0/g,'5').slice(0,4) == s+n+n+n) {
                                if (n == 5 && bingpai[0] > 0) mianzi.push(m+0);
                                else                          mianzi.push(m+n);
                            }
                        }
                    }
                }
            }
        }
        return mianzi;
    }
}



},
"vendor/majiang-core/lib/shan.js":function(module,exports,require){
/*
 *  Majiang.Shan
 */
"use strict";

const Majiang = { Shoupai: require("vendor/majiang-core/lib/shoupai.js") };

module.exports = class Shan {

    static zhenbaopai(p) {
        if (! Majiang.Shoupai.valid_pai(p)) throw new Error(p);
        let s = p[0], n = + p[1] || 5;
        return s == 'z' ? (n < 5  ? s + (n % 4 + 1) : s + ((n - 4) % 3 + 5))
                        : s + (n % 9 + 1);
    }

    constructor(rule) {

        this._rule = rule;
        let hongpai = rule['赤牌'];

        let pai = [];
        if(rule.gemTiles) {
            for(const s of ['m','p','s','z'])for(let n=1;n<=(s==='z'?7:9);n++)for(let i=0;i<4;i++)pai.push(s+n);
            for(const [token,g] of Object.entries(rule.gemTiles)) {
                const i=pai.indexOf(g.base);if(i<0)throw Error('Invalid Jewel wall');pai[i]=token;
            }
        } else {
            for (let s of ['m','p','s','z']) for(let n=1;n<=(s==='z'?7:9);n++)for(let i=0;i<4;i++)pai.push(n===5&&i<(hongpai[s]||0)?s+0:s+n);
        }

        this._pai = [];
        while (pai.length) {
            this._pai.push(pai.splice(Math.random()*pai.length, 1)[0]);
        }

        this._noDeadWall=rule.customFour?.noDeadWall===true;this._reserve=this._noDeadWall?0:14;this.flowers=[[],[],[],[]];this._seat=0;
        // Add flowers only on the playable wall side and keep a normal tile
        // at its very end, so extracting a flower always has a replacement.
        for(let n=1;n<=4;n++)for(let i=0;i<(rule.customFour?.flowerCopies||0);i++){const low=this._reserve+1,index=low+Math.floor(Math.random()*(this._pai.length-low+1));this._pai.splice(index,0,'f'+n);}
        this._baopai     = this._noDeadWall?[]:[this._pai[4]];
        this._fubaopai   = !this._noDeadWall&&rule['裏ドラあり'] ? [this._pai[9]] : null;
        this._weikaigang = false;
        this._closed     = false;
    }

    setSeat(seat){this._seat=seat;}
    zimo() {
        if (this._closed)     throw new Error(this);
        if (this.paishu == 0) throw new Error(this);
        if (this._weikaigang) throw new Error(this);
        let tile=this._pai.pop();while(tile?.[0]==='f'){this.flowers[this._seat].push(tile);tile=this._pai.pop();}return tile;
    }

    gangzimo() {
        if (this._closed)             throw new Error(this);
        if (this.paishu == 0)         throw new Error(this);
        if (this._weikaigang)         throw new Error(this);
        if(this._noDeadWall)return this.zimo();
        if (this._baopai.length == 5) throw new Error(this);
        this._weikaigang = this._rule['カンドラあり'];
        if (! this._weikaigang) this._baopai.push('');
        const tile=this._pai.shift();
        while(this._pai[this._reserve-1]?.[0]==='f'){const flower=this._pai.splice(this._reserve-1,1)[0];this._pai.push(flower);}
        return tile;
    }

    kaigang() {
        if (this._closed)                 throw new Error(this);
        if (! this._weikaigang)           throw new Error(this);
        this._baopai.push(this._pai[4]);
        if (this._fubaopai && this._rule['カン裏あり'])
            this._fubaopai.push(this._pai[9]);
        this._weikaigang = false;
        return this;
    }

    close() { this._closed = true; return this }

    get paishu() { return this._pai.slice(this._reserve).filter(t=>t[0]!=='f').length }

    get baopai() { return this._baopai.filter(x=>x) }

    get fubaopai() {
        return ! this._closed ? null
             : this._fubaopai ? this._fubaopai.concat()
             :                  null;
    }
}



},
"vendor/majiang-core/lib/he.js":function(module,exports,require){
/*
 *  Majiang.He
 */
"use strict";

const Majiang = { Shoupai: require("vendor/majiang-core/lib/shoupai.js") };

module.exports = class He {

    constructor() {
        this._pai  = [];
        this._find = {};
    }

    dapai(p) {
        if (! Majiang.Shoupai.valid_pai(p))         throw new Error(p);
        this._pai.push(p.replace(/[\+\=\-]$/,''));
        this._find[Majiang.Shoupai.normal_pai(p).slice(0,2)] = true;
        return this;
    }

    fulou(m) {
        if (! Majiang.Shoupai.valid_mianzi(m))      throw new Error(m);
        let p = m[0] + m.match(/[0-9A-G](?=[\+\=\-])/), d = m.match(/[\+\=\-]/);
        if (! d)                                    throw new Error(m);
        if (this._pai[this._pai.length - 1].slice(0,2) != p)
                                                    throw new Error(m);
        this._pai[this._pai.length - 1] += d;
        return this;
    }

    find(p) {
        return this._find[Majiang.Shoupai.normal_pai(p).slice(0,2)];
    }
}



},
"vendor/majiang-core/lib/board.js":function(module,exports,require){
/*
 *  Majiang.Board
 */
"use strict";

const Majiang = {
    Shoupai: require("vendor/majiang-core/lib/shoupai.js"),
    He:      require("vendor/majiang-core/lib/he.js")
};

class Shan {
    constructor(baopai) {
        this.paishu = 136 - 13 * 4 - 14;
        this.baopai = [].concat(baopai||[]);
        this.fubaopai;
    }
    zimo(p)         { this.paishu--; return p || '_' }
    kaigang(baopai) { this.baopai.push(baopai);      }
}

module.exports = class Board {

    constructor(kaiju) {
        if (kaiju) this.kaiju(kaiju);
    }

    kaiju(kaiju) {

        this.title  = kaiju.title;
        this.player = kaiju.player;
        this.qijia  = kaiju.qijia;

        this.zhuangfeng = 0;
        this.jushu      = 0;
        this.changbang  = 0;
        this.lizhibang  = 0;
        this.defen      = [];
        this.shan       = null;
        this.flowers=null;this.homeRun=null;
        this.shoupai    = [];
        this.he         = [];
        this.player_id  = [0,1,2,3];
        this.lunban     = -1;

        this._lizhi;
        this._fenpei;
        this._lianzhuang;
        this._changbang;
        this._lizhibang;
    }

    menfeng(id) {
        return (id + 4 - this.qijia + 4 - this.jushu) % 4;
    }

    qipai(qipai) {
        this.zhuangfeng = qipai.zhuangfeng;
        this.jushu      = qipai.jushu;
        this.changbang  = qipai.changbang;
        this.lizhibang  = qipai.lizhibang;
        this.shan       = new Shan(qipai.baopai);
        if(Number.isInteger(qipai.remaining))this.shan.paishu=qipai.remaining;
        this.flowers=qipai.flowers||null;this.homeRun=qipai.homeRun||null;
        for (let l = 0; l < 4; l++) {
            let paistr = qipai.shoupai[l] || '_'.repeat(13);
            this.shoupai[l] = Majiang.Shoupai.fromString(paistr);
            this.he[l]      = new Majiang.He();
            this.player_id[l] = (this.qijia + this.jushu + l) % 4;
            this.defen[this.player_id[l]] = qipai.defen[l];
        }
        this.lunban     = -1;

        this._lizhi     = false;
        this._fenpei    = null;
        this._changbang = qipai.changbang;
        this._lizhibang = qipai.lizhibang;
    }

    lizhi() {
        if (this._lizhi) {
            const cost=this._riichiCost||1000;
            this.defen[this.player_id[this.lunban]] -= cost;
            this.lizhibang+=cost/1000;
            this._lizhi = false;
        }
    }

    zimo(zimo) {
        this.lizhi();
        this.lunban = zimo.l;
        this.shoupai[zimo.l].zimo(this.shan.zimo(zimo.p), false);
        if(Number.isInteger(zimo.remaining))this.shan.paishu=zimo.remaining;
        if(zimo.flowers)this.flowers=zimo.flowers;
    }

    dapai(dapai) {
        this.lunban = dapai.l;
        this.shoupai[dapai.l].dapai(dapai.p, false);
        this.he[dapai.l].dapai(dapai.p);
        this._lizhi = dapai.p.slice(-1) == '*';
        this._riichiCost=dapai.riichiCost||1000;
    }

    fulou(fulou) {
        this.lizhi();
        this.he[this.lunban].fulou(fulou.m);
        this.lunban = fulou.l;
        this.shoupai[fulou.l].fulou(fulou.m, false);
    }

    gang(gang) {
        this.lunban = gang.l;
        this.shoupai[gang.l].gang(gang.m, false);
    }

    kaigang(kaigang) {
        this.shan.kaigang(kaigang.baopai);
    }

    hule(hule) {
        if(hule.homeRun)this.homeRun=hule.homeRun;
        let shoupai = this.shoupai[hule.l];
        shoupai.fromString(hule.shoupai);
        if (hule.baojia != null) shoupai.dapai(shoupai.get_dapai().pop());
        if (this._fenpei) {
            this.changbang = 0;
            this.lizhibang = 0;
            for (let l = 0; l < 4; l++) {
                this.defen[this.player_id[l]] += this._fenpei[l];
            }
        }
        this.shan.fubaopai = hule.fubaopai;
        this._fenpei = hule.fenpei;
        this._lizhibang = 0;
        if (hule.l == 0) this._lianzhuang = true;
    }

    pingju(pingju) {
        if (! pingju.name.match(/^三家和/)) this.lizhi();
        for (let l = 0; l < 4; l++) {
            if (pingju.shoupai[l])
                this.shoupai[l].fromString(pingju.shoupai[l]);
        }
        this._fenpei = pingju.fenpei;
        this._lizhibang = this.lizhibang;
        this._lianzhuang = true;
    }

    last() {
        if (! this._fenpei) return;
        this.changbang = this._lianzhuang ? this._changbang + 1 : 0;
        this.lizhibang = this._lizhibang;
        for (let l = 0; l < 4; l++) {
            this.defen[this.player_id[l]] += this._fenpei[l];
        }
    }

    jieju(paipu) {
        for (let id = 0; id < 4; id++) {
            this.defen[id] = paipu.defen[id];
        }
        this.lunban = -1;
    }
}



},
"vendor/majiang-core/lib/game.js":function(module,exports,require){
/*
 *  Majiang.Game
 */
"use strict";

const Jewel = require("offline/jewels.js");
const Majiang = {
    rule:    require("vendor/majiang-core/lib/rule.js"),
    Shoupai: require("vendor/majiang-core/lib/shoupai.js"),
    Shan:    require("vendor/majiang-core/lib/shan.js"),
    He:      require("vendor/majiang-core/lib/he.js"),
    Util:    Object.assign(require("vendor/majiang-core/lib/xiangting.js"),
                           require("vendor/majiang-core/lib/hule.js"))
};

module.exports = class Game {

    constructor(players, callback, rule, title) {

        this._players  = players;
        this._callback = callback || (()=>{});
        this._rule     = rule || Majiang.rule();

        this._model = {
            title:      title || '電脳麻将\n' + new Date().toLocaleString(),
            player:     ['私','下家','対面','上家'],
            qijia:      0,
            zhuangfeng: 0,
            jushu:      0,
            changbang:  0,
            lizhibang:  0,
            defen:      [0,0,0,0].map(x=>this._rule['配給原点']),
            shan:       null,
            shoupai:    [],
            he:         [],
            player_id:  [ 0, 1, 2, 3 ]
        };

        this._view;

        this._status;
        this._reply = [];

        this._sync  = false;
        this._stop  = null;
        this._dwell = 0;
        this._wait  = 0;
        this._timeout_id;

        this._handler;
        this._speed = 3;
    }

    get model()      { return this._model  }
    set view(view)   { this._view = view   }
    get view()       { return this._view   }
    set dwell(ms)    { this._dwell = ms    }
    set wait(wait)   { this._wait = wait   }

    set handler(callback) { this._handler = callback }

    get speed()      { return this._speed  }
    set speed(speed) {
        this._speed = speed;
        this.dwell = speed * 200;
    }

    add_paipu(paipu) {
        this._paipu.log[this._paipu.log.length - 1].push(paipu);
    }

    delay(callback, timeout) {

        if (this._sync) return callback();

        timeout = this._dwell == 0 ? 0
                : timeout == null  ? Math.max(500, this._dwell)
                :                    timeout;
        setTimeout(callback, timeout);
    }

    say(name, l) {
        if (this._view) this._view.say(name, l);
    }

    stop(callback = ()=>{}) {
        this._stop = callback;
    }

    start() {
        if (this._timeout_id) return;
        this._stop = null;
        this._timeout_id = setTimeout(()=>this.next(), 0);
    }

    notify_players(type, msg) {

        for (let l = 0; l < 4; l++) {
            let id = this._model.player_id[l];
            if (this._sync)
                    this._players[id].action(msg[l]);
            else    setTimeout(()=>{
                        this._players[id].action(msg[l]);
                    }, 0);
        }
    }

    call_players(type, msg, timeout) {

        timeout = this._dwell == 0 ? 0
                : timeout == null  ? this._dwell
                :                    timeout;
        this._status = type;
        this._reply  = [];
        for (let l = 0; l < 4; l++) {
            let id = this._model.player_id[l];
            if (this._sync)
                    this._players[id].action(
                            msg[l], reply => this.reply(id, reply));
            else    setTimeout(()=>{
                        this._players[id].action(
                            msg[l], reply => this.reply(id, reply));
                    }, 0);
        }
        if (! this._sync)
                this._timeout_id = setTimeout(()=>this.next(), timeout);
    }

    reply(id, reply) {
        this._reply[id] = reply || {};
        if (this._sync) return;
        if (this._reply.filter(x=>x).length < 4) return;
        if (! this._timeout_id)
                this._timeout_id = setTimeout(()=>this.next(), 0);
    }

    next() {
        this._timeout_id = clearTimeout(this._timeout_id);
        if (this._reply.filter(x=>x).length < 4) return;
        if (this._stop) return this._stop();

        if      (this._status == 'kaiju')    this.reply_kaiju();
        else if (this._status == 'qipai')    this.reply_qipai();
        else if (this._status == 'zimo')     this.reply_zimo();
        else if (this._status == 'dapai')    this.reply_dapai();
        else if (this._status == 'fulou')    this.reply_fulou();
        else if (this._status == 'gang')     this.reply_gang();
        else if (this._status == 'gangzimo') this.reply_zimo();
        else if (this._status == 'hule')     this.reply_hule();
        else if (this._status == 'pingju')   this.reply_pingju();
        else                                 this._callback(this._paipu);
    }

    do_sync() {

        this._sync  = true;

        this.kaiju();

        for (;;) {
            if      (this._status == 'kaiju')    this.reply_kaiju();
            else if (this._status == 'qipai')    this.reply_qipai();
            else if (this._status == 'zimo')     this.reply_zimo();
            else if (this._status == 'dapai')    this.reply_dapai();
            else if (this._status == 'fulou')    this.reply_fulou();
            else if (this._status == 'gang')     this.reply_gang();
            else if (this._status == 'gangzimo') this.reply_zimo();
            else if (this._status == 'hule')     this.reply_hule();
            else if (this._status == 'pingju')   this.reply_pingju();
            else                                 break;
        }

        this._callback(this._paipu);

        return this;
    }

    kaiju(qijia) {

        this._model.qijia = qijia ?? Math.floor(Math.random() * 4);

        this._max_jushu = this._rule['場数'] == 0 ? 0
                        : this._rule['場数'] * 4 - 1;

        this._paipu = {
            title:  this._model.title,
            player: this._model.player,
            qijia:  this._model.qijia,
            log:    [],
            defen:  this._model.defen.concat(),
            point:  [],
            rank:   []
        };

        let msg = [];
        for (let id = 0; id < 4; id++) {
            msg[id] = JSON.parse(JSON.stringify({
                kaiju: {
                    id:     id,
                    rule:   this._rule,
                    title:  this._paipu.title,
                    player: this._paipu.player,
                    qijia:  this._paipu.qijia
                }
            }));
        }
        this.call_players('kaiju', msg, 0);

        if (this._view) this._view.kaiju();
    }

    qipai(shan) {

        let model = this._model;

        model.shan = shan || new Majiang.Shan(this._rule);
        for (let l = 0; l < 4; l++) {
            let qipai = [];
            model.shan.setSeat?.(l);
            for (let i = 0; i < 13; i++) {
                qipai.push(model.shan.zimo());
            }
            model.shoupai[l]   = new Majiang.Shoupai(qipai);
            model.he[l]        = new Majiang.He();
            model.player_id[l] = (model.qijia + model.jushu + l) % 4;
        }
        model.lunban = -1;

        this._diyizimo = true;
        this._fengpai  = this._rule['途中流局あり'];

        this._dapai = null;
        this._gang  = null;

        this._lizhi     = [ 0, 0, 0, 0 ];
        this._openRiichi = [false,false,false,false];
        this._yifa      = [ 0, 0, 0, 0 ];
        this._n_gang    = [ 0, 0, 0, 0 ];
        this._neng_rong = [ 1, 1, 1, 1 ];

        this._hule        = [];
        this._hule_option = null;
        this._no_game     = false;
        this._lianzhuang  = false;
        this._changbang   = model.changbang;
        this._fenpei      = null;

        this._paipu.defen = model.defen.concat();
        this._paipu.log.push([]);
        let paipu = {
            qipai: {
                zhuangfeng: model.zhuangfeng,
                jushu:      model.jushu,
                changbang:  model.changbang,
                lizhibang:  model.lizhibang,
                defen:      model.player_id.map(id => model.defen[id]),
                baopai:     model.shan.baopai[0],
                ...(this._rule.customFour?.flowerCopies||this._rule.customFour?.noDeadWall?{remaining:model.shan.paishu,flowers:model.shan.flowers?.map(f=>f.slice())||[[],[],[],[]]}:{}),
                shoupai:    model.shoupai.map(shoupai => shoupai.toString())
            }
        };
        this.add_paipu(paipu);

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
            for (let i = 0; i < 4; i++) {
                if (i != l) msg[l].qipai.shoupai[i] = '';
            }
        }
        this.call_players('qipai', msg);

        if (this._view) this._view.redraw();
    }

    zimo() {

        let model = this._model;

        model.lunban = (model.lunban + 1) % 4;

        model.shan.setSeat?.(model.lunban);
        let zimo = model.shan.zimo();
        model.shoupai[model.lunban].zimo(zimo);

        let paipu = { zimo: { l: model.lunban, p: zimo, ...(this._rule.customFour?.flowerCopies||this._rule.customFour?.noDeadWall?{remaining:model.shan.paishu,flowers:model.shan.flowers?.map(f=>f.slice())}: {}) } };
        this.add_paipu(paipu);

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
            if (l != model.lunban) msg[l].zimo.p = '';
        }
        this.call_players('zimo', msg);

        if (this._view) this._view.update(paipu);
    }

    dapai(dapai) {

        let model = this._model;

        this._yifa[model.lunban] = 0;

        if (! model.shoupai[model.lunban].lizhi)
                                    this._neng_rong[model.lunban] = true;

        model.shoupai[model.lunban].dapai(dapai);
        model.he[model.lunban].dapai(dapai);

        if (this._diyizimo) {
            if (! dapai.match(/^z[1234]/))  this._fengpai = false;
            if (this._dapai && this._dapai.slice(0,2) != dapai.slice(0,2))
                                            this._fengpai = false;
        }
        else                                this._fengpai = false;

        if (dapai.slice(-1) == '*') {
            const open=this._rule.openRiichi&&this._reply?.[model.player_id[model.lunban]]?.open&&(model.shoupai[model.lunban].menqian||Jewel.has(this._rule,model.shoupai[model.lunban],'turquoise'))&&model.defen[model.player_id[model.lunban]]>=(this._rule.openRiichiCost||2000);
            this._openRiichi[model.lunban]=!!open;
            this._lizhi[model.lunban] = open?(this._diyizimo?4:3):this._diyizimo?2:1;
            this._yifa[model.lunban]  = this._rule['一発あり'];
        }

        if (Majiang.Util.xiangting(model.shoupai[model.lunban]) == 0
            && Majiang.Util.tingpai(model.shoupai[model.lunban])
                            .find(p=>model.he[model.lunban].find(p)))
        {
            this._neng_rong[model.lunban] = false;
        }

        this._dapai = dapai;

        let paipu = { dapai: { l: model.lunban, p: dapai } };
        if(this._openRiichi?.[model.lunban]&&dapai.endsWith('*')){paipu.dapai.openRiichi=true;paipu.dapai.riichiCost=this._rule.openRiichiCost||2000;}
        this.add_paipu(paipu);

        if (this._gang) this.kaigang();

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
        }
        this.call_players('dapai', msg);

        if (this._view) this._view.update(paipu);
    }

    fulou(fulou) {

        let model = this._model;

        this._diyizimo = false;
        this._yifa     = [0,0,0,0];

        model.he[model.lunban].fulou(fulou);

        let d = fulou.match(/[\+\=\-]/);
        model.lunban = (model.lunban + '_-=+'.indexOf(d)) % 4;

        model.shoupai[model.lunban].fulou(fulou);

        if (fulou.match(/^[mpsz][0-9A-G]{4}/)) {
            this._gang = fulou;
            this._n_gang[model.lunban]++;
        }

        let paipu = { fulou: { l: model.lunban, m: fulou } };
        this.add_paipu(paipu);

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
        }
        this.call_players('fulou', msg);

        if (this._view) this._view.update(paipu);
    }

    gang(gang) {

        let model = this._model;

        model.shoupai[model.lunban].gang(gang);

        let paipu = { gang: { l: model.lunban, m: gang } };
        this.add_paipu(paipu);

        if (this._gang) this.kaigang();

        this._gang = gang;
        this._n_gang[model.lunban]++;

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
        }
        this.call_players('gang', msg);

        if (this._view) this._view.update(paipu);
    }

    gangzimo() {

        let model = this._model;

        this._diyizimo = false;
        this._yifa     = [0,0,0,0];

        model.shan.setSeat?.(model.lunban);
        let zimo = model.shan.gangzimo();
        // Reveal the new indicator before delivering or recording the rinshan draw.
        if (! this._rule['カンドラ後乗せ'] ||
            this._gang.match(/^[mpsz][0-9A-G]{4}$/)) this.kaigang();
        model.shoupai[model.lunban].zimo(zimo);

        let paipu = { gangzimo: { l: model.lunban, p: zimo, ...(this._rule.customFour?.flowerCopies||this._rule.customFour?.noDeadWall?{remaining:model.shan.paishu,flowers:model.shan.flowers?.map(f=>f.slice())}: {}) } };
        this.add_paipu(paipu);

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
            if (l != model.lunban) msg[l].gangzimo.p = '';
        }
        this.call_players('gangzimo', msg);

        if (this._view) this._view.update(paipu);
    }

    kaigang() {

        this._gang = null;

        if (! this._rule['カンドラあり']) return;

        let model = this._model;

        model.shan.kaigang();
        let baopai = model.shan.baopai.pop();

        let paipu = { kaigang: { baopai: baopai } };
        this.add_paipu(paipu);

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
        }
        this.notify_players('kaigang', msg);

        if (this._view) this._view.update(paipu);
    }

    hule() {

        let model = this._model;

        if (this._status != 'hule') {
            model.shan.close();
            this._hule_option = this._status == 'gang'     ? 'qianggang'
                              : this._status == 'gangzimo' ? 'lingshang'
                              :                              null;
        }

        let menfeng  = this._hule.length ? this._hule.shift() : model.lunban;
        let rongpai  = menfeng == model.lunban ? null
                     : (this._hule_option == 'qianggang'
                            ? this._gang[0] + this._gang.slice(-1)
                            : this._dapai.slice(0,2)
                       ) + '_+=-'[(4 + model.lunban - menfeng) % 4];
        let shoupai  = model.shoupai[menfeng].clone();
        let fubaopai = shoupai.lizhi ? model.shan.fubaopai : null;

        let param = {
            rule:           this._rule,
            jewelChoice:    this._reply[model.player_id[menfeng]]?.jewelChoice,
            flowerCount: this._rule.customFour?.flowerCopies?model.shan.flowers?.[menfeng]?.length||0:0,
            flowerTiles: this._rule.customFour?.flowerCopies?model.shan.flowers?.[menfeng]?.slice()||[]:[],
            openRon:        !!rongpai && !!this._openRiichi[menfeng] && (!model.shoupai[model.lunban].lizhi || !this._hule_option && this._dapai.endsWith('*')),
            zhuangfeng:     model.zhuangfeng,
            menfeng:        menfeng,
            hupai: {
                lizhi:      this._lizhi[menfeng],
                yifa:       this._yifa[menfeng],
                qianggang:  this._hule_option == 'qianggang',
                lingshang:  this._hule_option == 'lingshang',
                haidi:      model.shan.paishu > 0
                            || this._hule_option == 'lingshang' ? 0
                                : ! rongpai                     ? 1
                                :                                 2,
                tianhu:     ! (this._diyizimo && ! rongpai)     ? 0
                                : menfeng == 0                  ? 1
                                :                                 2
            },
            baopai:         model.shan.baopai,
            fubaopai:       fubaopai,
            jicun:          { changbang: model.changbang,
                              lizhibang: model.lizhibang }
        };
        let hule = Majiang.Util.hule(shoupai, rongpai, param);

        if (this._rule['連荘方式'] > 0 && menfeng == 0) this._lianzhuang = true;
        if (this._rule['場数'] == 0) this._lianzhuang = false;
        this._fenpei = hule.fenpei;

        let paipu = {
            hule: {
                l:          menfeng,
                ...(param.flowerCount?{flowerCount:param.flowerCount,flowers:model.shan.flowers[menfeng].slice()}:{}),
                shoupai:    rongpai ? shoupai.zimo(rongpai).toString()
                                    : shoupai.toString(),
                baojia:     rongpai ? model.lunban : null,
                fubaopai:   fubaopai,
                badOpen:    hule.badOpen,
                blackChips: hule.blackChips,
                carnelianChoice: hule.carnelianChoice,
                pocchiAs:   hule.pocchiAs,
                pocchi:     hule.pocchi,
                fu:         hule.fu,
                fanshu:     hule.fanshu,
                damanguan:  hule.damanguan,
                defen:      hule.defen,
                hupai:      hule.hupai,
                fenpei:     hule.fenpei
            }
        };
        for (let key of ['fu','fanshu','damanguan']) {
            if (! paipu.hule[key]) delete paipu.hule[key];
        }
        this.add_paipu(paipu);

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
        }
        this.call_players('hule', msg, this._wait);

        if (this._view) this._view.update(paipu);
    }

    pingju(name, shoupai = ['','','','']) {

        let model = this._model;

        let fenpei  = [0,0,0,0];

        if (! name) {

            let n_tingpai = 0;
            for (let l = 0; l < 4; l++) {
                if (this._rule['ノーテン宣言あり'] && ! shoupai[l]
                    && ! model.shoupai[l].lizhi) continue;
                if (! this._rule['ノーテン罰あり']
                    && (this._rule['連荘方式'] != 2 || l != 0)
                    && ! model.shoupai[l].lizhi)
                {
                    shoupai[l] = '';
                }
                else if (Majiang.Util.xiangting(model.shoupai[l]) == 0
                        && Majiang.Util.tingpai(model.shoupai[l]).length > 0)
                {
                    n_tingpai++;
                    shoupai[l] = model.shoupai[l].toString();
                    if (this._rule['連荘方式'] == 2 && l == 0)
                                                    this._lianzhuang = true;
                }
                else {
                    shoupai[l] = '';
                }
            }
            if (this._rule['流し満貫あり']) {
                for (let l = 0; l < 4; l++) {
                    let all_yaojiu = true;
                    for (let p of model.he[l]._pai) {
                        if (p.match(/[\+\=\-]$/)) { all_yaojiu = false; break }
                        if (p.match(/^z/))          continue;
                        if (p.match(/^[mps][19]/))  continue;
                        all_yaojiu = false; break;
                    }
                    if (all_yaojiu) {
                        name = '流し満貫';
                        for (let i = 0; i < 4; i++) {
                            fenpei[i] += l == 0 && i == l ? 12000
                                       : l == 0           ? -4000
                                       : l != 0 && i == l ?  8000
                                       : l != 0 && i == 0 ? -4000
                                       :                    -2000;
                        }
                    }
                }
            }
            if (! name) {
                name = '荒牌平局';
                if (this._rule['ノーテン罰あり']
                    && 0 < n_tingpai && n_tingpai < 4)
                {
                    for (let l = 0; l < 4; l++) {
                        fenpei[l] = shoupai[l] ?  3000 / n_tingpai
                                               : -3000 / (4 - n_tingpai);
                    }
                }
            }
            if (this._rule['連荘方式'] == 3) this._lianzhuang = true;
        }
        else {
            this._no_game    = true;
            this._lianzhuang = true;
        }

        if (this._rule['場数'] == 0) this._lianzhuang = true;

        this._fenpei = fenpei;

        let paipu = {
            pingju: { name: name, shoupai: shoupai, fenpei: fenpei }
        };
        this.add_paipu(paipu);

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
        }
        this.call_players('pingju', msg, this._wait);

        if (this._view) this._view.update(paipu);
    }

    last() {

        let model = this._model;

        model.lunban = -1;
        if (this._view) this._view.update();

        if (! this._lianzhuang) {
            model.jushu++;
            model.zhuangfeng += (model.jushu / 4)|0;
            model.jushu = model.jushu % 4;
        }

        let jieju = false;
        let guanjun = -1;
        const defen = model.defen;
        for (let i = 0; i < 4; i++) {
            let id = (model.qijia + i) % 4;
            if (defen[id] < 0 && this._rule['トビ終了あり'])    jieju = true;
            if (defen[id] >= 30000
                && (guanjun < 0 || defen[id] > defen[guanjun])) guanjun = id;
        }

        let sum_jushu = model.zhuangfeng * 4 + model.jushu;

        if      (15 < sum_jushu)                                jieju = true;
        else if ((this._rule['場数'] + 1) * 4 - 1 < sum_jushu)  jieju = true;
        else if (this._max_jushu < sum_jushu) {
            if      (this._rule['延長戦方式'] == 0)             jieju = true;
            else if (this._rule['場数'] == 0)                   jieju = true;
            else if (guanjun >= 0)                              jieju = true;
            else {
                this._max_jushu += this._rule['延長戦方式'] == 3 ? 4
                                 : this._rule['延長戦方式'] == 2 ? 1
                                 :                                 0;
            }
        }
        else if (this._max_jushu == sum_jushu) {
            if (this._rule['オーラス止めあり'] && guanjun == model.player_id[0]
                && this._lianzhuang && ! this._no_game)         jieju = true;
        }

        if (jieju)  this.delay(()=>this.jieju(), 0);
        else        this.delay(()=>this.qipai(), 0);
    }

    jieju() {

        let model = this._model;

        let paiming = [];
        const defen = model.defen;
        for (let i = 0; i < 4; i++) {
            let id = (model.qijia + i) % 4;
            for (let j = 0; j < 4; j++) {
                if (j == paiming.length || defen[id] > defen[paiming[j]]) {
                    paiming.splice(j, 0, id);
                    break;
                }
            }
        }
        defen[paiming[0]] += model.lizhibang * 1000;
        this._paipu.defen = defen;

        let rank = [0,0,0,0];
        for (let i = 0; i < 4; i++) {
            rank[paiming[i]] = i + 1;
        }
        this._paipu.rank = rank;

        const round = ! this._rule['順位点'].find(p=>p.match(/\.[0-9A-G]$/));
        let point = [0,0,0,0];
        for (let i = 1; i < 4; i++) {
            let id = paiming[i];
            point[id] = (defen[id] - 30000) / 1000
                      + + this._rule['順位点'][i];
            if (round) point[id] = Math.round(point[id]);
            point[paiming[0]] -= point[id];
        }
        this._paipu.point = point.map(p=> p.toFixed(round ? 0 : 1));

        let paipu = { jieju: this._paipu };

        let msg = [];
        for (let l = 0; l < 4; l++) {
            msg[l] = JSON.parse(JSON.stringify(paipu));
        }
        this.call_players('jieju', msg, this._wait);

        if (this._view) this._view.summary(this._paipu);

        if (this._handler) this._handler();
    }

    get_reply(l) {
        let model = this._model;
        return this._reply[model.player_id[l]];
    }

    reply_kaiju() { this.delay(()=>this.qipai(), 0) }

    reply_qipai() { this.delay(()=>this.zimo(), 0) }

    reply_zimo() {

        let model = this._model;

        let reply = this.get_reply(model.lunban);
        if (reply.daopai) {
            if (this.allow_pingju()) {
                let shoupai = ['','','',''];
                shoupai[model.lunban] = model.shoupai[model.lunban].toString();
                return this.delay(()=>this.pingju('九種九牌', shoupai), 0);
            }
        }
        else if (reply.hule) {
            if (this.allow_hule()) {
                this.say('zimo', model.lunban);
                return this.delay(()=>this.hule());
            }
        }
        else if (reply.gang) {
            if (this.get_gang_mianzi().find(m => m == reply.gang)) {
                this.say('gang', model.lunban);
                return this.delay(()=>this.gang(reply.gang));
            }
        }
        else if (reply.dapai) {
            let dapai = reply.dapai.replace(/\*$/,'');
            if (this.get_dapai().find(p => p == dapai)) {
                if (reply.dapai.slice(-1) == '*' && this.allow_lizhi(dapai)) {
                    this.say('lizhi', model.lunban);
                    return this.delay(()=>this.dapai(reply.dapai));
                }
                return this.delay(()=>this.dapai(dapai), 0);
            }
        }

        let p = this.get_dapai().pop();
        this.delay(()=>this.dapai(p), 0);
    }

    reply_dapai() {

        let model = this._model;

        for (let i = 1; i < 4; i++) {
            let l = (model.lunban + i) % 4;
            let reply = this.get_reply(l);
            if (reply.hule && this.allow_hule(l)) {
                if (this._rule['最大同時和了数'] == 1  && this._hule.length)
                                                                    continue;
                this.say('rong', l);
                this._hule.push(l);
            }
            else {
                let shoupai = model.shoupai[l].clone().zimo(this._dapai);
                if (Majiang.Util.xiangting(shoupai) == -1)
                                                this._neng_rong[l] = false;
            }
        }
        if (this._hule.length == 3 && this._rule['最大同時和了数'] == 2) {
            let shoupai = ['','','',''];
            for (let l of this._hule) {
                shoupai[l] = model.shoupai[l].toString();
            }
            return this.delay(()=>this.pingju('三家和', shoupai));
        }
        else if (this._hule.length) {
            return this.delay(()=>this.hule());
        }

        if (this._dapai.slice(-1) == '*') {
            const cost=this._openRiichi[model.lunban]?(this._rule.openRiichiCost||2000):1000;
            model.defen[model.player_id[model.lunban]] -= cost;
            model.lizhibang+=cost/1000;

            if (this._lizhi.filter(x=>x).length == 4
                && this._rule['途中流局あり'] && this._rule['四家立直流局あり'] !== false)
            {
                let shoupai = model.shoupai.map(s=>s.toString());
                return this.delay(()=>this.pingju('四家立直', shoupai));
            }
        }

        if (this._diyizimo && model.lunban == 3) {
            this._diyizimo = false;
            if (this._fengpai && this._rule['四風連打流局あり'] !== false) {
                return this.delay(()=>this.pingju('四風連打'), 0);
            }
        }

        if (this._n_gang.reduce((x, y)=> x + y) == 4) {
            if (Math.max(...this._n_gang) < 4 && this._rule['途中流局あり']) {
                return this.delay(()=>this.pingju('四開槓'), 0);
            }
        }

        if (! model.shan.paishu) {
            let shoupai = ['','','',''];
            for (let l = 0; l < 4; l++) {
                let reply = this.get_reply(l);
                if (reply.daopai) shoupai[l] = reply.daopai;
            }
            return this.delay(()=>this.pingju('', shoupai), 0);
        }

        for (let i = 1; i < 4; i++) {
            let l = (model.lunban + i) % 4;
            let reply = this.get_reply(l);
            if (reply.fulou) {
                let m = Majiang.Shoupai.normal_pai(reply.fulou);
                if (m.match(/^[mpsz]([0-9A-G])\1\1\1/)) {
                    if (this.get_gang_mianzi(l).find(m => m == reply.fulou)) {
                        this.say('gang', l);
                        return this.delay(()=>this.fulou(reply.fulou));
                    }
                }
                else if (m.match(/^[mpsz]([0-9A-G])\1\1/)) {
                    if (this.get_peng_mianzi(l).find(m => m == reply.fulou)) {
                        this.say('peng', l);
                        return this.delay(()=>this.fulou(reply.fulou));
                    }
                }
            }
        }
        let l = (model.lunban + 1) % 4;
        let reply = this.get_reply(l);
        if (reply.fulou) {
            if (this.get_chi_mianzi(l).find(m => m == reply.fulou)) {
                this.say('chi', l);
                return this.delay(()=>this.fulou(reply.fulou));
            }
        }

        this.delay(()=>this.zimo(), 0);
    }

    reply_fulou() {

        let model = this._model;

        if (this._gang) {
            return this.delay(()=>this.gangzimo(), 0);
        }

        let reply = this.get_reply(model.lunban);
        if (reply.dapai) {
            if (this.get_dapai().find(p => p == reply.dapai)) {
                return this.delay(()=>this.dapai(reply.dapai), 0);
            }
        }

        let p = this.get_dapai().pop();
        this.delay(()=>this.dapai(p), 0);
    }

    reply_gang() {

        let model = this._model;

        if (this._gang.match(/^[mpsz][0-9A-G]{4}$/)) {
            return this.delay(()=>this.gangzimo(), 0);
        }

        for (let i = 1; i < 4; i++) {
            let l = (model.lunban + i) % 4;
            let reply = this.get_reply(l);
            if (reply.hule && this.allow_hule(l)) {
                if (this._rule['最大同時和了数'] == 1  && this._hule.length)
                                                                    continue;
                this.say('rong', l);
                this._hule.push(l);
            }
            else {
                let p = this._gang[0] + this._gang.slice(-1);
                let shoupai = model.shoupai[l].clone().zimo(p);
                if (Majiang.Util.xiangting(shoupai) == -1)
                                                this._neng_rong[l] = false;
            }
        }
        if (this._hule.length) {
            return this.delay(()=>this.hule());
        }

        this.delay(()=>this.gangzimo(), 0);
    }

    reply_hule() {

        let model = this._model;

        for (let l = 0; l < 4; l++) {
            model.defen[model.player_id[l]] += this._fenpei[l];
        }
        model.changbang = 0;
        model.lizhibang = 0;

        if (this._hule.length) {
            return this.delay(()=>this.hule());
        }
        else {
            if (this._lianzhuang) model.changbang = this._changbang + 1;
            return this.delay(()=>this.last(), 0);
        }
    }

    reply_pingju() {

        let model = this._model;

        for (let l = 0; l < 4; l++) {
            model.defen[model.player_id[l]] += this._fenpei[l];
        }
        model.changbang++;

        this.delay(()=>this.last(), 0);
    }

    get_dapai() {
        let model = this._model;
        return Game.get_dapai(this._rule, model.shoupai[model.lunban]);
    }

    get_chi_mianzi(l) {
        let model = this._model;
        let d = '_+=-'[(4 + model.lunban - l) % 4];
        return Game.get_chi_mianzi(this._rule, model.shoupai[l],
                                   this._dapai + d, model.shan.paishu);
    }

    get_peng_mianzi(l) {
        let model = this._model;
        let d = '_+=-'[(4 + model.lunban - l) % 4];
        return Game.get_peng_mianzi(this._rule, model.shoupai[l],
                                    this._dapai + d, model.shan.paishu);
    }

    get_gang_mianzi(l) {
        let model = this._model;
        if (l == null) {
            return Game.get_gang_mianzi(this._rule, model.shoupai[model.lunban],
                                        null, model.shan.paishu,
                                        this._n_gang.reduce((x, y)=> x + y));
        }
        else {
            let d = '_+=-'[(4 + model.lunban - l) % 4];
            return Game.get_gang_mianzi(this._rule, model.shoupai[l],
                                        this._dapai + d, model.shan.paishu,
                                        this._n_gang.reduce((x, y)=> x + y));
        }
    }

    allow_lizhi(p) {
        let model = this._model;
        return Game.allow_lizhi(this._rule, model.shoupai[model.lunban],
                                p, model.shan.paishu,
                                model.defen[model.player_id[model.lunban]]);
    }

    allow_hule(l) {
        let model = this._model;
        if (l == null) {
            let hupai = model.shoupai[model.lunban].lizhi
                     || this._status == 'gangzimo'
                     || model.shan.paishu == 0;
            return Game.allow_hule(this._rule,
                                   model.shoupai[model.lunban], null,
                                   model.zhuangfeng, model.lunban, hupai);
        }
        else {
            let p = (this._status == 'gang'
                        ? this._gang[0] + this._gang.slice(-1)
                        : this._dapai
                    ) + '_+=-'[(4 + model.lunban - l) % 4];
            let hupai = model.shoupai[l].lizhi
                     || this._status == 'gang'
                     || model.shan.paishu == 0;
            return Game.allow_hule(this._rule,
                                   model.shoupai[l], p,
                                   model.zhuangfeng, l, hupai,
                                   this._neng_rong[l]);
        }
    }

    allow_pingju() {
        let model = this._model;
        return Game.allow_pingju(this._rule, model.shoupai[model.lunban],
                                 this._diyizimo);
    }

    static get_dapai(rule, shoupai) {

        if (rule['喰い替え許可レベル'] == 0) return shoupai.get_dapai(true);
        if (rule['喰い替え許可レベル'] == 1
            && shoupai._zimo && shoupai._zimo.length > 2)
        {
            let deny = shoupai._zimo[0]
                     + (+shoupai._zimo.match(/[0-9A-G](?=[\+\=\-])/)||5);
            return shoupai.get_dapai(false)
                                .filter(p => p.replace(/0/,'5') != deny);
        }
        return shoupai.get_dapai(false);
    }

    static get_chi_mianzi(rule, shoupai, p, paishu) {

        let mianzi = shoupai.get_chi_mianzi(p, rule['喰い替え許可レベル'] == 0);
        if (! mianzi) return mianzi;
        if (rule['喰い替え許可レベル'] == 1
            && shoupai._fulou.length == 3
            && shoupai._bingpai[p[0]][p[1]] == 2) mianzi = [];
        return paishu == 0 ? [] : mianzi;
    }

    static get_peng_mianzi(rule, shoupai, p, paishu) {

        let mianzi = shoupai.get_peng_mianzi(p);
        if (! mianzi) return mianzi;
        return paishu == 0 ? [] : mianzi;
    }

    static get_gang_mianzi(rule, shoupai, p, paishu, n_gang) {

        let mianzi = shoupai.get_gang_mianzi(p);
        if (! mianzi || mianzi.length == 0) return mianzi;

        if (shoupai.lizhi) {
            if (rule['リーチ後暗槓許可レベル'] == 0) return [];
            else if (rule['リーチ後暗槓許可レベル'] == 1) {
                let new_shoupai, n_hule1 = 0, n_hule2 = 0;
                new_shoupai = shoupai.clone().dapai(shoupai._zimo);
                for (let p of Majiang.Util.tingpai(new_shoupai)) {
                    n_hule1 += Majiang.Util.hule_mianzi(new_shoupai, p).length;
                }
                new_shoupai = shoupai.clone().gang(mianzi[0]);
                for (let p of Majiang.Util.tingpai(new_shoupai)) {
                    n_hule2 += Majiang.Util.hule_mianzi(new_shoupai, p).length;
                }
                if (n_hule1 > n_hule2) return [];
            }
            else {
                let new_shoupai;
                new_shoupai = shoupai.clone().dapai(shoupai._zimo);
                let n_tingpai1 = Majiang.Util.tingpai(new_shoupai).length;
                new_shoupai = shoupai.clone().gang(mianzi[0]);
                if (Majiang.Util.xiangting(new_shoupai) > 0) return [];
                let n_tingpai2 = Majiang.Util.tingpai(new_shoupai).length;
                if (n_tingpai1 > n_tingpai2) return [];
            }
        }
        return paishu <= 1 || n_gang >= 4 ? [] : mianzi;
    }

    static allow_lizhi(rule, shoupai, p, paishu, defen) {

        if (! shoupai._zimo)   return false;
        if (shoupai.lizhi)     return false;
        if (! shoupai.menqian && !Jewel.has(rule,shoupai,'turquoise')) return false;

        if (! rule['ツモ番なしリーチあり'] && paishu < 4) return false;
        if (rule['トビ終了あり'] && defen < 1000)         return false;

        if (Majiang.Util.xiangting(shoupai) > 0) return false;

        if (p) {
            let new_shoupai = shoupai.clone().dapai(p);
            if(!new_shoupai.menqian&&!Jewel.has(rule,new_shoupai,'turquoise'))return false;
            return Majiang.Util.xiangting(new_shoupai) == 0
                    && Majiang.Util.tingpai(new_shoupai).length > 0;
        }
        else {
            let dapai = [];
            for (let p of Game.get_dapai(rule, shoupai)) {
                let new_shoupai = shoupai.clone().dapai(p);
                if(!new_shoupai.menqian&&!Jewel.has(rule,new_shoupai,'turquoise'))continue;
                if (Majiang.Util.xiangting(new_shoupai) == 0
                    && Majiang.Util.tingpai(new_shoupai).length > 0)
                {
                    dapai.push(p);
                }
            }
            return dapai.length ? dapai : false;
        }
    }

    static allow_hule(rule, shoupai, p, zhuangfeng, menfeng, hupai, neng_rong) {

        if (p && ! neng_rong) return false;

        if (!p && Jewel.wildcard(rule,shoupai)) {
            const rv = Majiang.Util.hule(shoupai, null, {
                rule, zhuangfeng, menfeng, hupai:{lizhi:shoupai.lizhi?1:0}, baopai:rule.jewelIndicators||[],
                jicun:{changbang:0,lizhibang:0}
            });
            return !!(rv && rv.hupai);
        }
        let new_shoupai = shoupai.clone();
        if (p) new_shoupai.zimo(p);
        if (Majiang.Util.xiangting(new_shoupai) != -1) return false;

        if (hupai) return true;

        let param = {
            rule:       rule,
            zhuangfeng: zhuangfeng,
            menfeng:    menfeng,
            hupai:      {},
            baopai:     [],
            jicun:      { changbang: 0, lizhibang: 0 }
        };
        let hule = Majiang.Util.hule(shoupai, p, param);

        return hule.hupai != null;
    }

    static allow_pingju(rule, shoupai, diyizimo) {

        if (! (diyizimo && shoupai._zimo)) return false;
        if (! rule['途中流局あり']) return false;

        let n_yaojiu = 0;
        for (let s of ['m','p','s','z']) {
            let bingpai = shoupai._bingpai[s];
            let nn = (s == 'z') ? [1,2,3,4,5,6,7] : [1,9];
            for (let n of nn) {
                if (bingpai[n] > 0) n_yaojiu++;
            }
        }
        return n_yaojiu >= 9;
    }

    static allow_no_daopai(rule, shoupai, paishu) {

        if (paishu > 0 || shoupai._zimo) return false;
        if (! rule['ノーテン宣言あり']) return false;
        if (shoupai.lizhi) return false;

        return Majiang.Util.xiangting(shoupai) == 0
                && Majiang.Util.tingpai(shoupai).length > 0;
    }
}



},
"offline/jewels.js":function(module,exports,require){
'use strict';
const SOURCES={initial:'https://note.com/menzenreach/n/ne611720a6e37',v2:'https://note.com/menzenreach/n/n29f9fdb978fd',v3:'https://note.com/menzenreach/n/nc00d9a47e5d7',v4:'https://note.com/menzenreach/n/n281285c5140e',v5:'https://note.com/menzenreach/n/ncbc49b792147',v6:'https://note.com/menzenreach/n/nb34690c45187'};
const rows=[
 ['emerald','エメラルド','m5',1,'fixed',3,'initial'],['lapis','ラピスラズリ','m5',2,'lapis',0,'v5'],
 ['ruby','ルビー','p5',1,'fixed',1,'initial'],['silver','シルバー','p5',2,'fixed',0,'initial'],
 ['gold','ゴールド','p5',2,'fixed',4,'v6'],['amethyst-p','アメジスト','p5',2,'amethyst',1,'v2'],
 ['pearl','パール','p5',0,'pearl',3,'v3'],['carnelian','カーネリアン','p5',0,'carnelian',0,'v2'],
 ['turquoise','ターコイズ','p5',0,'turquoise',4,'v4'],['black-diamond','ブラックダイヤ','p5',2,'black',0,'v4'],
 ['aquamarine','アクアマリン','s5',1,'fixed',2,'v5'],['garnet','ガーネット','s5',2,'garnet',0,'v4'],
 ['crystal','クリスタル','s5',2,'crystal',0,'v2'],['tourmaline','トルマリン','s5',2,'tourmaline',0,'v5'],
 ['amethyst-s','アメジスト','s5',2,'amethyst',1,'v6'],
 ['turquoise-m','ターコイズ五萬','m5',0,'turquoise',4,'v4'],
 ['topaz','トパーズ白ポッチ','z5',0,'fixed',1,'initial'],['amethyst-white','アメジスト白ポッチ','z5',0,'amethyst',1,'v2'],
 ['gold-pocchi','ゴールド發ポッチ','z6',0,'fixed',4,'v3'],['gane-pocchi','ガネクリ北ポッチ','z4',0,'gane',0,'v6']
];
const CATALOG=rows.map(([id,name,base,han,effect,chips,source])=>({id,name,base,han,effect,chips,source:SOURCES[source],pocchi:base[0]==='z'}));
const NEKKYOU_SELECTION=['lapis','turquoise-m','amethyst-p','pearl','amethyst-s','tourmaline','topaz','amethyst-white','gold-pocchi','gane-pocchi'];
const TEN_CHIP_YAKU=['二盃口','三色同刻','純全帯幺九'];
const EVENT_YAKU=['混全帯幺九','純全帯幺九','一盃口','二盃口','三色同順','三色同刻','混一色','七対子','一気通貫','対々和','三暗刻'];
const BY_ID=Object.fromEntries(CATALOG.map(g=>[g.id,g]));
const DEFAULT=['lapis','amethyst-p','tourmaline','amethyst-white'];
function configure(ids){
 if(!Array.isArray(ids)||new Set(ids).size!==ids.length)throw Error('同じ宝石牌は1枚までです');
 const groups={},tiles={};for(const id of ids){const g=BY_ID[id];if(!g)throw Error('不明な宝石牌: '+id);(groups[g.base]||=[]).push(g);if(groups[g.base].length>2)throw Error(g.base+'に入る宝石牌は2種類までです');}
 for(const [base,gs] of Object.entries(groups))gs.forEach((g,i)=>{const token=base[0]+(base[0]==='z'?({4:'9',5:i?'A':'0',6:'8'}[base[1]]):i?'A':'0');tiles[token]={...g};});
 if(ids.filter(id=>BY_ID[id].pocchi).length>4)throw Error('ポッチは最大4種類です');
 return tiles;
}
function rawTiles(text){const out=[];for(const part of text.replace(/[+=_*!-]/g,'').match(/[mpsz][0-9A-G]+/g)||[])for(const n of part.slice(1))out.push(part[0]+n);return out;}
function effectiveRule(rule,indicators=rule.jewelIndicators||[],ura=[]){
 if(!rule.nekkyou)return rule;const inherited={};for(const t of [...indicators,...(ura||[])]){const g=rule.gemTiles?.[t];if(g){const list=inherited[g.base]||=[];if(!list.some(x=>x.id===g.id))list.push(g);}}
 return {...rule,jewelInherited:inherited};
}
function gemsFor(rule,t){const physical=rule.gemTiles?.[t];if(physical)return [physical];return rule.nekkyou?(rule.jewelInherited||effectiveRule(rule).jewelInherited)?.[t]||[]:[];}
function owned(rule,hand){return rawTiles(typeof hand==='string'?hand:hand.toString()).flatMap(t=>gemsFor(rule,t));}
function has(rule,hand,effect){return owned(rule,hand).some(g=>g.effect===effect);}
function wildcard(rule,hand){return gemsFor(rule,hand._zimo).some(g=>g.pocchi&&(g.id==='gold-pocchi'||hand.lizhi));}
function number(p){return p&&p[0]!=='z'?+require("vendor/majiang-core/lib/shoupai.js").normal_pai(p)[1]:0;}
function garnet(indicators=[],ura=[]){return Math.max(0,...indicators.map((p,i)=>number(p[0]==='z'?ura[i]:p)));}
function full(rule,items){const numbers=Object.values(rule.gemTiles||{}).filter(g=>!g.pocchi);return numbers.length>0&&numbers.every(g=>items.some(x=>x.id===g.id))&&new Set(items.filter(g=>g.pocchi).map(g=>g.id)).size>=2;}
function modifyHan(items,han,choice){const car=items.some(g=>g.effect==='carnelian');const mode=car&&(choice==='han'||han<=1)?'han':'chips';if(car)han+=mode==='han'?5:-1;const pearls=items.filter(g=>g.effect==='pearl').length;return {han:han*2**pearls,carnelianChoice:car?mode:null};}
function bonusBreakdown(h,points,unlockedYaku,rule){
 rule=effectiveRule(rule,h.indicators||rule.jewelIndicators,h.fubaopai||[]);const items=owned(rule,h.shoupai),lines=[];
 const add=(label,amount,reason='')=>lines.push({label,amount,reason});
 for(const y of h.hupai||[])if(['一発','裏ドラ'].includes(y.name))add(y.name,(+y.fanshu||0)*(rule.customFour?(y.name==='一発'?rule.customFour.ippatsuChips:rule.customFour.uraChips):1));
 if(h.damanguan)add('役満祝儀',(h.baojia==null?(rule.nekkyou?20:10):(rule.nekkyou?40:20))*h.damanguan,h.damanguan+'倍役満');
 else if(h.fanshu>=13)add('数え役満祝儀',h.baojia==null?5:10);
 if(rule.nekkyou){for(const y of h.hupai||[])if(EVENT_YAKU.includes(y.name))add('祝儀手役',TEN_CHIP_YAKU.includes(y.name)?10:5,y.name);if((h.hupai||[]).some(y=>y.name==='清一色')){const open=(h.shoupai||'').split(',').slice(1).some(m=>/[+=-]/.test(m));add('祝儀手役',open?5:10,open?'副露清一色':'門前清一色');}if(h.badOpen)add('愚形オープン',5);}else if((h.hupai||[]).some(y=>y.name===unlockedYaku))add('祝儀手役',5,unlockedYaku);
 const winning=h.pocchiAs||h.winningTile,garnetValue=garnet(h.indicators,h.garnetUra),crystalValue=number(winning);
 for(const g of items){let amount=0,reason='';
  if(['fixed','amethyst','pearl','turquoise'].includes(g.effect))amount=g.chips;
  else if(g.effect==='lapis'){amount=h.fanshu||13;reason='最終'+amount+'翻';}
  else if(g.effect==='tourmaline'){amount=rule.nekkyou&&points===0?10:Math.max(0,...String(Math.floor(Math.max(0,points)/100)).slice(-3).split('').map(Number));reason='和了前'+points+'点の万・千・百の位の最大値';}
  else if(g.effect==='garnet'){amount=garnetValue;reason='表示牌の最大数字（字牌は裏表示を参照）';}
  else if(g.effect==='crystal'){amount=crystalValue;reason='和了牌の数字（字牌は0）';}
  else if(g.effect==='gane'){amount=Math.max(garnetValue,crystalValue);reason='ガーネット'+garnetValue+'／クリスタル'+crystalValue+'の大きい方';}
  else if(g.effect==='black'){amount=h.blackChips||0;reason='么九牌・暗刻・暗槓／タンヤオの効果';}
  else if(g.effect==='carnelian'){amount=h.carnelianChoice==='han'?-1:5;reason=h.carnelianChoice==='han'?'翻数優先':'祝儀優先';}
  if(rule.customFour?.flowerRules?.autumn==='double'&&h.flowers?.includes('f3')&&/^[mps]5$/.test(g.base))amount*=2;
  add(g.name,amount,reason);
 }
 if(items.some(g=>g.id==='gold')&&items.some(g=>g.id==='gold-pocchi')&&(!h.pocchiAs||h.pocchiAs==='z6'))add('ゴールド＋ゴールド發ポッチ',10);
 if(rule.customFour?.tileChips?.length)lines.push(...require("offline/tile-chips.js").breakdown(rule.customFour.tileChips,rawTiles(h.shoupai).map(t=>require("vendor/majiang-core/lib/shoupai.js").normal_pai(t).slice(0,2))));
 const subtotal=lines.reduce((n,l)=>n+l.amount,0),amethysts=items.filter(g=>g.effect==='amethyst'),multiplier=rule.nekkyou?1+amethysts.length:2**amethysts.length;
 return {lines,subtotal,multiplier,multipliers:amethysts.map(g=>g.name),perPayer:subtotal*multiplier};
}
function bonus(h,points,unlockedYaku,rule){return bonusBreakdown(h,points,unlockedYaku,rule).perPayer;}
function blackChips(tiles,mianzi){
 const outside=t=>t[0]==='z'||/[19]/.test(t[1]);const n=tiles.filter(outside).length;if(!n)return 5;
 let result=n;for(const m of mianzi){if(!outside(m.slice(0,2)))continue;if(/^[mpsz]([1-9])\1\1\1$/.test(m))result+=6;else if(/^[mpsz]([1-9])\1\1(?:_!)?$/.test(m))result+=2;}
 return result;
}
module.exports={SOURCES,CATALOG,BY_ID,DEFAULT,NEKKYOU_SELECTION,EVENT_YAKU,TEN_CHIP_YAKU,effectiveRule,gemsFor,configure,rawTiles,owned,has,wildcard,number,garnet,full,modifyHan,bonus,bonusBreakdown,blackChips};


},
"offline/tile-chips.js":function(module,exports,require){
'use strict';
const BASES=['m','p','s','z'].flatMap(s=>Array.from({length:s==='z'?7:9},(_,i)=>s+(i+1)));
function color(value){if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('枠の色は6桁のカラーコードです');return value.toLowerCase();}
function validate(value=[],{sanma=false}={}){
 if(!Array.isArray(value)||value.length>34)throw Error('牌別祝儀の形式が不正です');
 const seen=new Set(),out=[];
 for(const r of value){if(!r||!BASES.includes(r.tile)||sanma&&r.tile[0]==='m'&&!['m1','m5','m9'].includes(r.tile))throw Error('この対局では使えない牌種です');
  if(seen.has(r.tile))throw Error('同じ牌種が重複しています');seen.add(r.tile);
  if(!Number.isSafeInteger(r.chips)||r.chips<0||r.chips>1000)throw Error('牌別祝儀は0〜1000枚の整数です');
  const frame=r.color===undefined?{}:{color:color(r.color)};if(r.chips)out.push({tile:r.tile,chips:r.chips,...frame});
 }
 return out.sort((a,b)=>BASES.indexOf(a.tile)-BASES.indexOf(b.tile));
}
const label=t=>t[0]==='z'?['','東','南','西','北','白','發','中'][+t[1]]:t[1]+({m:'萬',p:'筒',s:'索'}[t[0]]);
function breakdown(config,tiles,{north=0}={}){
 const counts=new Map();for(const t of tiles)counts.set(t,(counts.get(t)||0)+1);if(north)counts.set('z4',(counts.get('z4')||0)+north);
 return validate(config).flatMap(r=>{const count=counts.get(r.tile)||0;return count?[{label:label(r.tile)+'・牌別祝儀',tile:r.tile,count,perTile:r.chips,amount:count*r.chips,reason:count+'枚 × '+r.chips+'枚'}]:[];});
}
const summary=value=>validate(value).map(r=>label(r.tile)+' '+r.chips+'枚／1枚').join('・')||'なし';
module.exports={BASES,validate,color,label,breakdown,summary};


},
"vendor/majiang-core/lib/xiangting.js":function(module,exports,require){
/*
 *  Majiang.Util.xiangting
 */
"use strict";

function _xiangting(m, d, g, j) {

    let n = j ? 4 : 5;
    if (m         > 4) { d += m     - 4; m = 4         }
    if (m + d     > 4) { g += m + d - 4; d = 4 - m     }
    if (m + d + g > n) {                 g = n - m - d }
    if (j) d++;
    return 13 - m * 3 - d * 2 - g;
}

function dazi(bingpai) {

    let n_pai = 0, n_dazi = 0, n_guli = 0;

    for (let n = 1; n <= 9; n++) {
        n_pai += bingpai[n];
        if (n <= 7 && bingpai[n+1] == 0 && bingpai[n+2] == 0) {
            n_dazi += n_pai >> 1;
            n_guli += n_pai  % 2;
            n_pai = 0;
        }
    }
    n_dazi += n_pai >> 1;
    n_guli += n_pai  % 2;

    return { a: [ 0, n_dazi, n_guli ],
             b: [ 0, n_dazi, n_guli ] };
}

// Cached suit decomposition is purely a function of logical tile counts.
// Return fresh arrays: the recursive caller mutates its candidate results.
const suitMemo = new Map();
function mianzi(bingpai, n = 1) {
    if (n !== 1) return calculate_mianzi(bingpai, n);
    let key = 0;
    for (let i=1; i<=9; i++) key = key*5 + (bingpai[i] || 0);
    let value = suitMemo.get(key);
    if (!value) {
        value = calculate_mianzi(bingpai, n);
        if (suitMemo.size >= 60000) suitMemo.clear();
        suitMemo.set(key, {a:value.a.slice(), b:value.b.slice()});
    }
    return {a:value.a.slice(), b:value.b.slice()};
}
function calculate_mianzi(bingpai, n = 1) {

    if (n > 9) return dazi(bingpai);

    let max = mianzi(bingpai, n+1);

    if (n <= 7 && bingpai[n] > 0 && bingpai[n+1] > 0 && bingpai[n+2] > 0) {
        bingpai[n]--; bingpai[n+1]--; bingpai[n+2]--;
        let r = mianzi(bingpai, n);
        bingpai[n]++; bingpai[n+1]++; bingpai[n+2]++;
        r.a[0]++; r.b[0]++;
        if (r.a[2] < max.a[2]
            || r.a[2] == max.a[2] && r.a[1] < max.a[1]) max.a = r.a;
        if (r.b[0] > max.b[0]
            || r.b[0] == max.b[0] && r.b[1] > max.b[1]) max.b = r.b;
    }

    if (bingpai[n] >= 3) {
        bingpai[n] -= 3;
        let r = mianzi(bingpai, n+1);
        bingpai[n] += 3;
        r.a[0]++; r.b[0]++;
        if (r.a[2] < max.a[2]
            || r.a[2] == max.a[2] && r.a[1] < max.a[1]) max.a = r.a;
        if (r.b[0] > max.b[0]
            || r.b[0] == max.b[0] && r.b[1] > max.b[1]) max.b = r.b;
    }

    return max;
}

function mianzi_all(shoupai, jiangpai) {

    let r = {
        m: mianzi(shoupai._bingpai.m),
        p: mianzi(shoupai._bingpai.p),
        s: mianzi(shoupai._bingpai.s),
    };

    let z = [0, 0, 0];
    for (let n = 1; n <= 7; n++) {
        if      (shoupai._bingpai.z[n] >= 3) z[0]++;
        else if (shoupai._bingpai.z[n] == 2) z[1]++;
        else if (shoupai._bingpai.z[n] == 1) z[2]++;
    }

    let n_fulou = shoupai._fulou.length;

    let min = 13;

    for (let m of [r.m.a, r.m.b]) {
        for (let p of [r.p.a, r.p.b]) {
            for (let s of [r.s.a, r.s.b]) {
                let x = [n_fulou, 0, 0];
                for (let i = 0; i < 3; i++) {
                    x[i] += m[i] + p[i] + s[i] + z[i];
                }
                let n_xiangting = _xiangting(x[0], x[1], x[2], jiangpai);
                if (n_xiangting < min) min = n_xiangting;
            }
        }
    }

    return min;
}

function xiangting_yiban(shoupai) {

    let min = mianzi_all(shoupai);

    for (let s of ['m','p','s','z']) {
        let bingpai = shoupai._bingpai[s];
        for (let n = 1; n <= (s==='z'?7:9); n++) {
            if (bingpai[n] >= 2) {
                bingpai[n] -= 2;
                let n_xiangting = mianzi_all(shoupai, true);
                bingpai[n] += 2;
                if (n_xiangting < min) min = n_xiangting;
            }
        }
    }
    if (min == -1 && shoupai._zimo && shoupai._zimo.length > 2) return 0;

    return min;
}

function xiangting_guoshi(shoupai) {

    if (shoupai._fulou.length) return Infinity;

    let n_yaojiu = 0;
    let n_duizi  = 0;

    for (let s of ['m','p','s','z']) {
        let bingpai = shoupai._bingpai[s];
        let nn = (s == 'z') ? [1,2,3,4,5,6,7] : [1,9];
        for (let n of nn) {
            if (bingpai[n] >= 1) n_yaojiu++;
            if (bingpai[n] >= 2) n_duizi++;
        }
    }

    return n_duizi ? 12 - n_yaojiu : 13 - n_yaojiu;
}

function xiangting_qidui(shoupai) {

    if (shoupai._fulou.length) return Infinity;

    let n_duizi = 0;
    let n_guli  = 0;

    for (let s of ['m','p','s','z']) {
        let bingpai = shoupai._bingpai[s];
        for (let n = 1; n <= (s==='z'?7:9); n++) {
            if      (bingpai[n] >= 2) n_duizi++;
            else if (bingpai[n] == 1) n_guli++;
        }
    }

    if (n_duizi          > 7) n_duizi = 7;
    if (n_duizi + n_guli > 7) n_guli  = 7 - n_duizi;

    return 13 - n_duizi * 2 - n_guli;
}

function xiangting(shoupai) {
    return Math.min(
        xiangting_yiban(shoupai),
        xiangting_guoshi(shoupai),
        xiangting_qidui(shoupai)
    );
}

function tingpai(shoupai, f_xiangting = xiangting) {

    if (shoupai._zimo) return null;

    let pai = [];
    let n_xiangting = f_xiangting(shoupai);
    for (let s of ['m','p','s','z']) {
        let bingpai = shoupai._bingpai[s];
        for (let n = 1; n <= (s==='z'?7:9); n++) {
            if (bingpai[n] >= 4) continue;
            bingpai[n]++;
            if (f_xiangting(shoupai) < n_xiangting) pai.push(s+n);
            bingpai[n]--;
        }
    }
    return pai;
}

module.exports = {
    xiangting_guoshi: xiangting_guoshi,
    xiangting_qidui:  xiangting_qidui,
    xiangting_yiban:  xiangting_yiban,
    xiangting:        xiangting,
    tingpai:          tingpai
}



},
"vendor/majiang-core/lib/hule.js":function(module,exports,require){
/*
 *  Majiang.Util.hule
 */
"use strict";

const Jewel = require("offline/jewels.js");
const Flowers = require("offline/four-flowers.js");
const Majiang = {
    Shoupai: require("vendor/majiang-core/lib/shoupai.js"),
    Shan: require("vendor/majiang-core/lib/shan.js"),
    rule: require("vendor/majiang-core/lib/rule.js")
};

function mianzi(s, bingpai, n = 1) {

    if (n > 9) return [[]];

    if (bingpai[n] == 0) return mianzi(s, bingpai, n+1);

    let shunzi = [];
    if (n <= 7 && bingpai[n] > 0 && bingpai[n+1] > 0 && bingpai[n+2] > 0) {
        bingpai[n]--; bingpai[n+1]--; bingpai[n+2]--;
        shunzi = mianzi(s, bingpai, n);
        bingpai[n]++; bingpai[n+1]++; bingpai[n+2]++;
        for (let s_mianzi of shunzi) {
            s_mianzi.unshift(s+(n)+(n+1)+(n+2));
        }
    }

    let kezi = [];
    if (bingpai[n] == 3) {
        bingpai[n] -= 3;
        kezi = mianzi(s, bingpai, n+1);
        bingpai[n] += 3;
        for (let k_mianzi of kezi) {
            k_mianzi.unshift(s+n+n+n);
        }
    }

    return shunzi.concat(kezi);
}

function mianzi_all(shoupai) {

    let shupai_all = [[]];
    for (let s of ['m','p','s']) {
        let new_mianzi = [];
        for (let mm of shupai_all) {
            for (let nn of mianzi(s, shoupai._bingpai[s])) {
                new_mianzi.push(mm.concat(nn));
            }
        }
        shupai_all = new_mianzi;
    }

    let zipai = [];
    for (let n = 1; n <= 7; n++) {
        if (shoupai._bingpai.z[n] == 0) continue;
        if (shoupai._bingpai.z[n] != 3) return [];
        zipai.push('z'+n+n+n);
    }

    let fulou = shoupai._fulou.map(m => Majiang.Shoupai.normal_pai(m));

    return shupai_all.map(shupai => shupai.concat(zipai).concat(fulou));
}

function add_hulepai(mianzi, p) {

    let [s, n, d] = p;
    let regexp   = new RegExp(`^(${s}.*${n})`);
    let replacer = `$1${d}!`;

    let new_mianzi = [];

    for (let i = 0; i < mianzi.length; i++) {
        if (mianzi[i].match(/[\+\=\-]|\d{4}/)) continue;
        if (i > 0 && mianzi[i] == mianzi[i-1]) continue;
        let m = mianzi[i].replace(regexp, replacer);
        if (m == mianzi[i]) continue;
        let tmp_mianzi = mianzi.concat();
        tmp_mianzi[i] = m;
        new_mianzi.push(tmp_mianzi);
    }

    return new_mianzi;
}

function hule_mianzi_yiban(shoupai, hulepai) {

    let mianzi = [];

    for (let s of ['m','p','s','z']) {
        let bingpai = shoupai._bingpai[s];
        for (let n = 1; n <= (s==='z'?7:9); n++) {
            if (bingpai[n] < 2) continue;
            bingpai[n] -= 2;
            let jiangpai = s+n+n;
            for (let mm of mianzi_all(shoupai)) {
                mm.unshift(jiangpai);
                if (mm.length != 5) continue;
                mianzi = mianzi.concat(add_hulepai(mm, hulepai));
            }
            bingpai[n] += 2;
        }
    }

    return mianzi;
}

function hule_mianzi_qidui(shoupai, hulepai) {

    if (shoupai._fulou.length > 0) return [];

    let mianzi = [];

    for (let s of ['m','p','s','z']) {
        let bingpai = shoupai._bingpai[s];
        for (let n = 1; n <= (s==='z'?7:9); n++) {
            if (bingpai[n] == 0) continue;
            if (bingpai[n] == 2) {
                let m = (s+n == hulepai.slice(0,2))
                            ? s+n+n + hulepai[2] + '!'
                            : s+n+n;
                mianzi.push(m);
            }
            else return [];
        }
    }

    return (mianzi.length == 7) ? [ mianzi ] : [];
}

function hule_mianzi_guoshi(shoupai, hulepai) {

    if (shoupai._fulou.length > 0) return [];

    let mianzi = [];
    let n_duizi = 0;

    for (let s of ['m','p','s','z']) {
        let bingpai = shoupai._bingpai[s];
        let nn = (s == 'z') ? [1,2,3,4,5,6,7] :[1,9];
        for (let n of nn) {
            if (bingpai[n] == 2) {
                let m = (s+n == hulepai.slice(0,2))
                            ? s+n+n + hulepai[2] + '!'
                            : s+n+n;
                mianzi.unshift(m);
                n_duizi++;
            }
            else if (bingpai[n] == 1) {
                let m = (s+n == hulepai.slice(0,2))
                            ? s+n + hulepai[2] + '!'
                            : s+n;
                mianzi.push(m);
            }
            else return [];
        }
    }

    return (n_duizi == 1) ? [ mianzi ] : [];
}

function hule_mianzi_jiulian(shoupai, hulepai) {

    if (shoupai._fulou.length > 0) return [];

    let s = hulepai[0];
    if (s == 'z') return [];

    let mianzi = s;
    let bingpai = shoupai._bingpai[s];
    for (let n = 1; n <= 9; n++) {
        if (bingpai[n] == 0) return [];
        if ((n == 1 || n == 9) && bingpai[n] < 3) return [];
        let n_pai = (n == hulepai[1]) ? bingpai[n] - 1 : bingpai[n];
        for (let i = 0; i < n_pai; i++) {
            mianzi += n;
        }
    }
    if (mianzi.length != 14) return [];
    mianzi += hulepai.slice(1) + '!';

    return [ [mianzi] ];
}

function hule_mianzi(shoupai, rongpai) {

    let new_shoupai = shoupai.clone();
    if (rongpai) new_shoupai.zimo(rongpai);

    if (! new_shoupai._zimo || new_shoupai._zimo.length > 2) return [];
    let hulepai = Majiang.Shoupai.normal_pai(rongpai || new_shoupai._zimo + '_');

    return [].concat(hule_mianzi_yiban(new_shoupai, hulepai))
             .concat(hule_mianzi_qidui(new_shoupai, hulepai))
             .concat(hule_mianzi_guoshi(new_shoupai, hulepai))
             .concat(hule_mianzi_jiulian(new_shoupai, hulepai));
}

function get_hudi(mianzi, zhuangfeng, menfeng, rule) {

    const roundWinds = [...new Set([...(rule['場風牌']||[zhuangfeng+1]), ...(rule.sanmaDan ? [4] : [])])];
    const zhuangfengpai = new RegExp(`^z[${roundWinds.join('')}].*$`);
    const menfengpai    = new RegExp(`^z${menfeng+1}.*$`);
    const sanyuanpai    = /^z[567].*$/;

    const yaojiu        = /^.*[z19].*$/;
    const zipai         = /^z.*$/;

    const kezi          = /^[mpsz](\d)\1\1.*$/;
    const ankezi        = /^[mpsz](\d)\1\1(?:\1|_\!)?$/;
    const gangzi        = /^[mpsz](\d)\1\1.*\1.*$/;

    const danqi         = /^[mpsz](\d)\1[\+\=\-\_]\!$/;
    const kanzhang      = /^[mps]\d\d[\+\=\-\_]\!\d$/;
    const bianzhang     = /^[mps](123[\+\=\-\_]\!|7[\+\=\-\_]\!89)$/;

    let hudi = {
        fu:         20,
        menqian:    true,
        zimo:       true,
        shunzi:     { m: [0,0,0,0,0,0,0,0],
                      p: [0,0,0,0,0,0,0,0],
                      s: [0,0,0,0,0,0,0,0]  },
        kezi:       { m: [0,0,0,0,0,0,0,0,0,0],
                      p: [0,0,0,0,0,0,0,0,0,0],
                      s: [0,0,0,0,0,0,0,0,0,0],
                      z: [0,0,0,0,0,0,0,0]      },
        n_shunzi:   0,
        n_kezi:     0,
        n_ankezi:   0,
        n_gangzi:   0,
        n_yaojiu:   0,
        n_zipai:    0,
        danqi:      false,
        pinghu:     false,
        zhuangfeng: zhuangfeng,
        roundWinds: roundWinds,
        menfeng:    menfeng
    };

    for (let m of mianzi) {

        if (m.match(/[\+\=\-](?!\!)/))  hudi.menqian = false;
        if (m.match(/[\+\=\-]\!/))      hudi.zimo    = false;

        if (mianzi.length == 1) continue;

        if (m.match(danqi))             hudi.danqi   = true;

        if (mianzi.length == 13) continue;

        if (m.match(yaojiu))            hudi.n_yaojiu++;
        if (m.match(zipai))             hudi.n_zipai++;

        if (mianzi.length != 5) continue;

        if (m == mianzi[0]) {
            let fu = 0;
            if (m.match(zhuangfengpai)) fu += 2;
            if (m.match(menfengpai))    fu += 2;
            if (m.match(sanyuanpai))    fu += 2;
            fu = rule['連風牌は2符'] && fu > 2 ? 2 : fu;
            hudi.fu += fu;
            if (hudi.danqi)             hudi.fu += 2;
        }
        else if (m.match(kezi)) {
            hudi.n_kezi++;
            let fu = 2;
            if (m.match(yaojiu)) { fu *= 2;                  }
            if (m.match(ankezi)) { fu *= 2; hudi.n_ankezi++; }
            if (m.match(gangzi)) { fu *= 4; hudi.n_gangzi++; }
            hudi.fu += fu;
            hudi.kezi[m[0]][m[1]]++;
        }
        else {
            hudi.n_shunzi++;
            if (m.match(kanzhang))  hudi.fu += 2;
            if (m.match(bianzhang)) hudi.fu += 2;
            hudi.shunzi[m[0]][m[1]]++;
        }
    }

    const actualMenqian=hudi.menqian;
    if(rule._turquoise)hudi.menqian=true;
    if (mianzi.length == 7) {
        hudi.fu = 25;
    }
    else if (mianzi.length == 5) {
        hudi.pinghu = (hudi.menqian && hudi.fu == 20);
        if (hudi.zimo) {
            if (! hudi.pinghu)      hudi.fu +=  2;
        }
        else {
            if (actualMenqian)      hudi.fu += 10;
            else if (hudi.fu == 20) hudi.fu  = 30;
        }
        hudi.fu = Math.ceil(hudi.fu / 10) * 10;
    }

    return hudi;
}

function get_pre_hupai(hupai) {

    let pre_hupai = [];

    if (hupai.lizhi == 1)   pre_hupai.push({ name: '立直', fanshu: 1 });
    if (hupai.lizhi == 2)   pre_hupai.push({ name: 'ダブル立直', fanshu: 2 });
    if (hupai.lizhi == 3)   pre_hupai.push({ name: 'オープンリーチ', fanshu: 2 });
    if (hupai.lizhi == 4)   pre_hupai.push({ name: 'ダブルオープンリーチ', fanshu: 3 });
    if (hupai.yifa)         pre_hupai.push({ name: '一発', fanshu: 1 });
    if (hupai.haidi == 1)   pre_hupai.push({ name: '海底摸月', fanshu: 1 });
    if (hupai.haidi == 2)   pre_hupai.push({ name: '河底撈魚', fanshu: 1 });
    if (hupai.lingshang)    pre_hupai.push({ name: '嶺上開花', fanshu: 1 });
    if (hupai.qianggang)    pre_hupai.push({ name: '槍槓', fanshu: 1 });

    if (hupai.tianhu == 1)  pre_hupai = [{ name: '天和', fanshu: '*' }];
    if (hupai.tianhu == 2)  pre_hupai = [{ name: '地和', fanshu: '*' }];

    return pre_hupai;
}

function get_hupai(mianzi, hudi, pre_hupai, post_hupai, rule) {

    function menqianqing() {
        if (hudi.menqian && hudi.zimo)
                return [{ name: '門前清自摸和', fanshu: 1 }];
        return [];
    }
    function fanpai() {
        let feng_hanzi = ['東','南','西','北'];
        let fanpai_all = [];
        for (const wind of hudi.roundWinds) if (hudi.kezi.z[wind])
                fanpai_all.push({ name: rule.sanmaDan && wind === 4 ? '役牌 北' : '場風 '+feng_hanzi[wind-1], fanshu: 1 });
        if (hudi.kezi.z[hudi.menfeng+1])
                fanpai_all.push({ name: '自風 '+feng_hanzi[hudi.menfeng],
                                  fanshu: 1 });
        if (hudi.kezi.z[5]) fanpai_all.push({ name: '翻牌 白', fanshu: 1 });
        if (hudi.kezi.z[6]) fanpai_all.push({ name: '翻牌 發', fanshu: 1 });
        if (hudi.kezi.z[7]) fanpai_all.push({ name: '翻牌 中', fanshu: 1 });
        return fanpai_all;
    }
    function pinghu() {
        if (hudi.pinghu)        return [{ name: '平和', fanshu: 1 }];
        return [];
    }
    function duanyaojiu() {
        if (hudi.n_yaojiu > 0)  return [];
        if (rule['クイタンあり'] || hudi.menqian)
                                return [{ name: '断幺九', fanshu: 1 }];
        return [];
    }
    function yibeikou() {
        if (! hudi.menqian)     return [];
        const shunzi = hudi.shunzi;
        let beikou = shunzi.m.concat(shunzi.p).concat(shunzi.s)
                        .map(x=>x>>1).reduce((a,b)=>a+b);
        if (beikou == 1)        return [{ name: '一盃口', fanshu: 1 }];
        return [];
    }
    function sansetongshun() {
        const shunzi = hudi.shunzi;
        for (let n = 1; n <= 7; n++) {
            if (shunzi.m[n] && shunzi.p[n] && shunzi.s[n])
                return [{ name: '三色同順', fanshu: (hudi.menqian ? 2 : 1) }];
        }
        return [];
    }
    function yiqitongguan() {
        const shunzi = hudi.shunzi;
        for (let s of ['m','p','s']) {
            if (shunzi[s][1] && shunzi[s][4] && shunzi[s][7])
                return [{ name: '一気通貫', fanshu: (hudi.menqian ? 2 : 1) }];
        }
        return [];
    }
    function hunquandaiyaojiu() {
        if (hudi.n_yaojiu == 5 && hudi.n_shunzi > 0 && hudi.n_zipai > 0)
                return [{ name: '混全帯幺九', fanshu: (hudi.menqian ? 2 : 1) }];
        return [];
    }
    function qiduizi() {
        if (mianzi.length == 7) return [{ name: '七対子', fanshu: 2 }];
        return [];
    }
    function duiduihu() {
        if (hudi.n_kezi == 4)   return [{ name: '対々和', fanshu: 2 }];
        return [];
    }
    function sananke() {
        if (hudi.n_ankezi == 3) return [{ name: '三暗刻', fanshu: 2 }];
        return [];
    }
    function sangangzi() {
        if (hudi.n_gangzi == 3) return [{ name: '三槓子', fanshu: 2 }];
        return [];
    }
    function sansetongke() {
        const kezi = hudi.kezi;
        for (let n = 1; n <= 9; n++) {
            if (kezi.m[n] && kezi.p[n] && kezi.s[n])
                                return [{ name: '三色同刻', fanshu: 2 }];
        }
        return [];
    }
    function hunlaotou() {
        if (hudi.n_yaojiu == mianzi.length
                && hudi.n_shunzi == 0 && hudi.n_zipai > 0)
                                return [{ name: '混老頭', fanshu: 2 }];
        return [];
    }
    function xiaosanyuan() {
        const kezi = hudi.kezi;
        if (kezi.z[5] + kezi.z[6] + kezi.z[7] == 2
                && mianzi[0].match(/^z[567]/))
                                return [{ name: '小三元', fanshu: 2 }];
        return [];
    }
    function hunyise() {
        for (let s of ['m','p','s']) {
            const yise = new RegExp(`^[z${s}]`);
            if (mianzi.filter(m=>m.match(yise)).length == mianzi.length
                    && hudi.n_zipai > 0)
                    return [{ name: '混一色', fanshu: (hudi.menqian ? 3 : 2) }];
        }
        return [];
    }
    function chunquandaiyaojiu() {
        if (hudi.n_yaojiu == 5 && hudi.n_shunzi > 0 && hudi.n_zipai == 0)
                return [{ name: '純全帯幺九', fanshu: (hudi.menqian ? 3 : 2) }];
        return [];
    }
    function erbeikou() {
        if (! hudi.menqian)     return [];
        const shunzi = hudi.shunzi;
        let beikou = shunzi.m.concat(shunzi.p).concat(shunzi.s)
                        .map(x=>x>>1).reduce((a,b)=>a+b);
        if (beikou == 2)        return [{ name: '二盃口', fanshu: 3 }];
        return [];
    }
    function qingyise() {
        for (let s of ['m','p','s']) {
            const yise = new RegExp(`^[${s}]`);
            if (mianzi.filter(m=>m.match(yise)).length == mianzi.length)
                    return [{ name: '清一色', fanshu: (hudi.menqian ? 6 : 5) }];
        }
        return [];
    }

    function guoshiwushuang() {
        if (mianzi.length != 13)    return [];
        if (hudi.danqi)         return [{ name: '国士無双十三面', fanshu: '**' }];
        else                    return [{ name: '国士無双', fanshu: '*' }];
    }
    function sianke() {
        if (hudi.n_ankezi != 4)     return [];
        if (hudi.danqi)         return [{ name: '四暗刻単騎', fanshu: '**' }];
        else                    return [{ name: '四暗刻', fanshu: '*' }];
    }
    function dasanyuan() {
        const kezi = hudi.kezi;
        if (kezi.z[5] + kezi.z[6] + kezi.z[7] == 3) {
            let bao_mianzi = mianzi.filter(m =>
                                m.match(/^z([567])\1\1(?:[\+\=\-]|\1)(?!\!)/));
            let baojia = (bao_mianzi[2] && bao_mianzi[2].match(/[\+\=\-]/));
            if (baojia)
                    return [{ name: '大三元', fanshu: '*', baojia: baojia[0]}];
            else    return [{ name: '大三元', fanshu: '*'}];
        }
        return [];
    }
    function sixihu() {
        const kezi = hudi.kezi;
        if (kezi.z[1] + kezi.z[2] + kezi.z[3] + kezi.z[4] == 4) {
            let bao_mianzi = mianzi.filter(m =>
                                m.match(/^z([1234])\1\1(?:[\+\=\-]|\1)(?!\!)/));
            let baojia = (bao_mianzi[3] && bao_mianzi[3].match(/[\+\=\-]/));
            if (baojia)
                    return [{name: '大四喜', fanshu: '**', baojia: baojia[0]}];
            else    return [{name: '大四喜', fanshu: '**'}];
        }
        if (kezi.z[1] + kezi.z[2] + kezi.z[3] + kezi.z[4] == 3
            && mianzi[0].match(/^z[1234]/))
                                return [{ name: '小四喜', fanshu: '*' }];
        return [];
    }
    function ziyise() {
        if (hudi.n_zipai == mianzi.length)
                                return [{ name: '字一色', fanshu: '*' }];
        return [];
    }
    function lvyise() {
        if (mianzi.filter(m => m.match(/^[mp]/)).length > 0)      return [];
        if (mianzi.filter(m => m.match(/^z[^6]/)).length > 0)     return [];
        if (mianzi.filter(m => m.match(/^s.*[1579]/)).length > 0) return [];
        return [{ name: '緑一色', fanshu: '*' }];
    }
    function qinglaotou() {
        if (hudi.n_yaojiu == 5 && hudi.n_kezi == 4 && hudi.n_zipai == 0)
                                return [{ name: '清老頭', fanshu: '*' }];
        return [];
    }
    function sigangzi() {
        if (hudi.n_gangzi == 4) return [{ name: '四槓子', fanshu: '*' }];
        return [];
    }
    function jiulianbaodeng() {
        if (mianzi.length != 1)     return [];
        if (mianzi[0].match(/^[mpsz]1112345678999/))
                                return [{ name: '純正九蓮宝燈', fanshu: '**' }];
        else                    return [{ name: '九蓮宝燈', fanshu: '*' }];
    }

    let damanguan = (pre_hupai.length > 0 && pre_hupai[0].fanshu[0] == '*')
                        ? pre_hupai : [];
    damanguan = damanguan
                .concat(guoshiwushuang())
                .concat(sianke())
                .concat(dasanyuan())
                .concat(sixihu())
                .concat(ziyise())
                .concat(lvyise())
                .concat(qinglaotou())
                .concat(sigangzi())
                .concat(jiulianbaodeng());

    for (let hupai of damanguan) {
        if (! rule['ダブル役満あり']) hupai.fanshu = '*';
        if (! rule['役満パオあり']) delete hupai.baojia;
    }
    if (damanguan.length > 0) return damanguan;

    let hupai = pre_hupai
                .concat(menqianqing())
                .concat(fanpai())
                .concat(pinghu())
                .concat(duanyaojiu())
                .concat(yibeikou())
                .concat(sansetongshun())
                .concat(yiqitongguan())
                .concat(hunquandaiyaojiu())
                .concat(qiduizi())
                .concat(duiduihu())
                .concat(sananke())
                .concat(sangangzi())
                .concat(sansetongke())
                .concat(hunlaotou())
                .concat(xiaosanyuan())
                .concat(hunyise())
                .concat(chunquandaiyaojiu())
                .concat(erbeikou())
                .concat(qingyise());

    if (hupai.length > 0) hupai = hupai.concat(post_hupai);

    return hupai;
}

function get_post_hupai(shoupai, rongpai, baopai, fubaopai) {

    let new_shoupai = shoupai.clone();
    if (rongpai) new_shoupai.zimo(rongpai);
    let paistr = new_shoupai.toString();

    let post_hupai = [];

    let suitstr = paistr.match(/[mpsz][^mpsz,]*/g);

    let n_baopai = 0;
    for (let p of baopai) {
        p = Majiang.Shan.zhenbaopai(p);
        const regexp = new RegExp(p[1],'g');
        for (let m of suitstr) {
            if (m[0] != p[0]) continue;
            m = Majiang.Shoupai.normal_pai(m);
            let nn = m.match(regexp);
            if (nn) n_baopai += nn.length;
        }
    }
    if (n_baopai) post_hupai.push({ name: 'ドラ', fanshu: n_baopai });

    let n_hongpai = 0;
    let nn = paistr.match(/0/g);
    if (nn) n_hongpai = nn.length;
    if (n_hongpai) post_hupai.push({ name: '赤ドラ', fanshu: n_hongpai });

    let n_fubaopai = 0;
    for (let p of fubaopai || []) {
        p = Majiang.Shan.zhenbaopai(p);
        const regexp = new RegExp(p[1],'g');
        for (let m of suitstr) {
            if (m[0] != p[0]) continue;
            m = Majiang.Shoupai.normal_pai(m);
            let nn = m.match(regexp);
            if (nn) n_fubaopai += nn.length;
        }
    }
    if (n_fubaopai) post_hupai.push({ name: '裏ドラ', fanshu: n_fubaopai });

    return post_hupai;
}

function get_defen(fu, hupai, rongpai, param) {

    if (hupai.length == 0) return { defen: 0 };

    let menfeng = param.menfeng;
    let fanshu, damanguan, defen, base, baojia, defen2, base2, baojia2;

    if (hupai[0].fanshu[0] == '*') {
        fu = undefined;
        damanguan = ! param.rule['役満の複合あり'] ? 1
                  : hupai.map(h => h.fanshu.length).reduce((x, y) => x + y);
        base      = 8000 * damanguan;

        let h = hupai.find(h => h.baojia);
        if (h) {
            baojia2 = (menfeng + { '+': 1, '=': 2, '-': 3}[h.baojia]) % 4;
            base2   = 8000 * Math.min(h.fanshu.length, damanguan);
        }
    }
    else {
        fanshu = hupai.map(h => h.fanshu).reduce((x, y) => x + y);
        const adjusted=Jewel.modifyHan(param._jewelItems||[],fanshu,param.jewelChoice);
        if(adjusted.carnelianChoice)hupai=hupai.concat({name:'カーネリアン',fanshu:adjusted.carnelianChoice==='han'?5:-1});
        if(adjusted.han!==fanshu && (param._jewelItems||[]).some(g=>g.effect==='pearl'))hupai=hupai.concat({name:'パール翻数倍',fanshu:adjusted.han-(fanshu+(adjusted.carnelianChoice?(adjusted.carnelianChoice==='han'?5:-1):0))});
        param={...param,_carnelianChoice:adjusted.carnelianChoice};
        fanshu=adjusted.han;
        base   = (fanshu >= 13 && param.rule['数え役満あり'])
                                ? 8000
               : (fanshu >= 11) ? 6000
               : (fanshu >=  8) ? 4000
               : (fanshu >=  6) ? 3000
               : param.rule['切り上げ満貫あり'] && fu << (2 + fanshu) == 1920
                    ? 2000
                    : Math.min(fu << (2 + fanshu), 2000);
    }

    if(!damanguan && param.rule.customFour?.flowerRules?.summer==='rank'){const summer=Flowers.counts(param.flowerTiles||[])[1];if(summer){const before=base;base=Flowers.upgradedBase(base,fu,fanshu,summer);if(base!==before)param={...param,_summerUpgrade:summer};}}

    let fenpei  = [ 0, 0, 0, 0 ];
    let chang = param.jicun.changbang;
    const honba = param.rule['本場点'] ?? 300;
    let lizhi = param.jicun.lizhibang;

    if (baojia2 != null) {
        if (rongpai) base2 = base2 / 2;
        base   = base - base2;
        defen2 = base2 * (menfeng == 0 ? 6 : 4);
        fenpei[menfeng] += defen2;
        fenpei[baojia2] -= defen2;
    }
    else defen2 = 0;

    if (rongpai || base == 0) {
        baojia = (base == 0)
                    ? baojia2
                    : (menfeng + { '+': 1, '=': 2, '-': 3}[rongpai[2]]) % 4;
        defen  = Math.ceil(base * (menfeng == 0 ? 6 : 4) / 100) * 100;
        fenpei[menfeng] += defen + chang * honba + lizhi * 1000;
        fenpei[baojia]  -= defen + chang * honba;
    }
    else {
        let zhuangjia = Math.ceil(base * 2 / 100) * 100;
        let sanjia    = Math.ceil(base     / 100) * 100;
        if (menfeng == 0) {
            defen = zhuangjia * 3;
            for (let l = 0; l < 4; l++) {
                if (l == menfeng)
                        fenpei[l] += defen     + chang * honba + lizhi * 1000;
                else    fenpei[l] -= zhuangjia + chang * (honba / 3);
            }
        }
        else {
            defen = zhuangjia + sanjia * 2;
            for (let l = 0; l < 4; l++) {
                if (l == menfeng)
                        fenpei[l] += defen     + chang * honba + lizhi * 1000;
                else if (l == 0)
                        fenpei[l] -= zhuangjia + chang * (honba / 3);
                else    fenpei[l] -= sanjia    + chang * (honba / 3);
            }
        }
    }

    return {
        carnelianChoice:param._carnelianChoice,
        hupai:      hupai,
        fu:         fu,
        fanshu:     fanshu,
        damanguan:  damanguan,
        defen:      defen + defen2,
        fenpei:     fenpei
    };
}

function hule(shoupai, rongpai, param) {
    param={...param,rule:Jewel.effectiveRule(param.rule,param.jewelIndicators|| (param.baopai?.length?param.baopai:param.rule.jewelIndicators),param.fubaopai)};
    // A drawn pocchi is a wildcard only after riichi. Evaluate every legal
    // replacement and score the best, preserving the physical Jewel bonus.
    if (!param.pocchi && !rongpai && Jewel.wildcard(param.rule,shoupai)) {
        const drawn=shoupai._zimo;
        const base = shoupai.clone().dapai(drawn);
        let best, bestChips = -Infinity;
        for (const suit of ['m','p','s','z']) for (let n=1;n<=(suit==='z'?7:9);n++) {
            if (base._bingpai[suit][n] >= 4) continue;
            const candidate = base.clone().zimo(suit+n);
            const rv = hule(candidate, null, {...param, pocchi: drawn});
            if (!rv || !rv.hupai) continue;
            // Keep the highest point value. On a point tie, choose the largest
            // actual chip receipt, preserving the original physical Jewels.
            const scored = {...rv, shoupai: shoupai.toString(), pocchiAs: suit+n,
                winningTile: suit+n, baojia: null, indicators: param.baopai,
                garnetUra: param.fubaopai || [], fubaopai:param.fubaopai||[]};
            const chips = Jewel.bonus(scored, 0, param.rule.unlockedYaku, param.rule);
            if (!best || rv.defen > best.defen
                || rv.defen === best.defen && chips > bestChips) {
                best = {...rv, pocchiAs: suit+n, pocchi:drawn};
                bestChips = chips;
            }
        }
        return best;
    }


    if (rongpai) {
        if (! rongpai.match(/[\+\=\-]$/)) throw new Error(rongpai);
        rongpai = rongpai.slice(0,2) + rongpai.slice(-1);
    }

    let max;

    let pre_hupai  = get_pre_hupai(param.hupai);
    let post_hupai = get_post_hupai(shoupai, rongpai,
                                    param.baopai, param.fubaopai);
    const physical=rongpai?shoupai.clone().zimo(rongpai):shoupai;
    const items=Jewel.owned(param.rule,physical);
    if(param.pocchi)items.push(...Jewel.gemsFor(param.rule,param.pocchi));
    // All selected Jewels carry their own specified han, replacing red-dora
    // treatment of the physical 0/A markers.
    if(param.rule.gemTiles)post_hupai=post_hupai.filter(y=>y.name!=='赤ドラ');
    const gemHan=items.reduce((n,g)=>n+g.han,0);
    if(gemHan)post_hupai.push({name:'宝石牌',fanshu:gemHan});
    if(param.flowerTiles?.length && param.rule.customFour){const normal=t=>Majiang.Shoupai.normal_pai(t).slice(0,2),dora=[...(param.baopai||[]),...(param.fubaopai||[])].filter(t=>t&&t[0]!=='f').map(t=>Majiang.Shan.zhenbaopai(normal(t)));post_hupai.push(...Flowers.hanLines(param.flowerTiles,param.rule.customFour.flowerRules,Jewel.rawTiles(physical.toString()),normal,dora));}
    else if(param.flowerCount)post_hupai.push({name:'花牌',fanshu:param.flowerCount});
    const eventItems=param.rule.jewelSelectedOnly?items.filter(g=>param.rule.gemSelection?.includes(g.id)):items;
    if((param.rule.nekkyou?new Set(eventItems.map(g=>g.id)).size:eventItems.length)>=3&&param.rule.jewelBonus)pre_hupai.push({name:'Jewel',fanshu:1});
    if(param.rule.fullJewel&&Jewel.full(param.rule.jewelSelectedOnly?{...param.rule,gemTiles:Object.fromEntries(Object.entries(param.rule.gemTiles).filter(([t,g])=>param.rule.gemSelection?.includes(g.id)))}:param.rule,eventItems))pre_hupai=[{name:'フルジュエル',fanshu:'*'},...pre_hupai.filter(y=>typeof y.fanshu==='string')];
    param={...param,_jewelItems:items};
    const scoringRule={...param.rule,_turquoise:items.some(g=>g.effect==='turquoise')};

    let candidates=hule_mianzi(shoupai,rongpai);
    if(scoringRule._turquoise && physical._fulou.length && !physical._fulou.some(m=>(m.match(/[0-9A-G]/g)||[]).length===4)) {
        const flat=physical.clone();
        for(const m of flat._fulou)for(const n of Majiang.Shoupai.normal_pai(m).match(/[0-9]/g)||[])flat._bingpai[m[0]][+n]++;
        flat._fulou=[];
        candidates=candidates.concat(hule_mianzi_jiulian(flat,Majiang.Shoupai.normal_pai(rongpai||flat._zimo+'_')));
    }
    for (let mianzi of candidates) {

        let hudi  = get_hudi(mianzi, param.zhuangfeng, param.menfeng,
                             scoringRule);
        let hupai = get_hupai(mianzi, hudi, pre_hupai, post_hupai, param.rule);
        if(param.openRon && rongpai)hupai=[{name:'オープンリーチ放銃',fanshu:'*'},...hupai.filter(y=>typeof y.fanshu==='string')];
        let rv    = get_defen(hudi.fu, hupai, rongpai, param);
        rv.blackChips=Jewel.blackChips(Jewel.rawTiles(physical.toString()).map(p=>Majiang.Shoupai.normal_pai(p)),mianzi);
        rv.badOpen=param.rule.nekkyou&&param.hupai.lizhi>=3&&mianzi.some(m=>/!/.test(m)&&(/^[mpsz](\d)\1(?:\1)?[+=_\-]!$/.test(m)||/^[mps]\d\d[+=_\-]!\d$/.test(m)||/^[mps](?:123[+=_\-]!|7[+=_\-]!89)$/.test(m)));
        rv.carnelianChoice=rv.carnelianChoice||null;

        if (! max || rv.defen > max.defen
            || rv.defen == max.defen
                && (! rv.fanshu || rv.fanshu > max.fanshu
                    || rv.fanshu == max.fanshu && rv.fu > max.fu)) max = rv;
    }

    return max;
}

function hule_param(param = {}) {

    let rv = {
        rule:           param.rule       ?? Majiang.rule(),
        jewelChoice:    param.jewelChoice,
        jewelIndicators:param.jewelIndicators,
        pocchi:param.pocchi,
        openRon:        param.openRon ?? false,
        zhuangfeng:     param.zhuangfeng ?? 0,
        menfeng:        param.menfeng    ?? 1,
        hupai: {
            lizhi:      param.lizhi      ?? 0,
            yifa:       param.yifa       ?? false,
            qianggang:  param.qianggang  ?? false,
            lingshang:  param.lingshang  ?? false,
            haidi:      param.haidi      ?? 0,
            tianhu:     param.tianhu     ?? 0
        },
        baopai:         param.baopai   ? [].concat(param.baopai)   : [],
        fubaopai:       param.fubaopai ? [].concat(param.fubaopai) : null,
        jicun: {
            changbang:  param.changbang  ?? 0,
            lizhibang:  param.lizhibang  ?? 0
        }
    };

    return rv;
}

module.exports = {
    hule:        hule,
    hule_param:  hule_param,
    hule_mianzi: hule_mianzi,
};



},
"vendor/majiang-core/lib/player.js":function(module,exports,require){
/*
 *  Majiang.Player
 */
"use strict";

const Majiang = {
    Shoupai: require("vendor/majiang-core/lib/shoupai.js"),
    He:      require("vendor/majiang-core/lib/he.js"),
    Game:    require("vendor/majiang-core/lib/game.js"),
    Board:   require("vendor/majiang-core/lib/board.js"),
    Util:    Object.assign(require("vendor/majiang-core/lib/xiangting.js"),
                           require("vendor/majiang-core/lib/hule.js"))
};

module.exports = class Player {

    constructor() {
        this._model = new Majiang.Board();
    }

    action(msg, callback) {

        this._callback = callback;

        if      (msg.kaiju)    this.kaiju  (msg.kaiju);
        else if (msg.qipai)    this.qipai  (msg.qipai);
        else if (msg.zimo)     this.zimo   (msg.zimo);
        else if (msg.dapai)    this.dapai  (msg.dapai);
        else if (msg.fulou)    this.fulou  (msg.fulou);
        else if (msg.gang)     this.gang   (msg.gang);
        else if (msg.gangzimo) this.zimo   (msg.gangzimo, true)
        else if (msg.kaigang)  this.kaigang(msg.kaigang);
        else if (msg.hule)     this.hule   (msg.hule);
        else if (msg.pingju)   this.pingju (msg.pingju);
        else if (msg.jieju)    this.jieju  (msg.jieju);
    }

    get shoupai() { return this._model.shoupai[this._menfeng] }
    get he()      { return this._model.he[this._menfeng]      }
    get shan()    { return this._model.shan                   }
    get hulepai() {
        return Majiang.Util.xiangting(this.shoupai) == 0
                && Majiang.Util.tingpai(this.shoupai)
            || [];
    }
    get model()    { return this._model  }
    set view(view) { this._view = view   }
    get view()     { return this._view   }

    kaiju(kaiju) {
        this._id   = kaiju.id;
        this._rule = kaiju.rule;
        this._model.kaiju(kaiju);
        if (this._view) this._view.kaiju(kaiju.id);

        if (this._callback) this.action_kaiju(kaiju);
    }

    qipai(qipai) {
        this._model.qipai(qipai);
        this._menfeng   = this._model.menfeng(this._id);
        this._diyizimo  = true;
        this._n_gang    = 0;
        this._neng_rong = true;
        if (this._view) this._view.redraw();

        if (this._callback) this.action_qipai(qipai);
    }

    zimo(zimo, gangzimo) {
        this._model.zimo(zimo);
        if (gangzimo) this._n_gang++;
        if (this._view) {
            if (gangzimo) this._view.update({ gangzimo: zimo });
            else          this._view.update({ zimo: zimo });
        }

        if (this._callback) this.action_zimo(zimo, gangzimo);
    }

    dapai(dapai) {

        if (dapai.l == this._menfeng) {
            if (! this.shoupai.lizhi) this._neng_rong = true;
        }

        this._model.dapai(dapai);
        if (this._view) this._view.update({ dapai: dapai });

        if (this._callback) this.action_dapai(dapai);

        if (dapai.l == this._menfeng) {
            this._diyizimo = false;
            if (this.hulepai.find(p=> this.he.find(p))) this._neng_rong = false;
        }
        else {
            let normalized=Majiang.Shoupai.normal_pai(dapai.p);
            let s=normalized[0], n=+normalized[1];
            if (this.hulepai.find(p=> p == s+n)) this._neng_rong = false;
        }
    }

    fulou(fulou) {
        this._model.fulou(fulou);
        if (this._view) this._view.update({ fulou: fulou });

        if (this._callback) this.action_fulou(fulou);

        this._diyizimo = false;
    }

    gang(gang) {
        this._model.gang(gang);
        if (this._view) this._view.update({ gang: gang });

        if (this._callback) this.action_gang(gang);

        this._diyizimo = false;
        if (gang.l != this._menfeng && ! gang.m.match(/^[mpsz][0-9A-G]{4}$/)) {
            let normalized=Majiang.Shoupai.normal_pai(gang.m[0]+gang.m.slice(-1));
            let s=normalized[0], n=+normalized[1];
            if (this.hulepai.find(p=> p == s+n)) this._neng_rong = false;
        }
    }

    kaigang(kaigang) {
        this._model.kaigang(kaigang);
        if (this._view) this._view.update({ kaigang: kaigang });
    }

    hule(hule) {
        this._model.hule(hule);
        if (this._view) this._view.update({ hule: hule });
        if (this._callback) this.action_hule(hule);
    }

    pingju(pingju) {
        this._model.pingju(pingju);
        if (this._view) this._view.update({ pingju: pingju });
        if (this._callback) this.action_pingju(pingju);
    }

    jieju(paipu) {
        this._model.jieju(paipu);
        this._paipu = paipu;
        if (this._view) this._view.summary(paipu);
        if (this._callback) this.action_jieju(paipu);
    }

    get_dapai(shoupai) {
        return Majiang.Game.get_dapai(this._rule, shoupai);
    }
    get_chi_mianzi(shoupai, p) {
        return Majiang.Game.get_chi_mianzi(this._rule, shoupai, p,
                                           this.shan.paishu);
    }
    get_peng_mianzi(shoupai, p) {
        return Majiang.Game.get_peng_mianzi(this._rule, shoupai, p,
                                            this.shan.paishu);
    }
    get_gang_mianzi(shoupai, p) {
        return Majiang.Game.get_gang_mianzi(this._rule, shoupai, p,
                                            this.shan.paishu, this._n_gang);
    }
    allow_lizhi(shoupai, p) {
        return Majiang.Game.allow_lizhi(this._rule, shoupai, p,
                                        this.shan.paishu,
                                        this._model.defen[this._id]);
    }
    allow_hule(shoupai, p, hupai) {
        hupai = hupai || shoupai.lizhi || this.shan.paishu == 0;
        return Majiang.Game.allow_hule(this._rule, shoupai, p,
                                       this._model.zhuangfeng, this._menfeng,
                                       hupai, this._neng_rong);
    }
    allow_pingju(shoupai) {
        return Majiang.Game.allow_pingju(this._rule, shoupai,
                                         this._diyizimo);
    }
    allow_no_daopai(shoupai) {
        return Majiang.Game.allow_no_daopai(this._rule, shoupai,
                                            this.shan.paishu);
    }
}



},
"offline/custom-four.js":function(module,exports,require){
'use strict';
const TileChips=require("offline/tile-chips.js"),Special=require("offline/special-rules.js"),Flowers=require("offline/four-flowers.js"),J=require("offline/jewels.js");
const BASES=['m5','p5','s5','z5'],MARKERS=['0','A','B','C'];
function integer(v,min,max,label){if(!Number.isSafeInteger(v)||v<min||v>max)throw Error(label+'は'+min+'〜'+max+'の整数です');return v;}
function text(v,label){if(typeof v!=='string')throw Error(label+'が不正です');v=v.trim().replace(/\s+/g,' ');if(!v||[...v].length>40||/[\u0000-\u001f\u007f]/.test(v))throw Error(label+'は1〜40文字です');return v;}
function validate(value){if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1)throw Error('カスタムルールの形式が不正です');const name=text(require("offline/result-rules.js").ruleName(value.name),'ルール名'),tiles=[],seen=new Set();if(!Array.isArray(value.tiles)||value.tiles.length>16)throw Error('牌の設定が不正です');for(const t of value.tiles){if(!t||!BASES.includes(t.base))throw Error('設定できる牌は五萬・五筒・五索・白ポッチです');const slot=integer(t.slot,0,3,'牌の位置'),key=t.base+':'+slot;if(seen.has(key))throw Error('同じ牌位置が重複しています');seen.add(key);tiles.push({base:t.base,slot,name:text(t.name,'牌の名前'),chips:integer(t.chips,0,1000,'祝儀枚数'),...(t.color===undefined?{}:{color:TileChips.color(t.color)})});}tiles.sort((a,b)=>BASES.indexOf(a.base)-BASES.indexOf(b.base)||a.slot-b.slot);const rankChips=value.rankChips??[50,25,-25,-50];if(!Array.isArray(rankChips)||rankChips.length!==4||rankChips.some(n=>!Number.isSafeInteger(n)||Math.abs(n)>10000)||rankChips.reduce((a,b)=>a+b)!==0)throw Error('順位祝儀は4人分・合計0の整数にしてください');const gemSelection=value.gemSelection??[];J.configure(gemSelection);const gemMode=value.gemMode??'normal';if(!['normal','hard'].includes(gemMode))throw Error('宝石モードが不正です');return {version:1,name,tiles,gemSelection:gemSelection.slice(),gemMode,flowerCopies:Special.flowers(value.flowerCopies),flowerRules:Flowers.validate(value.flowerRules),noDeadWall:Special.flag(value,'noDeadWall'),homeRun:Special.flag(value,'homeRun'),tileChips:TileChips.validate(value.tileChips),ippatsuChips:integer(value.ippatsuChips??1,0,1000,'一発祝儀'),uraChips:integer(value.uraChips??1,0,1000,'裏ドラ祝儀'),coldChips:integer(value.coldChips??0,0,1000,'コールド祝儀'),tobiChips:integer(value.tobiChips??10,0,1000,'トビ賞'),rankChips:rankChips.slice()};}
function gems(value){const c=validate(value),out={};for(const t of c.tiles){const token=t.base[0]+MARKERS[t.slot];out[token]={id:'custom-'+t.base+'-'+t.slot,name:t.name,base:t.base,han:t.base==='z5'?0:1,effect:'fixed',chips:t.chips,pocchi:t.base==='z5',custom:true,...(t.color?{color:t.color}:{})};}const chosen=J.configure(c.gemSelection);for(const g of Object.values(chosen))for(const [t,x]of Object.entries(out))if(x.base===g.base)delete out[t];return {...out,...chosen};}
function example(){return validate({version:1,name:'オススメ黒船風ルール',tiles:['m5','p5','s5'].flatMap(base=>['金','プラチナ','マリン'].map((name,slot)=>({base,slot,name,chips:[2,4,6][slot]}))),ippatsuChips:2,uraChips:2,coldChips:4,tobiChips:10,rankChips:[20,5,-5,-20]});}
module.exports={validate,gems,example,BASES,MARKERS};


},
"offline/special-rules.js":function(module,exports,require){
'use strict';
// Optional mechanics shared by the three- and four-player engines.
function flag(value,key){if(value[key]!==undefined&&typeof value[key]!=='boolean')throw Error(key+' の設定が不正です');return value[key]===true;}
function flowers(value){const n=value??0;if(![0,1,2].includes(n))throw Error('花牌は0・4・8枚です');return n;}
function homeRunFactor(status,winner,payer,busted){const all=status.every((v,i)=>i===winner||!v&&busted.includes(i));if(status[winner]&&all)return 6;return (status[winner]?2:1)*(!status[payer]&&busted.includes(payer)?2:1);}
function homeRunNext(status,winners,losers){return status.map((value,id)=>winners.includes(id)?true:losers.includes(id)?false:value);}
function candidates(M,J,hand,playable){const counts=new Map();for(const t of J.rawTiles(hand.toString())){const n=M.Shoupai.normal_pai(t).slice(0,2);counts.set(n,(counts.get(n)||0)+1);}const out=[];for(const s of ['m','p','s','z'])for(let n=1;n<=(s==='z'?7:9);n++){const t=s+n;if(!playable(t)||(counts.get(t)||0)>=4)continue;const h=hand.clone();h._bingpai[s][n]++;out.push([t,h]);}return out;}
function mightyShanten(M,J,hand,playable){let best=13;for(const [,h] of candidates(M,J,hand,playable)){best=Math.min(best,M.Util.xiangting(h));if(best===-1)break;}return best;}
function mightyWaits(M,J,hand,playable){if(hand._zimo)return [];const out=new Set();for(const [,h] of candidates(M,J,hand,playable)){for(const t of M.Util.tingpai(h)||[]){if(!playable(t))continue;try{const x=h.clone().zimo(t);const count=J.rawTiles(x.toString()).map(t=>M.Shoupai.normal_pai(t).slice(0,2)).filter(v=>v===t).length;if(count<=4&&M.Util.xiangting(x)<0)out.add(t);}catch{}}}return [...out].sort();}
module.exports={flag,flowers,homeRunFactor,homeRunNext,candidates,mightyShanten,mightyWaits};

},
"offline/result-rules.js":function(module,exports,require){
'use strict';
const H=require("offline/sanma/variants.js");
const ruleName=value=>typeof value==='string'?(['三麻DAN','DAN','DAN風・牌構成'].includes(value.trim())?'オススメ黒船風ルール':value.replace(/DAN/gi,'黒船')):value;
const name=value=>typeof value==='string'?ruleName(value).trim().slice(0,80):'';
const meta=(game,type,ruleName='')=>({version:1,game,type,...(type==='custom'?{name:ruleName}:{})});
function four(rule){
 if(!rule||typeof rule!=='object')return meta('four','unknown');
 if(name(rule.customFour?.name))return meta('four','custom',name(rule.customFour.name));
 if(rule.nekkyou===undefined&&rule.gemTiles&&Array.isArray(rule.gemSelection))return meta('four','normal');
 if(typeof rule.nekkyou==='boolean')return meta('four',rule.nekkyou?'hard':'normal');
 return meta('four','unknown');
}
function sanma(options){
 if(!options||typeof options!=='object')return meta('sanma','unknown');
 const ruleName=name(options.customRuleName||options.customSanma?.name||options.customRule?.name||options.ruleName);
 if(ruleName)return {...meta('sanma','custom',ruleName),...(options.customSanma?.scoring==='points'?{scoring:'points'}:{})};
 if(options.preset==='dan')return meta('sanma','custom','オススメ黒船風ルール');
 let house;try{house=H.validate(options.house);}catch{return meta('sanma','unknown');}
 const flowers={spring:'linked',summer:'rank',autumn:'dora',winter:'alice',...options.flowerRules},pocchi=options.pocchiTypes??(options.whitePocchi===false?[]:[options.pocchiType||'normal']);
 const common=(options.flowerCopies??1)===1&&!options.pocchiIppatsuDice&&Array.isArray(pocchi)&&pocchi.length===1&&pocchi[0]==='normal';
 const same=(a,b)=>Object.entries(b).every(([k,v])=>a[k]===v);
 if(common&&same(house,H.DEFAULTS)&&same(flowers,{spring:'linked',summer:'rank',autumn:'dora',winter:'alice'}))return meta('sanma','normal');
 if(common&&same(house,H.PRESET)&&same(flowers,{spring:'tulip',summer:'rank',autumn:'double',winter:'dice'}))return meta('sanma','jewel');
 return meta('sanma','custom','');
}
function validate(value,game){
 if(!value||value.version!==1||value.game!==game||!['normal','hard','jewel','custom','unknown'].includes(value.type)||game==='four'&&value.type==='jewel'||game==='sanma'&&value.type==='hard')return null;
 return {...meta(game,value.type,name(value.name)),...(game==='sanma'&&value.scoring==='points'?{scoring:'points'}:{})};
}
const key=r=>r.type==='custom'?'custom:'+r.name:r.type;
function label(r){return r.type==='custom'?'カスタムルール（'+(r.name||'名称未設定')+'）':r.type==='unknown'?'ルール不明（旧記録）':r.game==='four'?(r.type==='hard'?'宝石（ハードモード）':'宝石（通常）'):(r.type==='jewel'?'五等サンマ（宝石麻雀ルール）':'五等サンマ（通常）');}
function infer(game,rows){
 const count=game==='four'?4:3;if(!Array.isArray(rows)||rows.length!==count||new Set(rows.map(r=>r.id)).size!==count||new Set(rows.map(r=>r.rank)).size!==count||rows.some(r=>!Number.isInteger(r.rank)||r.rank<1||r.rank>count||!Number.isFinite(r.rankChips)))return null;
 const ranks=rows.slice().sort((a,b)=>a.rank-b.rank),signature=ranks.map(r=>r.rankChips).join(',');
 const type=game==='four'?signature==='50,25,-25,-50'?'normal':signature==='15,5,-5,-15'?'hard':null:signature==='20,0,-20'?'jewel':signature==='10,0,-10'||signature==='20,-10,-10'?'normal':null;
 return type?meta(game,type):null;
}
module.exports={ruleName,four,sanma,validate,key,label,infer};


},
"offline/sanma/variants.js":function(module,exports,require){
'use strict';
// Every field is independently selectable; omitted fields retain the original rules.
const FIELDS={
 fiveSet:{label:'5筒・5索の構成',values:['original','mixed'],labels:['金2・赤2（従来）','黒2・赤1・金1（赤1枚・金2枚祝儀）'],value:'original'},
 rankOnly:{label:'完全順位戦：点棒の持ち点差を精算しない',value:false},
 fixedUma:{label:'順位チップを +20／0／−20 にする',value:false},
 southExtension:{label:'東風終了時トップ4万点未満なら南入・南場サドンデス',value:false},
 agariYame:{label:'オーラスの親トップ和了で強制終了',value:false},
 bustAtZero:{label:'0点ちょうどでもトビにする',value:true},
 honbaRon:{label:'ロンの1本場',values:[1000,2000],labels:['1,000点（ツモ各1,000点）','2,000点（ツモ各1,000点）'],value:1000},
 notenPool:{label:'ノーテン罰符（場）',values:[2000,4000],labels:['2,000点','4,000点'],value:2000},
 northExtended:{label:'手牌の北を字一色・萬子混一色でも使用可／北は打牌不可',value:false},
 nukiRon:{label:'北抜きへの役満ロン（自分が北を抜いていると不可）',value:false},
 flowerUra:{label:'裏表示の華もリーチ和了者に効果',value:false},
 tableTulip:{label:'春チューリップ：萬子2・華3、1段のみ、保証なし',value:false},
 autumnColoredOnly:{label:'秋の倍増は赤金自体の翻数・祝儀だけ',value:false},
 ippatsuChips:{label:'通常の一発祝儀',values:[0,1],labels:['なし','1枚'],value:1},
 uraChips:{label:'裏ドラ1翻につき祝儀1枚',value:true},
 instantIncludesIppatsu:{label:'即ポッチ3枚に一発の祝儀を含む',value:false},
 instantPocchi:{label:'即ポッチは祝儀3枚＋出目金2個／通常白ポッチは出目金なし',value:false},
 fourFlowerOwn:{label:'4華出目金は4種類すべて自分で抜いた場合だけ',value:false},
 fourNorthEight:{label:'抜き北4枚は合計8翻＋祝儀4枚＋出目金',value:false},
 stackFourSets:{label:'4華4北の100枚オールを他の祝儀に加算',value:false},
 heavenFifty:{label:'天和・地和は追加50枚オール',value:false},
 tableTobi:{label:'トビ賞3枚（トバした和了者へ）',value:false},
 tobiDouble:{label:'トビが発生した局の和了祝儀を2倍（ダブロンは両者）',value:false},
 shuba:{label:'シュバリーチ：各家1ゲーム1回（5,000点／オープン複合6,000点）',value:false},
 lowPointRiichi:{label:'持ち点不足でリーチ可（通常0点／オープン1,000点／シュバ4,000点／オープンシュバ6,000点から）',value:true},
 openCost:{label:'オープンリーチ供託',values:[1000,2000],labels:['1,000点','2,000点'],value:1000},
 tableRiichi:{label:'フリテン通常リーチ可・オープンは2軒目まで',value:false},
 riichiPass:{label:'リーチ後のロン見逃しを許可（ポッチツモは強制）',value:false},
 lastRiichi:{label:'ツモ番のないリーチを許可',value:true},
 openPushYakuman:{label:'オープンへの非リーチ者の放銃は役満（リーチ後は通常精算）',value:false},
 fiveMangan:{label:'夏の5倍満を許可',value:true},
 excessChips:{label:'数え役満の15翻目以降を1翻1枚の祝儀に加算',value:false},
 doubleYakuman:{label:'異なる本役満の複合を最大ダブルにする',value:false},
 pao:{label:'大三元・大四喜のパオを採用',value:true},
 kokushiRobClosed:{label:'国士無双の暗槓ロンを許可',value:false},
 unlimitedKan:{label:'槓回数の上限なし（残り1枚以下は槓不可）',value:false},
 closedKanHan:{label:'暗槓1組につき和了時1翻加算',value:false},
 nagashi:{label:'流し役満を採用（ポン・カン・リーチ・鳴かれで不成立）',value:false},
 localTriplets:{label:'三風2翻・三連刻2翻・四連刻役満',value:false},
 openChantaReduction:{label:'チャンタ4→2翻・純チャン6→4翻の食い下がり',value:false},
 quadPairs:{label:'4・8・12枚使い七対子を4翻・8翻・本役満にする',value:false},
 lastDice:{label:'海底・河底の和了で出目金',value:true},
 winterRonPayer:{label:'ロン時の冬サイコロ祝儀の支払元',value:'discarder',values:['all','discarder'],labels:['全員（和了者以外）','放銃者のみ']},
 ronDicePayer:{label:'ロン時のサイコロ祝儀の支払元',value:'all',values:['all','discarder'],labels:['全員（和了者以外）','放銃者のみ']},
 separateDice:{label:'成立した出目金の条件ごとに振る（複合役満は2回）',value:false},
 allStar:{label:'門前で山の赤金5をすべて使用して出目金',value:false},
 smallWheel:{label:'小車輪：混一色七対子を6翻にする',value:false},
 riichiOnly:{label:'リーチのみ・リーヅモのみ役満（条件付き）',value:false},
};
const DEFAULTS=Object.fromEntries(Object.entries(FIELDS).map(([k,v])=>[k,v.value]));
const PRESET={...DEFAULTS,fiveSet:'mixed',fixedUma:true,rankOnly:true,southExtension:true,agariYame:true,bustAtZero:false,honbaRon:2000,notenPool:4000,northExtended:true,nukiRon:true,flowerUra:true,tableTulip:true,autumnColoredOnly:true,instantPocchi:true,instantIncludesIppatsu:true,fourFlowerOwn:true,fourNorthEight:true,stackFourSets:true,heavenFifty:true,tableTobi:true,tobiDouble:true,shuba:true,openCost:2000,tableRiichi:true,riichiPass:true,lastRiichi:false,openPushYakuman:true,fiveMangan:false,excessChips:true,doubleYakuman:true,pao:false,kokushiRobClosed:true,unlimitedKan:true,closedKanHan:true,nagashi:true,localTriplets:true,openChantaReduction:true,quadPairs:true,separateDice:true,lastDice:false,allStar:true,smallWheel:true,riichiOnly:true};
function validate(value={}){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('追加ルールが不正です');const result={...DEFAULTS};for(const [k,v]of Object.entries(value)){const f=FIELDS[k];if(!f)throw Error('未対応の追加ルールです：'+k);if(f.pending&&v===true)throw Error(f.label+'は条件確認中です');if(f.values?!f.values.includes(v):typeof v!=='boolean')throw Error(f.label+'の設定が不正です');result[k]=v;}if(value.tobiDouble===undefined&&value.tableTobi)result.tobiDouble=true;return result;}
module.exports={FIELDS,DEFAULTS,PRESET,validate};


},
"offline/replay.js":function(module,exports,require){
'use strict';
module.exports=function(E){
 const TileChips=require("offline/tile-chips.js");
 const {M,J}=E,clone=x=>x===undefined?null:JSON.parse(JSON.stringify(x)),schema='houseki-mahjong-replay',version=1;
 const EFFECTS={fixed:'基本祝儀にchips枚を加算',lapis:'和了の最終翻数が祝儀枚数',amethyst:'基本祝儀+1、祝儀倍率は通常2の使用枚数乗。ハードモードは1+使用枚数',pearl:'翻数2倍、祝儀+3',turquoise:'祝儀+4、食い下がりなし、副露後リーチ可（打牌後にも効果牌が必要）',black:'么九牌を祝儀化。タンヤオ5、暗刻5、暗槓10',garnet:'ドラ表示の数牌の最大数字。字牌の場合は裏表示を参照',crystal:'和了牌の数字。字牌0',tourmaline:'和了前持ち点の万・千・百の最大数字。ハードモードの0点は10',gane:'ガーネットとクリスタルの高い方',carnelian:'祝儀優先は-1翻+5枚、翻優先は+5翻-1枚'};
 function rules4(rule){const settings=clone(rule);delete settings.jewelIndicators;delete settings.jewelInherited;return {settings,mode:rule.customFour?'カスタム：'+rule.customFour.name:rule.nekkyou?'ハードモード':'通常',gemTiles:Object.fromEntries(Object.entries(rule.gemTiles||{}).map(([token,g])=>[token,{...clone(g),description:EFFECTS[g.effect],wildcard:g.pocchi?(g.id==='gold-pocchi'?'役ありテンパイでツモ時、万能（副露可）':'リーチ後ツモ時、万能'):null}])),summary:rule.customFour?['カスタム：'+rule.customFour.name,'東風、25000点開始、55000点コールド、1本場1500点','特殊な5は各1翻、選択宝石 '+(rule.customFour.gemSelection?.length||0)+'種、花牌 '+((rule.customFour.flowerCopies||0)*4)+'枚'+(rule.customFour.noDeadWall?'、王牌なし':'')+(rule.customFour.homeRun?'、満塁ホームラン':''),'一発1翻につき'+rule.customFour.ippatsuChips+'枚、裏ドラ1翻につき'+rule.customFour.uraChips+'枚','順位祝儀 '+rule.customFour.rankChips.join('/')+'、トビ '+rule.customFour.tobiChips+'枚、コールド '+rule.customFour.coldChips+'枚オール','牌別祝儀：'+TileChips.summary(rule.customFour.tileChips),'Jewel・フルジュエル・抽選祝儀手役は不採用']:['東風、25000点開始、55000点コールド、東と西は場風牌','1本場1500点、切り上げ満貫、槓ドラ先めくり','順位祝儀 '+(rule.nekkyou?'+15/+5/-5/-15、トビ5枚、コールド3枚オール':'＋50/＋25/−25/−50、トビ10'),'通常祝儀はロン放銃者払い・ツモ各家払い',rule.nekkyou?'全役解放：5枚役＝一盃口・一気通貫・三色同順・混一色・鳴き清一色・七対子・対々和・三暗刻・チャンタ・愚形オープン。10枚役＝三色同刻・門前清一色・二盃口・純チャン。アメジスト等の倍率適用前':'祝儀手役は '+rule.unlockedYaku+'、基本祝儀+5。アメジスト等の倍率適用前','親和了・テンパイ流局後の任意親流しあり。本場0へ。CPUも選択','フルジュエル：採用数牌宝石を全使用、ポッチ2種類以上。Jewel：通常は効果適用される宝石3枚以上、ハードモードは宝石3種類以上、1翻']};}
 function rules3(g){const S=E.Sanma;const fields=Object.fromEntries(Object.entries(S.H.FIELDS).map(([key,f])=>[key,{value:g.options.house[key],label:f.label,selected:f.values?f.labels[f.values.indexOf(g.options.house[key])]:g.options.house[key]}]));return {settings:clone(g.options),engineRule:clone(g.rule),house:fields,pocchi:S.POCCHI,pocchiNames:S.POCCHI_NAMES,flowerNames:S.FLOWERS,summary:g.options.customSanma?S.Custom.describe(g.options.customSanma): ['東風35000点開始、萬子2〜8を除く、華は抜き牌、30符固定、ツモ損なし','人和なし。親流しなし。槓ドラ先めくり。持ち点・チップは別計算','北抜きと華抜き、リーチ/オープン/シュバの採用はsettings参照','ポッチ：normal通常/reverse支払い/double倍受取/reverseDouble倍支払い。リーチ後ツモで万能','シュバは各家1ゲーム1回、受取2倍。トビ倍払い有効時、ツモは飛んだ支払者のみ2倍、シュバと重複','春 linked=春枚数×華総数の差分即時祝儀、fixed=抜き時1枚、tulip=リーチ和了時チューリップ、off=なし','夏 rank=打点ランク上昇、han=加翻。秋 dora=5筒索加翻、chips=祝儀、double=5筒索打点祝儀倍','冬 alice=アリス、tulip=チューリップ、chips=1効果あたり2枚、dice=1効果あたりサイコロ1個。ロンの支払元はwinterRonPayer参照','点数・役・追加祝儀の細則はhouseの全項目を参照。通常麻雀の標準ルールだけでは評価しない']};}
 function notation(gems={}){const tiles={};for(const s of ['m','p','s','z'])for(let n=1;n<=(s==='z'?7:9);n++)tiles[s+n]={normal:s+n,name:s==='z'?['','東','南','西','北','白','發','中'][n]:n+({m:'萬',p:'筒',s:'索'}[s])};for(const [t,g]of Object.entries(gems))tiles[t]={normal:g.base,name:g.name,gemId:g.id,...(g.pocchiType?{pocchiType:g.pocchiType}:{}),...(g.color?{color:g.color}:{})};return {roundNumbers:'四麻はhand=0が東1局、wind=0東/1南。サンマはhand=1東1局、4南1局。seat=0東/1南/2西/3北。playerIdは風席ではなく固定ID',suits:{m:'萬子',p:'筒子',s:'索子',z:'字牌',f:'華'},tiles,handFormat:'m123p456s789z11,p123- は手牌と副露。逗点以降は副露。牌文字A/B/C/D/E/F/G/0は特殊牌。D/Eは3、F/Gは7、0/A/B/Cは5へ正規化し、字牌はnormalを参照',suffixes:{_:'ツモ切り（手牌末尾のツモ牌にも使用）','*':'リーチ宣言','+':'下家から（四麻の相対方向記号。サンマはfromとactorを優先）','=':'対面から','-':'上家から（河では鳴かれた印にも使用）'},seatMapping:'全playerIdは対局開始時の固定ID。四麻の生ログlはその局の風席。各決定のplayerIdsBySeatで変換。サンマは固定ID',unknown:'decision.viewには本人の手牌と公開情報のみ。他家の伏せ手牌・山・未公開裏ドラを含めない'};}
 function create(){return {startedAt:new Date().toISOString(),seq:0,events:[],decisions:[]};}
 function event(record,type,data){record.events.push({seq:++record.seq,type,data:clone(data)});}
 function decision(record,playerId,controller,reply,legal,view){record.decisions.push({seq:++record.seq,playerId,controller,chosen:clone(reply||{}),legalActions:clone(legal),view:clone(view)});}
 function fourView(p){const m=p.model,self=p._menfeng;return {round:{wind:m.zhuangfeng,hand:m.jushu,honba:m.changbang,riichiSticks:m.lizhibang},playerIdsBySeat:clone(m.player_id),seat:self,hand:p.shoupai.toString(),draw:p.shoupai._zimo?.length===2?p.shoupai._zimo:null,riichi:!!p.shoupai.lizhi,points:clone(p.message?.dealerChoice?.points||m.defen),remaining:m.shan?.paishu,indicators:clone(m.shan?.baopai||[]),rivers:m.he.map(h=>clone(h._pai)),melds:m.shoupai.map(h=>clone(h._fulou)),openRiichi:clone(m.openRiichi||[false,false,false,false]),exposedHands:m.shoupai.map((h,l)=>m.openRiichi?.[l]?h.toString():null),trigger:clone(p.message?.dapai||p.message?.gang||null)};}
 function sanmaView(g){return {round:{hand:g.round,dealer:g.dealer,honba:g.honba,riichiSticks:g.sticks},seat:(g.actor-g.dealer+3)%3,hand:g.hands[g.actor].toString(),draw:g.hands[g.actor]._zimo?.length===2?g.hands[g.actor]._zimo:null,riichi:!!g.hands[g.actor].lizhi,phase:g.phase,points:g.points.slice(),chips:g.chips.slice(),remaining:g.wall.length,indicators:g.indicators.slice(),rivers:clone(g.rivers),melds:g.hands.map(h=>clone(h._fulou)),north:g.north.slice(),extractedTiles:clone(g.extractedTiles),danDeposits:clone(g.danDeposits),danSpecial:clone(g.danSpecial),publicWaits:clone(g.publicWaits),flowers:clone(g.flowers),openRiichi:g.openRiichi.slice(),shuba:g.shuba.slice(),shubaUsed:g.shubaUsed.slice(),exposedHands:g.hands.map((h,id)=>g.openRiichi[id]?h.toString():null),trigger:clone(g.last)};}
 function finish(mode,id,players,rules,record,results,raw){const dictionary=notation(mode==='four'?rules.settings.gemTiles:{});if(mode==='sanma'){for(const s of ['p','s']){dictionary.tiles[s+'0']={normal:s+'5',name:['points','bingo'].includes(rules.settings?.customSanma?.scoring)?'赤5'+s:'金5'+s};dictionary.tiles[s+'A']={normal:s+'5',name:'赤5'+s};}for(const [type,t]of Object.entries(rules.pocchi))dictionary.tiles[t]={normal:'z5',name:rules.pocchiNames[type],pocchiType:type};if(rules.settings?.customSanma)Object.assign(dictionary.tiles,notation(rules.engineRule?.gemTiles||{}).tiles);for(let i=1;i<=4;i++)dictionary.tiles['f'+i]={name:rules.flowerNames[i-1],extracted:true};}return {schema,schemaVersion:version,matchId:id,mode,startedAt:record.startedAt,finishedAt:record.finishedAt||(record.finishedAt=new Date().toISOString()),players:clone(players),rules:clone(rules),notation:dictionary,analysisInstructions:['各CPU・人間の打牌を同じ条件で評価する。controllerで識別しplayerIdを指定可能','評価時は対象decisionのviewとlegalActions、ルールのみを使う。後続events・終局後の他家手牌・裏ドラから逆算しない','シャンテン・受入れ・宝石価値・祝儀期待値・順位と持ち点・守備を考慮し、chosenと代替手を比較する','rawPaipu/eventsは再現・検証用の全情報。自動評価結果は含まない。ランダム祝儀の結果と選択の良否を分離する'],events:clone(record.events),decisions:clone(record.decisions),results:clone(results),rawPaipu:clone(raw)};}
 return {clone,create,event,decision,fourView,sanmaView,rules4,rules3,finish};
};


},
"offline/physical.js":function(module,exports,require){
'use strict';
// Separate physical identity from the logical 34 tile types. 0/A are the two
// different selected Jewels of a five. They never add a fifth logical copy.
module.exports=function install(M){
 const S=M.Shoupai, originalValid=S.valid_mianzi;
 S.valid_mianzi=m=>originalValid(S.normal_pai(m))?m:undefined;
 function normalized(hand){const h=hand.clone();for(const s of ['m','p','s','z']){for(const n of s==='z'?[0,8,9,10,11,12]:[0,10,11,12,13,14,15,16])h._bingpai[s][n]=0;}h._zimo=h._zimo?S.normal_pai(h._zimo):null;h._fulou=h._fulou.map(m=>S.normal_pai(m));return h;}
 function available(hand,s,n){const b=hand._bingpai[s],markers=s==='z'?({4:[9],5:[0,10,11,12],6:[8]}[n]||[]):({3:[13,14],5:[0,10,11,12],7:[15,16]}[n]||[]);const a=[];let specials=0;for(const i of markers){const k=b[i]||0;specials+=k;for(let j=0;j<k;j++)a.push(({10:'A',11:'B',12:'C',13:'D',14:'E',15:'F',16:'G'}[i]??String(i)));}for(let j=0;j<b[n]-specials;j++)a.push(String(n));return a;}
 const getDiscard=S.prototype.get_dapai;
 S.prototype.get_dapai=function(check=true){if(this.lizhi)return this._zimo?.length===2?[this._zimo+'_']:null;const legal=getDiscard.call(normalized(this),check);if(!legal)return legal;const out=[];for(const p of legal){if(p.endsWith('_'))out.push(this._zimo+'_');else for(const ch of new Set(available(this,p[0],+p[1])))out.push(p[0]+ch);}return [...new Set(out)];};
 for(const name of ['get_chi_mianzi','get_peng_mianzi','get_gang_mianzi']){
  const original=S.prototype[name];S.prototype[name]=function(p,...args){
   const legal=original.call(normalized(this),p?S.normal_pai(p):p,...args);if(!legal)return legal;const out=[];
   for(const m of legal){
    if(/^[mpsz][0-9]{3}[+=-][0-9]$/.test(m)){
     for(const old of this._fulou)if(S.normal_pai(old)===m.slice(0,5))for(const ch of new Set(available(this,m[0],+m.slice(-1))))out.push(old+ch);
     continue;
    }
    const chars=m.split(''),counts={};for(let n=1;n<=(m[0]==='z'?7:9);n++)for(const ch of available(this,m[0],n))counts[ch]=(counts[ch]||0)+1;
    function expand(i){if(i===chars.length){out.push(chars.join(''));return;}if(!/[0-9]/.test(m[i]))return expand(i+1);
     if(/[+=-]/.test(m[i+1]||'!')){chars[i]=p[1];return expand(i+1);}
     for(const ch of Object.keys(counts))if(counts[ch]&&S.normal_pai(m[0]+ch)[1]===m[i]&&!(i>1&&m[i]===m[i-1]&&ch<chars[i-1])){counts[ch]--;chars[i]=ch;expand(i+1);counts[ch]++;}
    }expand(1);
   }
   return [...new Set(out)];
  };
 }
 return {normalized,available};
};


},
"offline/cpu.js":function(module,exports,require){
'use strict';
const analyzeDefense=require("offline/defense.js"),Profiles=require("offline/cpu-profiles.js"),Search=require("offline/cpu-search.js");
// Deliberately use only our hand, discards, exposed melds and visible indicators.
module.exports=function(M,J){
 const normal=t=>M.Shoupai.normal_pai(t).slice(0,2),legacy=require("offline/cpu-legacy.js")(M,J);
 function context(p){
  const visible=new Map(),physical=new Map(),model=p.model||{},add=t=>{const key=t.slice(0,2);physical.set(key,(physical.get(key)||0)+1);t=normal(t);visible.set(t,(visible.get(t)||0)+1);};
  J.rawTiles(p.shoupai.toString()).forEach(add);
  for(let l=0;l<4;l++){
   for(const t of model.he?.[l]?._pai||[])if(!/[+=-]/.test(t))add(t);
   if(l!==p._menfeng)for(const meld of model.shoupai?.[l]?._fulou||[])J.rawTiles(meld).forEach(add);
  }
  for(const t of model.shan?.baopai||[])add(t);
  const threats=[];for(let l=0;l<4;l++)if(l!==p._menfeng&&model.shoupai?.[l]?.lizhi)threats.push(l);
  const cfg=p.cpuTuning||Profiles.profile(p.cpuLevel||p._rule?.cpuLevel||'standard',p._rule?.nekkyou?'four-hard':'four-standard');
  return {p,cfg,model,visible,physical,threats,left:t=>Math.max(0,4-(visible.get(normal(t))||0)),cache:new Map(),futureCache:new Map()};
 }
 function params(c,hand,choice){return M.Util.hule_param({rule:c.p._rule,menfeng:c.p._menfeng,zhuangfeng:c.model.zhuangfeng||0,lizhi:hand.lizhi?(c.model.openRiichi?.[c.p._menfeng]?3:1):0,baopai:c.model.shan?.baopai||[],jewelChoice:choice});}
 function winValue(c,hand,ron=null,choice){
  const r=M.Util.hule(hand,ron,params(c,hand,choice));if(!r?.defen)return 0;
  const result={...r,shoupai:ron?hand.clone().zimo(ron.slice(0,2)).toString():hand.toString(),winningTile:ron?.slice(0,2)||hand._zimo,indicators:c.model.shan?.baopai||[],baojia:ron?0:null};
  const id=c.model.player_id?.[c.p._menfeng]??c.p._id??0,points=c.model.defen?.[id]??25000;
  const placement=c.cfg.placementEV?Search.placementGain((c.model.player_id||[0,1,2,3]).map(id=>c.model.defen?.[id]??25000),c.p._menfeng,r.fenpei,c.p._rule.nekkyou?[15,5,-5,-15]:[50,25,-25,-50],c.model.jushu):0;
  return r.defen+(J.bonus(result,points,c.p._rule.unlockedYaku,c.p._rule)*(ron?1:3)+placement)*c.cfg.chipValue;
 }
 function gemValue(c,hand){
  const items=J.owned(c.p._rule,hand),indicators=c.model.shan?.baopai||[];
  let chips=0,han=0;for(const g of items){
   han+=g.han;chips+=g.chips;
   if(g.effect==='lapis')chips+=4;
   if(g.effect==='garnet'||g.effect==='gane')chips+=J.garnet(indicators);
   if(g.effect==='crystal')chips+=5;
   if(g.effect==='tourmaline'){const id=c.model.player_id?.[c.p._menfeng]??0,points=c.model.defen?.[id]??25000;chips+=c.p._rule.nekkyou&&points===0?10:Math.max(0,...String(Math.floor(Math.max(0,points)/100)).slice(-3).split('').map(Number));}
   if(g.effect==='pearl')han+=3;
   if(g.effect==='carnelian')han+=3;
   if(g.pocchi&&hand.lizhi)chips+=5;
  }
  const amethysts=items.filter(g=>g.effect==='amethyst').length;chips*=c.p._rule.nekkyou?1+amethysts:2**amethysts;
  return Math.min(100,han*5+chips*2+(items.length>=3?8:0)+(J.full(c.p._rule,items)?50:0));
 }
 function evaluate(c,hand){
  const key=hand.toString();if(c.cache.has(key))return c.cache.get(key);
  const n=M.Util.xiangting(hand),waits=n>=0?M.Util.tingpai(hand):[],ukeire=waits.reduce((v,t)=>v+c.left(t),0);
  let predictedWin=0;let value=-n*1000+ukeire*c.cfg.wait+gemValue(c,hand)*c.cfg.gem+(hand.lizhi?c.cfg.riichi:0);
  if(n===0){
   // Score real completed hands, including the selected bonus yaku and gem effects.
   let total=0,weight=0;const gems=Object.keys(c.p._rule.gemTiles||{}),draws=new Map();
   for(const t of waits){const specials=gems.filter(g=>normal(g)===t),unseen=specials.filter(g=>!c.physical.has(g));draws.set(t,Math.max(0,c.left(t)-unseen.length));for(const g of unseen)draws.set(g,1);}
   for(const g of gems){const gem=c.p._rule.gemTiles[g];if(gem.pocchi&&(hand.lizhi||gem.id==='gold-pocchi')&&!c.physical.has(g))draws.set(g,1);}
   for(const [t,left] of draws){if(!left)continue;const complete=hand.clone().zimo(t),v=Math.max(winValue(c,complete,null,'chips'),winValue(c,complete,null,'han'));total+=left*v;weight+=left;if(v&&!waits.includes(normal(t)))value+=left*6;}

   if(weight&&total)predictedWin=total/weight;
   if(weight&&total)value+=Math.min(c.cfg.readyCap,Math.log2(1+total/weight)*c.cfg.ready);
   if(!ukeire)value-=180;
  }
  const result={value,n,ukeire,winValue:predictedWin};c.cache.set(key,result);return result;
 }
 function openDanger(c,t){
  if(c.p.shoupai.lizhi)return 0;
  return c.threats.filter(l=>c.model.openRiichi?.[l]).reduce((n,l)=>{
   const h=c.model.shoupai[l];
   // This hand is public only after an open declaration. Never inspect closed hands.
   if((c.model.he?.[l]?._pai||[]).some(p=>normal(p)===normal(t)))return n;
   const r=M.Util.hule(h,t.slice(0,2)+'_+=-'[(4+c.p._menfeng-l)%4],M.Util.hule_param({rule:c.p._rule,menfeng:l,zhuangfeng:c.model.zhuangfeng||0,lizhi:3}));
   return n+(r?.defen?1:0);
  },0);
 }
 function danger(c,t){
  t=normal(t);return c.threats.reduce((sum,l)=>sum+analyzeDefense({tile:t,visible:c.visible,river:(c.model.he?.[l]?._pai||[]).map(normal),concealedTiles:13-3*(c.model.shoupai?.[l]?._fulou?.length||0)}).score,0);
 }
 function chooseDiscard(c,options){let best=null,value=-Infinity;const ranked=[];
  for(const a of options){const h=c.p.shoupai.clone().dapai(a.reply.dapai),e=evaluate(c,h),risk=danger(c,a.reply.dapai);
   let factor=e.n>0?c.cfg.defense:c.cfg.defenseReady;const id=c.model.player_id?.[c.p._menfeng]??0,points=c.model.defen||[];if(c.cfg.placement&&c.model.jushu>=3&&points.length){const lead=points[id]-Math.max(...points.filter((_,i)=>i!==id));factor*=lead>0?1+c.cfg.placement:1-c.cfg.placement/2;}
   if(c.cfg.tacticalDefense&&c.threats.length)factor=Search.defenseFactor(Math.max(factor,e.n>0?450:120),{enabled:true,shanten:e.n,turn:c.model.he?.[c.p._menfeng]?._pai.length||0,remaining:70-(c.model.he||[]).reduce((v,h)=>v+(h._pai?.length||0),0),dealerThreat:c.threats.includes(0),ownValue:e.winValue});
   const open=openDanger(c,a.reply.dapai);let v=e.value-risk*factor-open*1000000;if(c.cfg.tacticalDefense&&c.threats.length&&e.n>0)v+=e.n*650;ranked.push({a,v,n:e.n,open,h});if(v>value){value=v;best=a;}
  }if(c.cfg.lookaheadWeight||c.cfg.lookaheadValueWeight){const cache=new Map(),unseen=Math.max(1,136-[...c.visible.values()].reduce((v,n)=>v+n,0));ranked.sort((a,b)=>b.v-a.v);const ceiling=ranked[0].v;for(const r of ranked.slice(0,c.cfg.lookaheadValueWeight?2:3)){if(r.open||r.n!==1||r.v<ceiling-300)continue;const k=r.h.toString();if(!cache.has(k))cache.set(k,Search.forecast(r.h,{shanten:M.Util.xiangting,waits:M.Util.tingpai,left:c.left,normal,keep:h=>gemValue(c,h),unseen}).value);r.v+=cache.get(k)*(c.cfg.lookaheadWeight||0);if(c.cfg.lookaheadValueWeight){const wild=Object.keys(c.p._rule.gemTiles||{}).filter(t=>c.p._rule.gemTiles[t].pocchi&&(r.h.menqian||c.p._rule.gemTiles[t].id==='gold-pocchi'));r.v+=Search.valuedForecast(r.h,{shanten:M.Util.xiangting,waits:M.Util.tingpai,left:c.left,normal,keep:h=>gemValue(c,h),unseen,expand:t=>futurePool(c,t),score:(h,t)=>futureValue(c,h,t),wild,scoreBudget:c.cfg.valueBudget||128}).value*c.cfg.lookaheadValueWeight;}}ranked.sort((a,b)=>b.v-a.v);best=ranked[0].a;}if(c.cfg.beginner&&((c.p._beginnerTurns=(c.p._beginnerTurns||0)+1)%3===0)){ranked.sort((a,b)=>b.v-a.v);const second=ranked.slice(1).find(r=>!r.open&&r.n<=ranked[0].n&&r.a.reply.dapai.slice(0,2)!==ranked[0].a.reply.dapai.slice(0,2));if(second)return second.a;}return best;
 }
 function futurePool(c,t){
  const n=normal(t),gems=Object.keys(c.p._rule.gemTiles||{}).filter(g=>g!==n&&normal(g)===n);
  if(t!==n)return [{tile:t,count:Math.max(0,1-(c.physical.get(t)||0)),special:true}];
  return [{tile:n,count:Math.max(0,4-gems.length-(c.physical.get(n)||0)),special:false},...gems.map(g=>({tile:g,count:Math.max(0,1-(c.physical.get(g)||0)),special:true}))];
 }
 function futureValue(c,ready,t){
  const h=ready.clone(),n=normal(t);if(h._bingpai[n[0]][+n[1]]>=4)return 0;
  const id=c.model.player_id?.[c.p._menfeng]??0;if(h.menqian&&(c.model.defen?.[id]??25000)>=1000)h._lizhi=true;
  h.zimo(t);const key=h.toString();if(c.futureCache.has(key))return c.futureCache.get(key);
  let v=winValue(c,h,null,'chips');if(J.has(c.p._rule,h,'carnelian'))v=Math.max(v,winValue(c,h,null,'han'));c.futureCache.set(key,v);return v;
 }
 function openYaku(c,h){
  const text=J.rawTiles(h.toString()).map(normal).join(''),honors=[5,6,7,c.p._menfeng+1,...(c.p._rule['場風牌']||[c.model.zhuangfeng+1])];
  return honors.some(n=>(h._bingpai.z[n]||0)>=3)||h._fulou.some(m=>{m=M.Shoupai.normal_pai(m);return m[0]==='z'&&honors.includes(+m[1]);})||(!text.includes('z')&&!/[19]/.test(text)&&c.p._rule['クイタンあり']!==false)||J.has(c.p._rule,h,'turquoise');
 }
 return function cpu(p,options){
  const level=p.cpuLevel||p._rule?.cpuLevel||'standard';
  if(!p.cpuTuning&&(level==='standard'||level==='expert'&&Profiles.metadata.selected?.[p._rule?.nekkyou?'four-hard':'four-standard']==='baseline'))return legacy(p,options);
  if(!options.length)return {};
  const c=context(p),wins=options.filter(a=>a.reply.hule);
  if(wins.length){const d=p.message?.dapai,ron=d?d.p.slice(0,2)+'_+=-'[(4+d.l-p._menfeng)%4]:null;
   let best=wins[0],value=-Infinity;for(const a of wins){const v=winValue(c,p.shoupai,ron,a.reply.jewelChoice);if(v>value){best=a;value=v;}}return best.reply;
  }
  const discards=options.filter(a=>a.reply.dapai);if(discards.length)return chooseDiscard(c,discards).reply;
  if(p.shoupai.lizhi)return {};
  const base=evaluate(c,p.shoupai);let best=null,value=base.value;
  for(const a of options.filter(a=>a.reply.fulou)){
   if(c.threats.length)continue;const h=p.shoupai.clone().fulou(a.reply.fulou);if(!openYaku(c,h))continue;
   // A call is useful only after its mandatory discard, not just on the 14-tile shape.
   if(!h._zimo)continue; // Avoid speculative open kans without an improvement draw.
   for(const t of h.get_dapai()||[]){const after=h.clone().dapai(t),e=evaluate(c,after);if(e.n>=base.n)continue;const v=e.value-c.cfg.callCost;if(v>value){best=a;value=v;}}
  }
  return best?.reply||{};
 };
};


},
"offline/defense.js":function(module,exports,require){
'use strict';
// A public-information combinatorial risk index, NOT a calibrated deal-in probability.
const kinds=[];for(const s of ['m','p','s','z'])for(let n=1;n<=(s==='z'?7:9);n++)kinds.push(s+n);
const choose2=n=>n*(n-1)/2;
module.exports=function analyze({tile,visible,river=[],concealedTiles=13}){
 if(river.includes(tile))return {score:0,combinations:0,single:0,pairs:0,safe:true};
 const left=t=>Math.max(0,4-(visible.get(t)||0)),total=kinds.reduce((a,t)=>a+left(t),0),u=left(tile),s=tile[0],n=+tile[1];
 let pairs=choose2(u); // Two copies make a shanpon wait; one copy makes a tanki wait.
 const shapes=[];
 if(s!=='z')for(const [a,b,other]of [[n-2,n-1,n-3],[n-1,n+1,null],[n+1,n+2,n+3]]){
  if(a<1||b>9)continue;
  // A ryanmen wait that also wins on an own-discarded tile is furiten.
  if(other>=1&&other<=9&&river.includes(s+other))continue;
  const ways=left(s+a)*left(s+b);pairs+=ways;shapes.push({tiles:[s+a,s+b],ways});
 }
 const h=Math.max(1,Math.min(concealedTiles,total)),single=total?h*u/total:0,pairExpectation=total>1?choose2(h)*pairs/choose2(total):0,expected=single+pairExpectation;
 return {score:expected/(1+expected),combinations:pairs+u,single:u,pairs,shapes,safe:false};
};


},
"offline/cpu-search.js":function(module,exports,require){
'use strict';
// Bounded public-information search. These are heuristic values, not calibrated EVs.
function rankValue(points,self,payout,scale=12000){
 let p=[1];for(let id=0;id<points.length;id++)if(id!==self){const q=1/(1+Math.exp(Math.max(-30,Math.min(30,(points[self]-points[id])/scale))));const next=Array(p.length+1).fill(0);for(let n=0;n<p.length;n++){next[n]+=p[n]*(1-q);next[n+1]+=p[n]*q;}p=next;}
 return p.reduce((v,p,n)=>v+p*payout[n],0);
}
function placementGain(points,self,delta,payout,round){
 if(!points?.length||!delta?.length)return 0;
 const scale=Math.max(4000,16000-3000*Math.min(4,round||0));
 return rankValue(points.map((p,i)=>p+(delta[i]||0)),self,payout,scale)-rankValue(points,self,payout,scale);
}
function defenseFactor(base,{enabled=false,shanten=0,turn=0,remaining=70,ownValue=0,dealerThreat=false}={}){
 if(!enabled)return base;
 // A combinatorial danger index is deliberately not presented as a probability.
 const urgency=Math.min(1,Math.max(0,(turn-5)/12)),distance=Math.min(2,Math.max(0,shanten));
 const reward=Math.min(1,Math.max(0,ownValue/24000));
 return base*(1+urgency+distance*.6+(dealerThreat?.35:0))*(1-reward*.55)*(remaining<12&&shanten===0?.7:1);
}
function forecast(hand,{shanten,waits,left,normal,keep=()=>0,budget=420,unseen=100}){
 if(shanten(hand)!==1||hand.lizhi)return {value:0,nodes:0};
 let sum=0,nodes=0;
 for(const draw of waits(hand)){
  const count=left(draw);if(!count||hand._bingpai[draw[0]][+draw[1]]>=4)continue;
  const full=hand.clone().zimo(draw);let best=0;
  for(const cut of full.get_dapai()||[]){
   if(++nodes>budget)return {value:sum/Math.max(1,unseen),nodes:nodes-1,truncated:true};
   const next=full.clone().dapai(cut);if(shanten(next)!==0)continue;
   const live=waits(next).reduce((v,t)=>v+Math.max(0,left(t)-(normal(t)===normal(draw)?1:0)),0);
   best=Math.max(best,live+Math.min(4,Math.max(0,keep(next))*.04));
  }
  sum+=count*best;
 }
 return {value:sum/Math.max(1,unseen),nodes,truncated:false};
}
// Deterministic stratified integration: exact for short pools, bounded otherwise.
function integrate(pool,score,slots){
 const total=pool.reduce((s,x)=>s+x.count,0);if(!total||slots<1)return 0;
 if(pool.length<=slots)return pool.reduce((s,x)=>s+x.count*score(x.tile),0);
 let sum=0;for(let i=0;i<slots;i++){const ticket=(i+.5)*total/slots;let n=0;for(const x of pool){n+=x.count;if(n>=ticket){sum+=score(x.tile);break;}}}
 return total*sum/slots;
}
function valuedForecast(hand,{shanten,waits,left,normal,keep=()=>0,unseen=100,expand,score,wild=[],budget=420,scoreBudget=128}){
 if(shanten(hand)!==1||hand.lizhi)return {value:0,nodes:0,scoreCalls:0};
 const branches=[];let nodes=0;
 for(const draw of waits(hand)){
  const count=left(draw);if(!count||hand._bingpai[draw[0]][+draw[1]]>=4)continue;
  const full=hand.clone().zimo(draw);let best=null,v=-Infinity;
  for(const cut of full.get_dapai()||[]){
   if(++nodes>budget)break;
   const next=full.clone().dapai(cut);if(shanten(next)!==0)continue;
   const live=waits(next).reduce((s,t)=>s+Math.max(0,left(t)-(normal(t)===normal(draw)?1:0)),0),q=live+Math.min(4,Math.max(0,keep(next))*.04);
   if(q>v){v=q;best=next;}
  }
  if(best)branches.push({draw,count,hand:best});if(nodes>=budget)break;
 }
 let value=0,calls=0;
 const perBranch=Math.max(1,Math.floor(scoreBudget/Math.max(1,branches.length)));
 for(const b of branches){
  const pool=new Map();for(const t of [...waits(b.hand),...wild])for(const x of expand(t))if(x.count>0)pool.set(x.tile,{...x});
  for(const x of pool.values())if(normal(x.tile)===normal(b.draw)){const n=left(normal(b.draw));x.count*=n?Math.max(0,n-1)/n:0;}
  const all=[...pool.values()].filter(x=>x.count>0),special=all.filter(x=>x.special),plain=all.filter(x=>!x.special);
  const slots=Math.min(perBranch,scoreBudget-calls),specialSlots=plain.length?Math.min(special.length,Math.max(1,Math.floor(slots/2))):slots;
  const cache=new Map(),evaluate=t=>{if(cache.has(t))return cache.get(t);if(calls>=scoreBudget)return 0;calls++;const reward=score(b.hand,t);cache.set(t,reward);return reward;};
  value+=b.count*(integrate(special,evaluate,specialSlots)+integrate(plain,evaluate,slots-specialSlots));
 }
 return {value:value/Math.max(1,unseen)**2,nodes:Math.min(nodes,budget),scoreCalls:calls};
}
module.exports={rankValue,placementGain,defenseFactor,forecast,valuedForecast};


},
"offline/cpu-legacy.js":function(module,exports,require){
'use strict';
const analyzeDefense=require("offline/defense.js");
// Deliberately use only our hand, discards, exposed melds and visible indicators.
module.exports=function(M,J){
 const normal=t=>M.Shoupai.normal_pai(t).slice(0,2);
 function context(p){
  const visible=new Map(),physical=new Map(),model=p.model||{},add=t=>{const key=t.slice(0,2);physical.set(key,(physical.get(key)||0)+1);t=normal(t);visible.set(t,(visible.get(t)||0)+1);};
  J.rawTiles(p.shoupai.toString()).forEach(add);
  for(let l=0;l<4;l++){
   for(const t of model.he?.[l]?._pai||[])if(!/[+=-]/.test(t))add(t);
   if(l!==p._menfeng)for(const meld of model.shoupai?.[l]?._fulou||[])J.rawTiles(meld).forEach(add);
  }
  for(const t of model.shan?.baopai||[])add(t);
  const threats=[];for(let l=0;l<4;l++)if(l!==p._menfeng&&model.shoupai?.[l]?.lizhi)threats.push(l);
  return {p,model,visible,physical,threats,left:t=>Math.max(0,4-(visible.get(normal(t))||0)),cache:new Map()};
 }
 function params(c,hand,choice){return M.Util.hule_param({rule:c.p._rule,menfeng:c.p._menfeng,zhuangfeng:c.model.zhuangfeng||0,lizhi:hand.lizhi?(c.model.openRiichi?.[c.p._menfeng]?3:1):0,baopai:c.model.shan?.baopai||[],jewelChoice:choice});}
 function winValue(c,hand,ron=null,choice){
  const r=M.Util.hule(hand,ron,params(c,hand,choice));if(!r?.defen)return 0;
  const result={...r,shoupai:ron?hand.clone().zimo(ron.slice(0,2)).toString():hand.toString(),winningTile:ron?.slice(0,2)||hand._zimo,indicators:c.model.shan?.baopai||[],baojia:ron?0:null};
  const id=c.model.player_id?.[c.p._menfeng]??c.p._id??0,points=c.model.defen?.[id]??25000;
  return r.defen+J.bonus(result,points,c.p._rule.unlockedYaku,c.p._rule)*250*(ron?1:3);
 }
 function gemValue(c,hand){
  const items=J.owned(c.p._rule,hand),indicators=c.model.shan?.baopai||[];
  let chips=0,han=0;for(const g of items){
   han+=g.han;chips+=g.chips;
   if(g.effect==='lapis')chips+=4;
   if(g.effect==='garnet'||g.effect==='gane')chips+=J.garnet(indicators);
   if(g.effect==='crystal')chips+=5;
   if(g.effect==='tourmaline')chips+=5;
   if(g.effect==='pearl')han+=3;
   if(g.effect==='carnelian')han+=3;
   if(g.pocchi&&hand.lizhi)chips+=5;
  }
  chips*=2**items.filter(g=>g.effect==='amethyst').length;
  return Math.min(100,han*5+chips*2+(items.length>=3?8:0)+(J.full(c.p._rule,items)?50:0));
 }
 function evaluate(c,hand){
  const key=hand.toString();if(c.cache.has(key))return c.cache.get(key);
  const n=M.Util.xiangting(hand),waits=n>=0?M.Util.tingpai(hand):[],ukeire=waits.reduce((v,t)=>v+c.left(t),0);
  let value=-n*1000+ukeire*6+gemValue(c,hand)+(hand.lizhi?28:0);
  if(n===0){
   // Score real completed hands, including the selected bonus yaku and gem effects.
   let total=0,weight=0;const gems=Object.keys(c.p._rule.gemTiles||{}),draws=new Map();
   for(const t of waits){const specials=gems.filter(g=>normal(g)===t),unseen=specials.filter(g=>!c.physical.has(g));draws.set(t,Math.max(0,c.left(t)-unseen.length));for(const g of unseen)draws.set(g,1);}
   for(const g of gems){const gem=c.p._rule.gemTiles[g];if(gem.pocchi&&(hand.lizhi||gem.id==='gold-pocchi')&&!c.physical.has(g))draws.set(g,1);}
   for(const [t,left] of draws){if(!left)continue;const complete=hand.clone().zimo(t),v=Math.max(winValue(c,complete,null,'chips'),winValue(c,complete,null,'han'));total+=left*v;weight+=left;if(v&&!waits.includes(normal(t)))value+=left*6;}

   if(weight&&total)value+=Math.min(180,Math.log2(1+total/weight)*10);
   if(!ukeire)value-=180;
  }
  const result={value,n,ukeire};c.cache.set(key,result);return result;
 }
 function openDanger(c,t){
  if(c.p.shoupai.lizhi)return 0;
  return c.threats.filter(l=>c.model.openRiichi?.[l]).reduce((n,l)=>{
   const h=c.model.shoupai[l];
   // This hand is public only after an open declaration. Never inspect closed hands.
   if((c.model.he?.[l]?._pai||[]).some(p=>normal(p)===normal(t)))return n;
   const r=M.Util.hule(h,t.slice(0,2)+'_+=-'[(4+c.p._menfeng-l)%4],M.Util.hule_param({rule:c.p._rule,menfeng:l,zhuangfeng:c.model.zhuangfeng||0,lizhi:3}));
   return n+(r?.defen?1:0);
  },0);
 }
 function danger(c,t){
  t=normal(t);return c.threats.reduce((sum,l)=>sum+analyzeDefense({tile:t,visible:c.visible,river:(c.model.he?.[l]?._pai||[]).map(normal),concealedTiles:13-3*(c.model.shoupai?.[l]?._fulou?.length||0)}).score,0);
 }
 function chooseDiscard(c,options){let best=null,value=-Infinity;
  for(const a of options){const h=c.p.shoupai.clone().dapai(a.reply.dapai),e=evaluate(c,h),risk=danger(c,a.reply.dapai);
   const v=e.value-risk*(e.n>0?500:100)-openDanger(c,a.reply.dapai)*1000000;if(v>value){value=v;best=a;}
  }return best;
 }
 function openYaku(c,h){
  const text=J.rawTiles(h.toString()).map(normal).join(''),honors=[5,6,7,c.p._menfeng+1,...(c.p._rule['場風牌']||[c.model.zhuangfeng+1])];
  return honors.some(n=>(h._bingpai.z[n]||0)>=3)||h._fulou.some(m=>{m=M.Shoupai.normal_pai(m);return m[0]==='z'&&honors.includes(+m[1]);})||(!text.includes('z')&&!/[19]/.test(text)&&c.p._rule['クイタンあり']!==false)||J.has(c.p._rule,h,'turquoise');
 }
 return function cpu(p,options){
  if(!options.length)return {};
  const c=context(p),wins=options.filter(a=>a.reply.hule);
  if(wins.length){const d=p.message?.dapai,ron=d?d.p.slice(0,2)+'_+=-'[(4+d.l-p._menfeng)%4]:null;
   let best=wins[0],value=-Infinity;for(const a of wins){const v=winValue(c,p.shoupai,ron,a.reply.jewelChoice);if(v>value){best=a;value=v;}}return best.reply;
  }
  const discards=options.filter(a=>a.reply.dapai);if(discards.length)return chooseDiscard(c,discards).reply;
  if(p.shoupai.lizhi)return {};
  const base=evaluate(c,p.shoupai);let best=null,value=base.value;
  for(const a of options.filter(a=>a.reply.fulou)){
   if(c.threats.length)continue;const h=p.shoupai.clone().fulou(a.reply.fulou);if(!openYaku(c,h))continue;
   // A call is useful only after its mandatory discard, not just on the 14-tile shape.
   if(!h._zimo)continue; // Avoid speculative open kans without an improvement draw.
   for(const t of h.get_dapai()||[]){const after=h.clone().dapai(t),e=evaluate(c,after);if(e.n>=base.n)continue;const v=e.value-80;if(v>value){best=a;value=v;}}
  }
  return best?.reply||{};
 };
};


},
"offline/dealer-choice.js":function(module,exports,require){
'use strict';
// Only settled/provisional public scores and the round number affect this decision.
module.exports=function shouldPassDealer(points,self,round){const others=points.filter((_,id)=>id!==self),lead=points[self]-Math.max(...others);return lead>0&&(round>=points.length-2||lead>=12000);};


},
"offline/sanma/index.js":function(module,exports,require){
'use strict';
module.exports=function(E){
 const Special=require("offline/special-rules.js"),S=require("offline/sanma/scoring.js")(E),{M,J,Replay:R}=E,analyzeDefense=require("offline/defense.js"),Search=require("offline/cpu-search.js");
 const signedDirection=(from,to)=>from===(to+1)%3?'+':'-';
 class Game{
  constructor(extra={}){this.replayRecord=R.create();this.options=S.options(extra);this.replayOptions=R.clone(this.options);this.rule=S.rule(this.options.house,this.options.customSanma);this.rng=extra.rng||Math.random;this.id=globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();this.names=extra.names||['あなた','CPU 1','CPU 2'];this.points=Array(3).fill(this.options.customSanma?.startPoints??35000);this.chips=[0,0,0];this.homeRun=[false,false,false];this.danDeposits=[0,0,0];if(extra.startSeat!==undefined&&!['random',0,1,2,'0','1','2'].includes(extra.startSeat))throw Error('開始席が不正です');this.initialDealer=extra.startSeat==='random'?Math.floor(this.rng()*3):(3-Number(extra.startSeat??0))%3;this.dealer=this.initialDealer;this.round=1;this.honba=0;this.sticks=0;this.log=[];this.ledger=[];this.phase='idle';this.shubaUsed=[false,false,false];this.rounds=0;this.startRound();}
  danMode(){return this.options.customSanma?.scoring==='dan';}
  beginDanWin(winners,loser){if(!this.danMode())return false;if(winners.some(id=>this.danSpecial[id])&&!this.danExtraIndicators){this.dead.push(...this.danIndicatorReserve.splice(0,4));this.danExtraIndicators=2;}this.pendingDanWin={winners:winners.slice(),loser};this.danChoiceQueue=[];for(const id of winners)if(this.hands[id].lizhi)for(const [index,t]of this.ura.entries())if(S.Dan.descriptor(t,this.rule).pocchi)this.danChoiceQueue.push({id,index,tile:t});this._danWinReady=true;if(this.danChoiceQueue.length){this.phase='danChoice';this.turn=this.danChoiceQueue[0].id;return true;}return false;}
  danChoiceActions(){const q=this.danChoiceQueue[0];return S.Dan.hiddenOptions(S.Dan.descriptor(q.tile,this.rule),this.options.customSanma).map(choice=>({label:'裏ドラ：'+({black:'',red:'赤',gold:'金',platinum:'プラチナ'})[choice.color]+E.TileChips.label(choice.base),reply:{danDora:choice}}));}
  bestDanChoice(){const q=this.danChoiceQueue[0];let best=null,value=-Infinity;for(const a of this.danChoiceActions()){this.danChoices[q.id][q.index]=a.reply.danDora;const p=this.pendingDanWin,r=this.score(q.id,this.hands[q.id],p.loser===null?null:this.last.tile+signedDirection(p.loser,q.id));if(!r)continue;const v=(p.loser===null?(q.id===this.dealer?r.pay.child*2:r.pay.child+r.pay.dealer):r.pay.ron)*10000+r.lines.reduce((n,l)=>n+l.amount,0)*(r.chipMultiplier||1);if(v>value){value=v;best=a.reply;}}delete this.danChoices[q.id][q.index];return best||this.danChoiceActions()[0].reply;}
  settleDanDeposits(winner=null){if(!this.danMode())return;const total=this.danDeposits.reduce((a,b)=>a+b),before=this.chips.slice();for(let id=0;id<3;id++)if(this.danDeposits[id]){if(winner===null){for(let other=0;other<3;other++)if(other!==id)this.chips[other]+=this.danDeposits[id]/2;}else this.chips[winner]+=this.danDeposits[id];this.danDeposits[id]=0;}const delta=this.chips.map((n,i)=>n-before[i]);if(delta.some(Boolean))this.ledger.push({label:winner===null?'特殊リーチ流局祝儀':'特殊リーチ供託受取',winner,loser:null,n:0,delta});return total;}
  tileConfig(){return ['points','dan'].includes(this.options.customSanma?.scoring)?this.options.customSanma:null;}
  extract(id,t){this.extractedTiles[id].push(t);if(this.danMode()&&this.options.customSanma.danExtractTiming==='instant'&&S.normal(t)==='m5'){const n=S.Dan.COLORS[S.Dan.descriptor(t,this.rule).color]||this.rule.gemTiles?.[t]?.chips||0;if(n)this.chipPay(id,null,n,'抜き五萬祝儀');}if(S.normal(t)==='z4')this.north[id]++;R.event(this.replayRecord,'nuki',{round:this.rounds,playerId:id,tile:t});this.log.unshift(this.names[id]+'：'+E.TileChips.label(S.normal(t))+'を抜きました');}
  shanten(hand){if(this.options.customSanma?.mighty){this._mightyShantenCache??=new Map();const key=hand.toString();if(!this._mightyShantenCache.has(key)){if(this._mightyShantenCache.size>=1024)this._mightyShantenCache.clear();this._mightyShantenCache.set(key,Special.mightyShanten(M,J,hand,t=>S.Custom.Tiles.playable(this.options.customSanma,t)));}return this._mightyShantenCache.get(key);}if(this.options.customSanma?.scoring==='bingo'){const raw=J.rawTiles(hand.toString()),c=S.Bingo.counts(raw);let n=S.shanten(hand);if(!hand._fulou.length){const unique=S.Bingo.ORPHANS.filter(t=>c.has(t)).length,pair=S.Bingo.ORPHANS.some(t=>(c.get(t)||0)>1);n=Math.min(n,13-unique-(pair?1:0),raw.filter(t=>!['p7','s7'].includes(t)).length-(hand._zimo?1:0));}if(n===0&&!hand._zimo&&!this.waits(hand).length)return 1;return n;}return ['points','dan'].includes(this.options.customSanma?.scoring)?M.Util.xiangting(hand):S.shanten(hand);}
  waits(hand){if(this.options.customSanma?.mighty){if(hand._zimo)return [];this._mightyCache??=new Map();const key=hand.toString();if(!this._mightyCache.has(key)){if(this._mightyCache.size>=256)this._mightyCache.clear();this._mightyCache.set(key,Special.mightyWaits(M,J,hand,t=>S.Custom.Tiles.playable(this.options.customSanma,t)));}return this._mightyCache.get(key).slice();}if(this.options.customSanma?.scoring==='bingo'){if(hand._zimo)return [];const out=[];for(const suit of ['p','s','z'])for(let n=1;n<=(suit==='z'?7:9);n++){const tile=suit+n;let h;try{h=hand.clone().zimo(tile);}catch{continue;}const raw=J.rawTiles(h.toString()),all=S.Bingo.allSeven(raw,{open:h._fulou.length>0});if(!S.Bingo.withinFour(raw)&&!all)continue;if(all||S.Bingo.sevenOrphans(raw,{open:h._fulou.length>0})||S.Bingo.pairs(raw,h._fulou.length>0)||M.Util.xiangting(h)<0)out.push(tile);}return out;}return ['points','dan'].includes(this.options.customSanma?.scoring)?(hand._zimo?[]:M.Util.tingpai(hand).filter(t=>S.Custom.Tiles.playable(this.options.customSanma,t))):S.waits(hand);}
  get publicWaits(){return this.hands.map((hand,id)=>{if(!this.danMode()||!this.danSpecial?.[id]||!hand.lizhi)return [];const ready=hand._zimo?.length===2?hand.clone().dapai(hand._zimo):hand;return this.waits(ready);});}
  get actor(){return ['react','rob','robClosed','nuki'].includes(this.phase)?this.responders[this.responseIndex]:this.turn;}
  get indicators(){if(this.options.customSanma?.noDeadWall)return [];return this.dead.slice(0,((this.danMode()?this.options.customSanma.danInitialIndicators+this.danExtraIndicators:this.options.customSanma?.scoring==='bingo'?1:2)+this.kans)*2).filter((_,i)=>i%2===0);}
  get ura(){if(this.options.customSanma?.noDeadWall||this.options.customSanma?.mighty)return [];return this.dead.slice(0,((this.danMode()?this.options.customSanma.danInitialIndicators+this.danExtraIndicators:this.options.customSanma?.scoring==='bingo'?1:2)+this.kans)*2).filter((_,i)=>i%2===1);}
  spring(id,flower){const before=this.flowers[id].slice();this.flowers[id].push(flower);R.event(this.replayRecord,'flower',{round:this.rounds,playerId:id,tile:flower});const n=S.springDelta(before,this.flowers[id],this.options);if(n)this.chipPay(id,null,n,'春の即時祝儀');this.log.unshift(this.names[id]+'：'+S.FLOWERS[+flower[1]-1]+'を抜きました');}
  chipPay(winner,loser,n,label){if(this.options.customSanma?.scoring==='bingo'&&label==='トビ賞')return;if(this.options.customSanma?.scoring==='points'&&(label!=='和了祝儀'||!n))return;const delta=[0,0,0];for(let i=0;i<3;i++)if(i!==winner&&(loser===null||i===loser)){const factor=this._homeRunSettlement&&n>0&&['和了祝儀','トビ賞'].includes(label)?Special.homeRunFactor(this._homeRunSettlement.status,winner,i,this._homeRunSettlement.busted):this._homeRunSettlement&&n>0&&label!=='特殊リーチ供託受取'&&label!=='特殊リーチ流局祝儀'?Special.homeRunFactor(this._homeRunSettlement.status,winner,i,this._homeRunSettlement.busted):1;const amount=n*factor*(this.shuba?.[n>0?winner:i]?2:1);this.chips[i]-=amount;this.chips[winner]+=amount;delta[i]-=amount;delta[winner]+=amount;}this.ledger.push({winner,loser,n,label,delta});}
  take(id){while(this.wall.length||this.bingoRinshan?.length){const t=this.bingoRinshan?.length?this.bingoRinshan.shift():this.wall.pop();if(t[0]==='f'){this.spring(id,t);continue;}const c=this.tileConfig();if(c){const r=S.Custom.Tiles.settings(c,S.normal(t));if(r.extract&&!r.hand){this.extract(id,t);continue;}}return t;}return null;}
  startRound(){this.roundLedgerStart=this.ledger.length;this.phase='dealing';this.rounds++;this.draws=[0,0,0];this.shuba=[false,false,false];this.riichiDeposit=[0,0,0];this.discardedDora=[false,false,false];this.rule['場風牌']=[this.round>3?2:1];this.anyCalls=false;this.pao=[{}, {}, {}];this.kans=0;this.hands=[];this.rivers=[[],[],[]];this.flowers=[[],[],[]];this.north=[0,0,0];this.extractedTiles=[[],[],[]];this.ippatsu=[false,false,false];this.openRiichi=[false,false,false];this.furiten=[false,false,false];this.mustDiscard=false;this.rinshan=false;this.last=null;this.roundStartPoints=this.points.slice();this.roundStartChips=this.chips.slice();const wall=S.makeWall(this.options,this.rng);this.danExtraIndicators=0;this.danChoices=[[],[],[]];this.danSpecial=[false,false,false];this.danChoiceQueue=[];this.jewelChoices=[null,null,null];this._danWinReady=false;this.bingoRinshan=[];this.dead=wall.splice(0,this.options.customSanma?.noDeadWall?0:this.danMode()?this.options.customSanma.danInitialIndicators*2:this.options.customSanma?.scoring==='bingo'?14:4);this.danIndicatorReserve=this.danMode()?wall.splice(0,4):[];this.kanReserve=this.options.house.unlimitedKan?wall.splice(0,2):[];this.wall=wall;for(let id=0;id<3;id++){const tiles=[];for(let j=0;j<(this.options.customSanma?.mighty?12:13);j++)tiles.push(this.take(id));this.hands.push(new M.Shoupai(tiles,this.options.customSanma?.scoring==='bingo'));}R.event(this.replayRecord,'qipai',{round:this.rounds,hand:this.round,dealer:this.dealer,honba:this.honba,sticks:this.sticks,points:this.points.slice(),chips:this.chips.slice(),hands:this.hands.map(h=>h.toString()),indicators:this.indicators.slice(),north:this.north.slice(),flowers:this.flowers});this.turn=this.dealer;this.draw();}
  draw(rinshan=false,air=false){this.rinshan=rinshan;this.mustDiscard=false;const t=this.take(this.turn);if(!t)return this.drawnGame();if(!this.hands[this.turn].lizhi)this.furiten[this.turn]=false;this.hands[this.turn].zimo(t);R.event(this.replayRecord,rinshan?'gangzimo':'zimo',{round:this.rounds,playerId:this.turn,tile:t,remaining:this.wall.length});if(!air)this.draws[this.turn]++;this.phase='turn';}
  score(id,hand=this.hands[id],ron=null,{honba=this.honba,rob=false,preview=false,jewelChoice=this.jewelChoices?.[id]}={}){return S.score({hand,ron,seat:(id-this.dealer+3)%3,rule:this.rule,indicators:this.indicators,ura:preview?[]:this.ura,north:this.north[id],extractedTiles:this.extractedTiles[id],pointsBefore:this.points[id],flowers:this.flowers[id],flowerRules:this.options.flowerRules,ippatsu:this.ippatsu[id],rinshan:!ron&&this.rinshan,last:this.wall.length===0,honba,qianggang:rob,tianhu:!ron&&!hand.lizhi&&!this.anyCalls&&this.draws[id]===1&&!this.rivers[id].length?(id===this.dealer?1:2):0,house:this.options.house,customSanma:this.options.customSanma,bingoWall:preview?null:this.wall,danChoices:this.danChoices?.[id]||[],jewelChoice,roundWind:this.round>3?1:0,discardedDora:this.discardedDora[id],openPush:!!ron&&this.openRiichi[id]&&(!!this.last?.openTrap||this.options.house.openPushYakuman&&(!this.hands[this.last?.from]?.lizhi||this.last?.riichi)),openRiichi:this.openRiichi[id]});}
  canRon(id){if(this.furiten[id]||this.phase==='nuki'&&this.north[id]>0)return false;const wait=this.waits(this.hands[id]);if(this.rivers[id].some(t=>wait.includes(S.normal(t))))return false;const r=this.score(id,this.hands[id],this.last.tile+signedDirection(this.last.from,id),{rob:this.phase==='rob',preview:true});if(!r)return false;if(this.phase==='robClosed'&&!r.yaku.some(y=>/国士無双/.test(y.name)))return false;if(this.phase==='nuki'&&!r.yaku.some(y=>/国士無双|四喜|字一色|萬子混一色/.test(y.name)))return false;return true;}
  isBust(n){return this.options.house.bustAtZero?n<=0:n<0;}
  shouldFinish(winners,busted){if(busted.length)return true;if(this.danMode())return !this.repeat&&(this.round>=3&&Math.max(...this.points)>=40000||this.round>=6);if(this.options.customSanma){const c=this.options.customSanma,last=c.length==='south'?6:3,top=[0,1,2].sort((a,b)=>this.points[b]-this.points[a]||(a-this.initialDealer+3)%3-(b-this.initialDealer+3)%3)[0];return this.round>=last&&(!this.repeat||c.agariYame&&top===this.dealer&&(winners.includes(this.dealer)||c.scoring==='bingo'&&!winners.length));}const v=this.options.house,top=[0,1,2].sort((a,b)=>this.points[b]-this.points[a]||(a-this.initialDealer+3)%3-(b-this.initialDealer+3)%3)[0];if(this.round===3&&v.agariYame&&winners.includes(this.dealer)&&top===this.dealer&&(!v.southExtension||this.points[top]>=40000))return true;if(v.southExtension)return this.round>=3&&!this.repeat&&this.points[top]>=40000||this.round>3&&this.points[top]>=40000;return this.round===3&&!this.repeat;}
  kanOptions(id){const h=this.hands[id];if(this.kans>=4&&!this.options.house.unlimitedKan||this.wall.length<3&&!(this.options.house.unlimitedKan&&(this.wall.length===2&&this.kanReserve.length===2)))return [];let ks=h.get_gang_mianzi()||[];if(h.lizhi){const before=this.waits(h.clone().dapai(h._zimo)).sort().join(',');ks=ks.filter(m=>/^[mpsz][0-9A-G]{4}$/.test(m)&&this.waits(h.clone().gang(m)).sort().join(',')===before);}return ks;}
  actions(){if(this.options.customSanma?.gemMode==='hard')this.rule=J.effectiveRule({...this.rule,jewelIndicators:this.indicators},this.indicators);if(this.phase==='danChoice')return this.danChoiceActions();const id=this.actor,h=this.hands[id],out=[],add=(label,reply)=>{if(reply.win&&(J.has(this.rule,h,'carnelian')||this.last&&J.gemsFor(this.rule,this.last.tile).some(g=>g.effect==='carnelian'))){for(const mode of ['chips','han'])out.push({label:label+(mode==='han'?'（翻数優先）':'（祝儀優先）'),reply:{...reply,jewelChoice:mode}});}else out.push({label,reply});};if(this.phase==='roundEnd'){add(this.finished?'対局結果へ':'次の局へ',{next:true});return out;}if(this.phase==='finished')return out;
   if(['react','rob','robClosed','nuki'].includes(this.phase)){
    const ron=this.canRon(id);if(ron)add('ロン',{win:true});if(ron&&this.last?.openTrap)return out;if(ron&&h.lizhi&&!this.options.house.riichiPass)return out;
    if(!this.ronOnly&&this.phase==='react'&&!h.lizhi&&this.wall.length>0){const t=this.last.tile+signedDirection(this.last.from,id);for(const m of h.get_peng_mianzi(t)||[])add('ポン',{pon:m});if((this.kans<4||this.options.house.unlimitedKan)&&(this.wall.length>=3||this.options.house.unlimitedKan&&(this.wall.length===2&&this.kanReserve.length===2)))for(const m of h.get_gang_mianzi(t)||[])add('大明カン',{kan:m});}
    add('見送り',{pass:true});return out;
   }
   if(this.phase!=='turn')return out;
   const draw=h._zimo?.length===2;
   if(draw){const r=this.score(id,h,null,{preview:true});if(r){add('ツモ',{win:true});if(h.lizhi)return out;}}
   if(draw){if(this.tileConfig()){for(const t of new Set(J.rawTiles(h.toString().split(',')[0]))){const r=S.Custom.Tiles.settings(this.tileConfig(),S.normal(t));if(r.extract&&(!h.lizhi||t===h._zimo))add(E.TileChips.label(S.normal(t))+'を抜く',{nuki:t==='z4'?true:t});}}else if((!['points','bingo','dan'].includes(this.options.customSanma?.scoring)||this.options.customSanma.nuki!==false)&&h._bingpai.z[4]&&(!h.lizhi||S.normal(h._zimo)==='z4'))add('北を抜く',{nuki:true});for(const m of this.kanOptions(id))add('カン',{kan:m});}
   const blocked=[],v=this.options.house;for(const t of h.get_dapai()||[]){if(v.northExtended&&S.normal(t)==='z4')continue;if(v.openPushYakuman&&!h.lizhi&&[0,1,2].some(other=>other!==id&&this.openRiichi[other]&&!this.furiten[other]&&!this.rivers[other].some(p=>this.waits(this.hands[other]).includes(S.normal(p)))&&this.score(other,this.hands[other],t.slice(0,2)+signedDirection(id,other),{preview:true}))){blocked.push({label:'手詰まり：'+t,reply:{discard:t}});continue;}add('打牌 '+t,{discard:t});if(draw&&!h.lizhi&&(h.menqian||J.has(this.rule,h.clone().dapai(t),'turquoise'))&&this.points[id]>=(this.danMode()?1000:v.lowPointRiichi?0:1000)&&(v.lastRiichi||this.wall.length>=3)&&this.shanten(h.clone().dapai(t))===0&&this.waits(h.clone().dapai(t)).length){const ready=h.clone().dapai(t);ready._lizhi=true;const waits=this.waits(ready);if(!waits.some(p=>S.score({hand:ready.clone().zimo(p),seat:(id-this.dealer+3)%3,rule:this.rule,indicators:this.indicators,north:this.north[id],extractedTiles:this.extractedTiles[id],pointsBefore:this.points[id],flowers:this.flowers[id],flowerRules:this.options.flowerRules,house:v,customSanma:this.options.customSanma})))continue;const forcedOpen=!v.tableRiichi&&(this.options.customSanma?.scoring!=='bingo'&&this.hands.filter(h=>h.lizhi).length===2||this.rivers[id].some(p=>waits.includes(S.normal(p)))||waits.includes(S.normal(t))),canOpen=(this.options.customSanma?.mighty||!['points','dan'].includes(this.options.customSanma?.scoring))&&(!v.tableRiichi||this.hands.filter(h=>h.lizhi).length<2);
    if(!forcedOpen){if(!this.danMode()||this.options.customSanma.danRiichiMode==='choice')add('リーチ '+t,{discard:t,riichi:true});if(this.danMode()&&this.points[id]>=5000)add('特殊リーチ（5000点・2枚供託） '+t,{discard:t,riichi:true,danSpecial:true});if(v.shuba&&!this.shubaUsed[id]&&this.points[id]>=(v.lowPointRiichi?4000:5000))add('シュバリーチ '+t,{discard:t,riichi:true,shuba:true});}if(canOpen&&this.points[id]>=(v.lowPointRiichi?1000:v.openCost)){add('オープンリーチ '+t,{discard:t,riichi:true,open:true});if(v.shuba&&!this.shubaUsed[id]&&this.points[id]>=6000)add('オープン＋シュバ '+t,{discard:t,riichi:true,open:true,shuba:true});}}}
   if(!out.length&&blocked.length)out.push(...blocked);
   return out;
  }
  act(reply){const legal=this.actions().find(a=>JSON.stringify(a.reply)===JSON.stringify(reply));if(!legal)throw Error('現在は選べない操作です');const id=this.actor,h=this.hands[id];
   if(reply.danDora){const q=this.danChoiceQueue.shift();this.danChoices[q.id][q.index]=reply.danDora;R.event(this.replayRecord,'danHiddenChoice',{playerId:q.id,index:q.index,choice:reply.danDora});if(this.danChoiceQueue.length)this.turn=this.danChoiceQueue[0].id;else{const p=this.pendingDanWin;this.win(p.winners,p.loser);}return;}
   if(!reply.next)R.decision(this.replayRecord,id,this.options.participantTypes?.[id]||(id===0?'human':'cpu'),reply,this.actions(),R.sanmaView(this));
   R.event(this.replayRecord,'action',{round:this.rounds,playerId:id,reply});
   if(reply.next){if(this.danMode()&&!this.repeat&&this.shouldFinish([],[])){this.finished=true;this.finish();}if(this.finished){this.phase='finished';return;}if(!this.repeat){this.dealer=(this.dealer+1)%3;this.round++;}this.honba=this.nextHonba;this.startRound();return;}
   if(['react','rob','robClosed','nuki'].includes(this.phase)){const hadRon=this.canRon(id);if(hadRon&&!reply.win)this.furiten[id]=true;if(reply.win)this.jewelChoices[id]=reply.jewelChoice||null;this.responses.push({id,reply});this.responseIndex++;if(this.responseIndex===this.responders.length){if(this.ronOnly&&!this.responses.some(r=>r.reply.win)){this.ronOnly=false;this.responders=this.callResponders;this.responses=[];this.responseIndex=0;}else this.resolveResponses();}return;}
   if(reply.win){this.jewelChoices[id]=reply.jewelChoice||null;this.win([id],null);return;}
   if(reply.nuki&&this.tileConfig()){const t=reply.nuki===true?(S.normal(h._zimo)==='z4'?h._zimo:'z4'):reply.nuki;h.dapai(t);this.extract(id,t);this.draw(false);return;}
   if(reply.nuki){const t=S.normal(h._zimo)==='z4'?h._zimo:'z4';if(this.options.house.nukiRon){this.beginResponses(id,t,'nuki');return;}h.dapai(t);this.north[id]++;this.log.unshift(this.names[id]+'：北を抜きました');this.draw(false,this.options.house.northExtended);return;}
   if(reply.kan){if(/[+=-]/.test(reply.kan)){this.beginResponses(id,reply.kan[0]+reply.kan.slice(-1),'rob',reply.kan);return;}if(this.options.house.kokushiRobClosed){this.beginResponses(id,reply.kan[0]+reply.kan[1],'robClosed',reply.kan);return;}this.commitKan(id,reply.kan);return;}
   if(reply.discard){const choices=this.actions(),discards=choices.filter(a=>a.reply.discard);const openTrap=!h.lizhi&&discards.length>0&&!choices.some(a=>a.reply.win||a.reply.kan||a.reply.nuki)&&discards.every(a=>[0,1,2].some(l=>l!==id&&this.openRiichi[l]&&!this.furiten[l]&&!this.rivers[l].some(p=>this.waits(this.hands[l]).includes(S.normal(p)))&&this.score(l,this.hands[l],a.reply.discard.slice(0,2)+signedDirection(id,l),{preview:true})));const was=h.lizhi,t=reply.discard;h.dapai(t+(reply.riichi?'*':''));if(reply.riichi){const cost=this.danMode()&&reply.danSpecial?5000:reply.shuba?(reply.open?6000:5000):reply.open?this.options.house.openCost:1000;this.danSpecial[id]=!!reply.danSpecial;if(this.danMode()&&reply.danSpecial){this.chips[id]-=2;this.danDeposits[id]+=2;this.ledger.push({label:'特殊リーチ祝儀供託',winner:id,loser:id,n:2,delta:[0,1,2].map(p=>p===id?-2:0)});}this.riichiDeposit[id]=cost;this.points[id]-=cost;this.sticks+=cost/1000;this.shuba[id]=!!reply.shuba;if(reply.shuba)this.shubaUsed[id]=true;this.ippatsu[id]=true;this.openRiichi[id]=!!reply.open;this.log.unshift(this.names[id]+'：'+(reply.danSpecial?'待ち公開・特殊':'')+(reply.shuba?'シュバ':'')+(reply.open?'オープン':'')+'リーチ');}else if(was)this.ippatsu[id]=false;if(!was&&(this.indicators.some(p=>S.dora(p)===S.normal(t))||/^[ps][0A]/.test(t)))this.discardedDora[id]=true;this.rivers[id].push(t.slice(0,2)+(reply.riichi?'*':''));this.mustDiscard=false;this.beginResponses(id,t.slice(0,2),'react',null,!!reply.riichi);this.last.openTrap=!!openTrap;}
  }
  beginResponses(from,tile,phase,kan=null,riichi=false){this.last={from,tile,kan,riichi};this.phase=phase;this.responders=[(from+1)%3,(from+2)%3];this.responses=[];this.responseIndex=0;this.ronOnly=false;this.callResponders=this.responders.slice();const winners=this.responders.filter(id=>this.canRon(id));if(winners.length){this.ronOnly=true;this.responders=winners;}}
  commitKan(id,m,open=false){if(this.options.customSanma?.scoring==='bingo'){this.anyCalls=true;if(!open)this.hands[id].gang(m);const reserve=this.dead.splice(10,4),rinshan=reserve.shift();reserve.push(this.wall.shift());this.dead.push(...reserve);this.bingoRinshan.push(rinshan);this.kans++;R.event(this.replayRecord,'kan',{round:this.rounds,playerId:id,meld:m,open,indicators:this.indicators.slice()});this.ippatsu=[false,false,false];this.turn=id;this.draw(true);return;}this.anyCalls=true;if(!open)this.hands[id].gang(m);if(!this.options.customSanma?.noDeadWall)this.dead.push(...(this.wall.length===2&&this.kanReserve.length===2?this.kanReserve.splice(0,2):[this.wall.shift(),this.wall.shift()]));this.kans++;R.event(this.replayRecord,'kan',{round:this.rounds,playerId:id,meld:m,open,indicators:this.indicators.slice()});this.ippatsu=[false,false,false];this.turn=id;this.log.unshift(this.names[id]+'：カン');this.draw(true);}
  resolveResponses(){const wins=this.responses.filter(r=>r.reply.win).map(r=>r.id);if(wins.length){if(this.last.riichi){
    if(this.danMode()){this.chips[this.last.from]+=this.danDeposits[this.last.from];this.danDeposits[this.last.from]=0;}
    const id=this.last.from;this.points[id]+=this.riichiDeposit[id];this.sticks-=this.riichiDeposit[id]/1000;this.riichiDeposit[id]=0;
    // A declaration won on immediately never establishes riichi or spends its once-per-game right.
    if(this.shuba[id])this.shubaUsed[id]=false;
    this.shuba[id]=false;this.openRiichi[id]=false;this.danSpecial[id]=false;this.ippatsu[id]=false;this.hands[id]._lizhi=false;
   }this.win(wins,this.last.from);return;}
   if(this.phase==='nuki'){const id=this.last.from;this.hands[id].dapai(this.last.tile);this.north[id]++;this.turn=id;this.log.unshift(this.names[id]+'：北を抜きました');this.draw(false,this.options.house.northExtended);return;}
   if(this.phase==='rob'||this.phase==='robClosed'){this.commitKan(this.last.from,this.last.kan);return;}
   const call=this.responses.find(r=>r.reply.pon||r.reply.kan);if(call){this.anyCalls=true;const m=call.reply.pon||call.reply.kan;this.hands[call.id].fulou(m);const sets=this.hands[call.id]._fulou.map(x=>S.normal(x));if(/^z[567]/.test(S.normal(m))&&sets.filter(x=>/^z[567]$/.test(x)).length===3&&this.pao[call.id]['大三元']===undefined)this.pao[call.id]['大三元']=this.last.from;if(/^z[1234]/.test(S.normal(m))&&sets.filter(x=>/^z[1234]$/.test(x)).length===4&&this.pao[call.id]['大四喜']===undefined)this.pao[call.id]['大四喜']=this.last.from;this.rivers[this.last.from][this.rivers[this.last.from].length-1]+='-';this.ippatsu=[false,false,false];this.turn=call.id;this.log.unshift(this.names[call.id]+'：'+(call.reply.pon?'ポン':'カン'));if(call.reply.kan)this.commitKan(call.id,m,true);else{this.mustDiscard=true;this.rinshan=false;this.phase='turn';}return;}
   this.turn=(this.last.from+1)%3;this.draw();
  }
  win(winners,loser,forced=null){if(this.danMode()&&!this._danWinReady&&this.beginDanWin(winners,loser))return;const wins=[],settlements=[],before=this.points.slice(),beforeChips=this.chips.slice(),tobiCauses=new Map(),v=this.options.house;for(let i=0;i<winners.length;i++){
   const id=winners[i],ron=loser===null?null:this.last.tile+signedDirection(loser,id),result=forced?.[id]||this.score(id,this.hands[id],ron,{honba:i===0?this.honba:0,rob:this.phase==='rob'});if(!result)throw Error('和了形が不正です');
   const pointStart=this.points.slice(),honbaCount=i===0?this.honba:0,stickPoints=i===0?this.sticks*1000:0;
   const responsible=v.pao&&result.damanguan?result.yaku.map(y=>this.pao[id][y.name]).find(p=>p!==undefined):undefined;
   if(responsible!==undefined){result.pao=responsible;if(loser===null){const total=[0,1,2].filter(p=>p!==id).reduce((n,p)=>n+(p===this.dealer?result.pay.dealer:result.pay.child),0);this.points[responsible]-=total;this.points[id]+=total;}else{const honba=(i===0?this.honba:0)*1000,half=(result.pay.ron-honba)/2;this.points[responsible]-=half+honba;this.points[loser]-=half;this.points[id]+=result.pay.ron;}}
   else if(loser===null){for(let other=0;other<3;other++)if(other!==id){const n=other===this.dealer?result.pay.dealer:result.pay.child;this.points[other]-=n;this.points[id]+=n;}}else{this.points[loser]-=result.pay.ron;this.points[id]+=result.pay.ron;}
   const winPoints=this.points[id]-pointStart[id],honbaPoints=honbaCount*(['points','bingo','dan'].includes(this.options.customSanma?.scoring)?(loser===null?2*this.options.customSanma.honbaEach:this.options.customSanma.honbaRon):loser===null?2000:v.honbaRon);result.pointReceipt={isDealer:id===this.dealer,honbaCount,honbaPoints,stickPoints,handPoints:winPoints-honbaPoints,winPoints,received:winPoints+stickPoints,transfers:[0,1,2].filter(p=>p!==id&&this.points[p]<pointStart[p]).map(p=>({from:p,to:id,amount:pointStart[p]-this.points[p]}))};
   const newlyBusted=[0,1,2].filter(p=>p!==id&&this.isBust(this.points[p])&&!tobiCauses.has(p));for(const p of newlyBusted)tobiCauses.set(p,id);
   if(i===0){this.points[id]+=this.sticks*1000;this.sticks=0;}
   settlements.push({id,result,received:this.points[id]-before[id]});
  }
  // Settle every ron's points before deciding the hand-wide chip multiplier.
  // The crossing winner is still recorded separately for the tobi award.
  const tobiDouble=!this.options.customSanma?.homeRun&&v.tobiDouble&&this.points.some(n=>this.isBust(n));if(this.options.customSanma?.homeRun)this._homeRunSettlement={status:this.homeRun.slice(),busted:[0,1,2].filter(id=>this.isBust(this.points[id])&&!this.isBust(before[id]))};
  for(const {id,result,received} of settlements){
   const chipLedgerStart=this.ledger.length,canUra=!!this.hands[id].lizhi&&(this.hands[id].menqian||J.has(this.rule,this.hands[id],'turquoise'));
   result.riichi=canUra;result.extractedNorth=this.north[id];result.extractedTiles=this.extractedTiles[id].slice();result.extractedFlowers=this.flowers[id].slice();result.flowerRules={...this.options.flowerRules};result.flowerSources=S.FLOWERS.map((season,i)=>{const token='f'+(i+1),own=this.flowers[id].filter(t=>t===token).length,visible=this.indicators.filter(t=>t===token).length,ura=canUra&&v.flowerUra?this.ura.filter(t=>t===token).length:0;return {season,own,visible,ura,total:own+visible+ura};});if(result.eff[1]&&this.options.flowerRules.summer==='rank'){const base=S.payments(result.han,result.damanguan||0,0,id===this.dealer,loser===null,0,v);result.summerUpgrade={from:base.label,to:result.pay.label,levels:result.pay.tier-base.tier};}
   const type=!['points','dan'].includes(this.options.customSanma?.scoring)&&result.white?Object.keys(S.POCCHI).find(t=>S.POCCHI[t]===result.pocchi):'normal',compound=v.doubleYakuman&&result.damanguan===2?2:1,factor=(result.chipMultiplier||1)*(result.bingoTulip?.multiplier||1)*({normal:1,reverse:-1,double:2,reverseDouble:-2})[type]*(tobiDouble&&loser!==null?2:1)*compound;result.chipFactor=factor;result.compoundFactor=compound;result.shubaFactor=this.shuba[id]?2:1;result.receiptMultiplier=Math.abs(factor)*(factor>0?result.shubaFactor:1);result.uraFlowers=canUra&&v.flowerUra?this.ura.filter(t=>t[0]==='f'):[];result.tobiDouble=!!tobiDouble;result.tobiPayers=[0,1,2].filter(p=>this.isBust(this.points[p]));result.indicators=this.indicators.slice();result.uraIndicators=canUra?this.ura.slice():[];result.pocchiType=type;const diceLoser=loser!==null&&v.ronDicePayer==='discarder'?loser:null;result.diceLoser=diceLoser;const payChips=(payer,n,label)=>{if(loser===null&&tobiDouble){for(let other=0;other<3;other++)if(other!==id&&(payer===null||payer===other))this.chipPay(id,other,n*(this.isBust(this.points[n>0?other:id])?2:1),label);}else this.chipPay(id,payer,n,label);};const award=(payer,n,label)=>payChips(payer,n*factor,label),awardDice=(n,label)=>payChips(diceLoser,n*factor/compound,label);result.winterLoser=loser!==null&&v.winterRonPayer==='discarder'?loser:null;
   if(result.override){award(null,result.override,'四北四華・八華');result.lines=[{label:'四北四華・八華（他祝儀なし）',amount:result.override}];}
   else{if(result.eff[3]&&['alice','tulip'].includes(this.options.flowerRules.winter)){result.alice=S.alice({tiles:result.tiles,north:this.north[id],wall:this.wall,mode:this.options.flowerRules.winter,winter:result.eff[3],open:!this.hands[id].menqian,guarantee:(this.ippatsu[id]?1:0)+(result.white?1:0)});if(result.alice.chips)result.lines.push({label:result.alice.mode,amount:result.alice.chips});}
    if(result.eff[0]&&this.options.flowerRules.spring==='tulip'&&canUra){result.springTulip=v.tableTulip?S.tableTulip({tiles:result.tiles,north:this.north[id],flowers:this.flowers[id],indicators:this.indicators.concat(canUra&&v.flowerUra?this.ura:[]),wall:this.wall}):S.alice({tiles:result.tiles,north:this.north[id],wall:this.wall,mode:'tulip',winter:result.eff[0]});result.lines.push({label:'春・リーチ和了チューリップ',amount:result.springTulip.chips});}
    award(loser,result.lines.reduce((n,l)=>n+l.amount,0),'和了祝儀');result.extraDice=[];if(v.separateDice){const reasons=[];if(result.damanguan)reasons.push('本役満・出目金');if(result.allFlowers)reasons.push('4華・出目金');if(result.fourNorth)reasons.push('4北・出目金');if(result.allStar)reasons.push('門前オールスター・出目金');if(v.instantPocchi&&result.white&&this.ippatsu[id])reasons.push('即ポッチ・出目金');for(let j=0;j<compound;j++)for(const label of reasons){const d=S.dice(this.rng);result.extraDice.push({...d,label});awardDice(d.chips,label);}}else if(result.diceEligible){result.dice={chips:0,rolls:[]};for(let j=0;j<compound;j++){const d=S.dice(this.rng);result.dice.chips+=d.chips;result.dice.rolls.push(...d.rolls);}awardDice(result.dice.chips,'サイコロチャンス');}if(result.eff[3]&&this.options.flowerRules.winter==='dice')for(let n=0;n<result.eff[3]*compound;n++){const d=S.oneDie(this.rng);result.extraDice.push({...d,label:'冬・サイコロ1個'});payChips(result.winterLoser,d.chips*factor/compound,'冬・サイコロ1個');}if(result.white&&this.ippatsu[id]&&this.options.pocchiIppatsuDice){const d=S.twoDice(this.rng);result.extraDice.push({...d,label:'ポッチ一発・サイコロ2個'});award(diceLoser,d.chips,'ポッチ一発・サイコロ2個');}}
   if(result.allPayBonus){award(null,result.allPayBonus,'4華4北・天和地和の追加祝儀');result.allPayBonusReceived=result.allPayBonus*factor*(this.shuba[id]?2:1);}
   if(this._homeRunSettlement)result.homeRun={previous:this._homeRunSettlement.status.slice(),multipliers:[0,1,2].map(p=>p===id?1:Special.homeRunFactor(this._homeRunSettlement.status,id,p,this._homeRunSettlement.busted))};result.chipTransfers=this.ledger.slice(chipLedgerStart).flatMap(entry=>entry.delta.flatMap((delta,other)=>other===entry.winner||!delta?[]:[{label:entry.label,from:delta<0?other:entry.winner,to:delta<0?entry.winner:other,amount:Math.abs(delta)}]));
   wins.push({id,loser,...result,received});
  }
  const deposited=this.settleDanDeposits(winners[0]);if(deposited&&wins[0])wins[0].danChipReceipt=deposited;const busted=[];for(let id=0;id<3;id++)if(this.isBust(this.points[id])){busted.push(id);for(const winner of (this.danMode()?[0,1,2].filter(p=>p!==id):v.tableTobi?[tobiCauses.get(id)]:winners))if(winner!==undefined&&winner!==id)this.chipPay(winner,id,v.tableTobi?3:2,'トビ賞');}
  if(this._homeRunSettlement){this.homeRun=Special.homeRunNext(this._homeRunSettlement.status,winners,[0,1,2].filter(id=>this.points[id]<before[id]));this._homeRunSettlement=null;}this.repeat=winners.includes(this.dealer);this.nextHonba=this.repeat?this.honba+1:0;this.finished=this.shouldFinish(winners,busted);this.summary={openTrap:!!this.last?.openTrap,type:'win',wins,busted,homeRun:this.options.customSanma?.homeRun?this.homeRun.slice():undefined,pointsDelta:this.points.map((n,i)=>n-before[i]),chipsDelta:this.chips.map((n,i)=>n-beforeChips[i]),roundChips:this.chips.map((n,i)=>n-this.roundStartChips[i])};this.summary.ledger=this.ledger.slice(this.roundLedgerStart);R.event(this.replayRecord,'hule',this.summary);this.phase='roundEnd';this.log.unshift(winners.map(id=>this.names[id]).join('・')+'の和了');if(this.finished)this.finish();
  }
  exportReplay(){if(!this.results)throw Error('牌譜は対局終了後に出力できます');return R.finish('sanma',this.id,this.names.map((name,id)=>({id,name,controller:this.options.participantTypes?.[id]||(id===0?'human':'cpu')})),R.rules3({...this,options:this.replayOptions}),this.replayRecord,this.results,null);}
  drawnGame(){this.settleDanDeposits();if(this.options.house.nagashi){const ids=[0,1,2].filter(id=>this.rivers[id].length&&!this.hands[id].lizhi&&!this.hands[id]._fulou.length&&this.rivers[id].every(p=>!p.endsWith('-')&&(S.normal(p)[0]==='z'||/[19]/.test(S.normal(p)[1]))));if(ids.length){const result={};for(const id of ids){const eff=S.effects(this.flowers[id],this.indicators);result[id]={river:this.rivers[id].slice(),damanguan:1,han:0,yaku:[{name:'流し役満',fanshu:'*'}],pay:S.payments(0,1,this.options.flowerRules.summer==='rank'?eff[1]:0,id===this.dealer,true,id===ids[0]?this.honba:0,this.options.house),lines:[{label:'本役満',amount:10},...(this.north[id]?[{label:'抜き北',amount:this.north[id]}]:[])],eff,tiles:S.counts(this.hands[id]),physical:this.hands[id].toString(),diceEligible:true,diceRuns:1,allFlowers:[1,2,3,4].every(n=>this.flowers[id].includes('f'+n)),fourNorth:this.north[id]===4,override:0,allPayBonus:this.options.house.stackFourSets&&this.north[id]===4&&[1,2,3,4].every(n=>this.flowers[id].includes('f'+n))?100:0};}this.win(ids,null,result);return;}}const tenpai=this.hands.map(h=>this.shanten(h)===0),n=tenpai.filter(Boolean).length,before=this.points.slice();if(n&&n<3)for(let i=0;i<3;i++)this.points[i]+=tenpai[i]?(['points','bingo','dan'].includes(this.options.customSanma?.scoring)?this.options.customSanma.notenPool:this.options.house.notenPool)/n:-(['points','bingo','dan'].includes(this.options.customSanma?.scoring)?this.options.customSanma.notenPool:this.options.house.notenPool)/(3-n);this.repeat=this.options.customSanma?.dealerRepeat==='tenpai'?tenpai[this.dealer]:true;this.nextHonba=this.honba+1;this.finished=this.options.customSanma?this.shouldFinish([],this.points.filter(n=>this.isBust(n))):this.points.some(n=>this.isBust(n));this.summary={type:'draw',tenpai,finalHands:this.hands.map(h=>h.toString()),pointsDelta:this.points.map((n,i)=>n-before[i]),roundChips:this.chips.map((n,i)=>n-this.roundStartChips[i])};this.summary.ledger=this.ledger.slice(this.roundLedgerStart);R.event(this.replayRecord,'pingju',this.summary);this.phase='roundEnd';this.log.unshift('流局・親は連荘');if(this.finished)this.finish();}
  finish(){if(this.sticks){const top=[0,1,2].sort((a,b)=>this.points[b]-this.points[a]||(a-this.initialDealer+3)%3-(b-this.initialDealer+3)%3)[0];this.points[top]+=this.sticks*1000;this.sticks=0;}const order=[0,1,2].sort((a,b)=>this.points[b]-this.points[a]||(a-this.initialDealer+3)%3-(b-this.initialDealer+3)%3);if(this.danMode()){const b=S.Dan.rankSettlement(this.points,{initialDealer:this.initialDealer});this.results=b.results.map(r=>({...r,bonusChips:this.chips[r.id]}));this.rankLedger=b.ledger;return;}if(this.options.customSanma?.scoring==='bingo'){const b=S.Bingo.rank(this.points,{initialDealer:this.initialDealer});this.results=b.order.map((id,index)=>({id,rank:index+1,points:this.points[id],score:0,rankChips:b.delta[id],bonusChips:this.chips[id]}));return;}if(this.options.customSanma?.scoring==='points'){this.results=S.Custom.finish(this.points,order,this.options.customSanma,this.chips);return;}const second=this.points[order[1]]>=40000?0:-10,uma=this.options.house.fixedUma?[20,0,-20]:[-second+10,second,-10];this.results=order.map((id,index)=>({id,points:this.points[id],rank:index+1,rankChips:uma[index],bonusChips:this.chips[id],score:this.options.house.rankOnly?0:(this.points[id]-40000)/1000+uma[index]+(index===0?15:0)}));}
 }
 // Use a public-information estimate; do not reserve the once-per-game right for an imaginary better hand.
 function shubaIncentive(game,id,hand,wait,left,unseen){
  const draws=Math.floor(game.wall.length/3);if(game.shubaUsed[id]||draws<3||game.points[id]-5000<12000)return -80;
  const ready=hand.clone();ready._lizhi=true;let chips=0,weight=0;
  for(const t of wait){const n=left(t);if(!n)continue;const r=game.score(id,ready.clone().zimo(t),null,{preview:true,honba:0});if(!r)continue;
   const bonus=r.lines.reduce((sum,l)=>sum+l.amount,0)+(r.diceEligible?3:0)+(game.options.flowerRules.winter==='dice'?r.eff[3]*3.5:0);
   chips+=n*Math.max(0,bonus);weight+=n;
  }
  if(!weight)return -80;
  const chance=Math.min(.85,(1-(1-Math.min(1,weight/Math.max(weight,unseen)))**draws)*1.4),expected=chance*chips/weight*1.5;
  const late=game.round>=3,threshold=late?1.5:3.5;
  if(chance<(late?.18:.25)||expected<threshold)return -80;
  return Math.min(70,10+(expected-threshold)*8);
 }
 function legacyCpu(game){if(game.phase==='danChoice')return game.bestDanChoice();const publicWaits=game.publicWaits,id=game.actor,options=game.actions();if(!options.length)return null;const win=options.find(a=>a.reply.win);if(win)return win.reply;const north=options.find(a=>a.reply.nuki);if(north)return north.reply;const discards=options.filter(a=>a.reply.discard);if(discards.length){const visible=new Map(),add=t=>{t=S.normal(t);visible.set(t,(visible.get(t)||0)+1);};S.counts(game.hands[id]).forEach(add);for(let l=0;l<3;l++){for(const t of game.rivers[l])if(!t.endsWith('-'))add(t);if(l!==id)for(const m of game.hands[l]._fulou)J.rawTiles(m).forEach(add);}game.indicators.filter(t=>t[0]!=='f').forEach(add);for(let l=0;l<3;l++)for(const t of game.extractedTiles?.[l]?.length?game.extractedTiles[l]:Array(game.north[l]).fill('z4'))add(t);const left=t=>game.tileConfig()&&!S.Custom.Tiles.playable(game.tileConfig(),S.normal(t))?0:Math.max(0,(game.options.customSanma?.scoring==='bingo'?(t[0]==='m'?0:['p7','s7'].includes(S.normal(t))?8:4):4)-(visible.get(S.normal(t))||0)),unseen=108-[...visible.values()].reduce((a,b)=>a+b,0);let best=discards[0],value=-Infinity;
   for(const a of discards){const h=game.hands[id].clone().dapai(a.reply.discard),n=game.options.customSanma?game.shanten(h):S.shanten(h),wait=game.options.customSanma&&n===0?game.waits(h):S.waits(h);let ownValue=0;let v=-n*1000+wait.reduce((n,t)=>n+left(t),0)*6+J.rawTiles(h.toString()).reduce((n,t)=>n+(t==='p0'||t==='s0'?8:t==='pA'||t==='sA'?4:0),0)+(a.reply.riichi?35:0)+(a.reply.danSpecial?(wait.reduce((n,t)=>n+left(t),0)>=6&&game.points[id]>=15000?15:-20):0);if(publicWaits.some((tiles,other)=>other!==id&&tiles.includes(S.normal(a.reply.discard))))v-=1000000;if(a.reply.shuba)v+=shubaIncentive(game,id,h,wait,left,unseen);for(let l=0;l<3;l++)if(l!==id&&game.hands[l].lizhi)v-=analyzeDefense({tile:S.normal(a.reply.discard),visible,river:game.rivers[l].map(S.normal)}).score*(n>0?500:100);for(let l=0;l<3;l++)if(!game.hands[id].lizhi&&l!==id&&game.openRiichi[l]&&!game.furiten[l]&&!game.rivers[l].some(p=>S.waits(game.hands[l]).includes(S.normal(p)))&&game.score(l,game.hands[l],a.reply.discard.slice(0,2)+signedDirection(id,l),{preview:true}))v-=1000000;if(v>value){value=v;best=a;}}
   return best.reply;
  }
  // Keep the first version conservative: honor pon only when shanten improves after discard.
  const base=S.shanten(game.hands[id]);for(const a of options.filter(a=>a.reply.pon)){const h=game.hands[id].clone().fulou(a.reply.pon),s=S.normal(a.reply.pon);if(s[0]!=='z'||![1,5,6,7,(id-game.dealer+3)%3+1].includes(+s[1]))continue;for(const t of h.get_dapai()||[])if(S.shanten(h.clone().dapai(t))<base)return a.reply;}
  return options.find(a=>a.reply.pass)?.reply||options[0].reply;
 }
 function cpu(game,tuning=null,level=game.options.cpuLevel||'standard'){if(game.phase==='danChoice')return game.bestDanChoice();if(game.options.customSanma?.mighty)return legacyCpu(game);if(!tuning&&(level==='standard'||level==='expert'&&E.CpuProfiles.metadata.selected?.[game.options.house.rankOnly?'sanma-house':'sanma-general']==='baseline'))return legacyCpu(game);const cfg=tuning||E.CpuProfiles.profile(level,game.options.house.rankOnly?'sanma-house':'sanma-general'),evalCache=new Map(),winCache=new Map();const publicWaits=game.publicWaits,id=game.actor,options=game.actions();if(!options.length)return null;const win=options.find(a=>a.reply.win);if(win)return win.reply;const north=options.find(a=>a.reply.nuki);if(north)return north.reply;const discards=options.filter(a=>a.reply.discard);if(discards.length){const visible=new Map(),physical=new Map(),add=t=>{const raw=t.slice(0,2);physical.set(raw,(physical.get(raw)||0)+1);t=S.normal(t);visible.set(t,(visible.get(t)||0)+1);};J.rawTiles(game.hands[id].toString()).forEach(add);for(let l=0;l<3;l++){for(const t of game.rivers[l])if(!t.endsWith('-'))add(t);if(l!==id)for(const m of game.hands[l]._fulou)J.rawTiles(m).forEach(add);}game.indicators.filter(t=>t[0]!=='f').forEach(add);for(let l=0;l<3;l++)for(const t of game.extractedTiles?.[l]?.length?game.extractedTiles[l]:Array(game.north[l]).fill('z4'))add(t);const left=t=>game.tileConfig()&&!S.Custom.Tiles.playable(game.tileConfig(),S.normal(t))?0:Math.max(0,(game.options.customSanma?.scoring==='bingo'?(t[0]==='m'?0:['p7','s7'].includes(S.normal(t))?8:4):4)-(visible.get(S.normal(t))||0)),unseen=108-[...visible.values()].reduce((a,b)=>a+b,0);let best=discards[0],value=-Infinity;const ranked=[];
   for(const a of discards){const h=game.hands[id].clone().dapai(a.reply.discard),n=game.options.customSanma?game.shanten(h):S.shanten(h),wait=game.options.customSanma&&n===0?game.waits(h):S.waits(h);let ownValue=0;let v=-n*1000+wait.reduce((n,t)=>n+left(t),0)*cfg.wait+J.rawTiles(h.toString()).reduce((n,t)=>n+(t==='p0'||t==='s0'?8:t==='pA'||t==='sA'?4:0),0)*cfg.gem+(a.reply.riichi?(level==='standard'&&!tuning?35:cfg.riichi):0);if(n===0&&(level==='expert'||tuning)){const ready=h.clone();if(a.reply.riichi)ready._lizhi=true;const key=ready.toString();let extra=evalCache.get(key);if(extra===undefined){let total=0,count=0;const ds=new Map();for(const t of wait){if(/[ps]5/.test(t)){const mixed=game.options.house.fiveSet==='mixed';for(const [token,num] of [[t,mixed?2:0],[t[0]+'A',mixed?1:2],[t[0]+'0',mixed?1:2]])ds.set(token,Math.max(0,num-(physical.get(token)||0)));}else ds.set(t,left(t));}if(ready.lizhi)for(const type of game.options.pocchiTypes){const t=S.POCCHI[type];ds.set(t,Math.max(0,1-(physical.get(t)||0)));}for(const [t,n] of ds){if(!n||ready._bingpai[S.normal(t)[0]][+S.normal(t)[1]]>=4)continue;const r=game.score(id,ready.clone().zimo(t),null,{preview:true,honba:0});if(!r)continue;const point=id===game.dealer?r.pay.child*2:r.pay.child+r.pay.dealer;let chips=r.lines.reduce((n,l)=>n+l.amount,0)+(r.diceEligible?3:0)+(game.options.flowerRules.winter==='dice'?r.eff[3]*3.5:0);if(r.white)chips*=({normal:1,reverse:-1,double:2,reverseDouble:-2})[Object.keys(S.POCCHI).find(k=>S.POCCHI[k]===r.pocchi)]||1;const delta=[0,0,0];delta[id]=point;for(let other=0;other<3;other++)if(other!==id)delta[other]=-((id===game.dealer||other!==game.dealer)?r.pay.child:r.pay.dealer);const placement=cfg.placementEV?Search.placementGain(game.points,id,delta,game.options.house.fixedUma?[20,0,-20]:[20,-10,-10],game.round):0;total+=n*Math.max(1,point+(chips*2+placement)*cfg.chipValue);count+=n;}winCache.set(key,count?total/count:0);extra=count?Math.min(cfg.readyCap,Math.log2(1+total/count)*cfg.ready):-120;evalCache.set(key,extra);}ownValue=winCache.get(key)||0;v+=extra;}if(publicWaits.some((tiles,other)=>other!==id&&tiles.includes(S.normal(a.reply.discard))))v-=1000000;if(a.reply.shuba)v+=shubaIncentive(game,id,h,wait,left,unseen);for(let l=0;l<3;l++)if(l!==id&&game.hands[l].lizhi)v-=analyzeDefense({tile:S.normal(a.reply.discard),visible,river:game.rivers[l].map(S.normal)}).score*Search.defenseFactor(cfg.tacticalDefense?Math.max(n>0?cfg.defense:cfg.defenseReady,n>0?450:120):(n>0?cfg.defense:cfg.defenseReady),{enabled:cfg.tacticalDefense,shanten:n,turn:game.rivers[id].length,remaining:game.wall.length,dealerThreat:l===game.dealer,ownValue});for(let l=0;l<3;l++)if(!game.hands[id].lizhi&&l!==id&&game.openRiichi[l]&&!game.furiten[l]&&!game.rivers[l].some(p=>S.waits(game.hands[l]).includes(S.normal(p)))&&game.score(l,game.hands[l],a.reply.discard.slice(0,2)+signedDirection(id,l),{preview:true}))v-=1000000;if(cfg.tacticalDefense&&n>0&&game.hands.some((h,l)=>l!==id&&h.lizhi))v+=n*650;ranked.push({a,v,n,h});if(v>value){value=v;best=a;}}
   if(cfg.lookaheadWeight||cfg.lookaheadValueWeight){const cache=new Map();ranked.sort((a,b)=>b.v-a.v);const ceiling=ranked[0].v;for(const r of ranked.slice(0,cfg.lookaheadValueWeight?2:3)){if(r.n!==1||r.v<ceiling-300||r.v<-100000)continue;const key=r.h.toString();if(!cache.has(key))cache.set(key,Search.forecast(r.h,{shanten:S.shanten,waits:S.waits,left,normal:S.normal,keep:h=>J.rawTiles(h.toString()).reduce((v,t)=>v+(/[ps][0A]/.test(t)?8:0),0),unseen}).value);r.v+=cache.get(key)*(cfg.lookaheadWeight||0);if(cfg.lookaheadValueWeight){const mixed=game.options.house.fiveSet==='mixed',pool=t=>{const n=S.normal(t);if(t!==n)return [{tile:t,count:Math.max(0,1-(physical.get(t)||0)),special:true}];if(/[ps]5/.test(n))return [[n,mixed?2:0],[n[0]+'0',mixed?1:2],[n[0]+'A',mixed?1:2]].map(([tile,num])=>({tile,count:Math.max(0,num-(physical.get(tile)||0)),special:tile!==n}));if(n==='z5')return [[n,4-game.options.pocchiTypes.length],...game.options.pocchiTypes.map(k=>[S.POCCHI[k],1])].map(([tile,num])=>({tile,count:Math.max(0,num-(physical.get(tile)||0)),special:tile!==n}));return [{tile:n,count:left(n),special:false}];};const reward=(ready,t)=>{const h=ready.clone(),n=S.normal(t);if(h._bingpai[n[0]][+n[1]]>=4)return 0;if(h.menqian&&game.points[id]>=1000)h._lizhi=true;h.zimo(t);const key='future:'+h.toString();if(winCache.has(key))return winCache.get(key);const v=game.score(id,h,null,{preview:true,honba:0});if(!v){winCache.set(key,0);return 0;}const points=id===game.dealer?v.pay.child*2:v.pay.child+v.pay.dealer;let chips=v.lines.reduce((s,l)=>s+l.amount,0)+(v.diceEligible?3:0)+(game.options.flowerRules.winter==='dice'?v.eff[3]*3.5:0);if(v.white)chips*=({normal:1,reverse:-1,double:2,reverseDouble:-2})[Object.keys(S.POCCHI).find(k=>S.POCCHI[k]===v.pocchi)]||1;const value=Math.max(0,points+chips*cfg.chipValue*2);winCache.set(key,value);return value;};r.v+=Search.valuedForecast(r.h,{shanten:S.shanten,waits:S.waits,left,normal:S.normal,unseen,expand:pool,score:reward,wild:r.h.menqian?game.options.pocchiTypes.map(k=>S.POCCHI[k]):[],scoreBudget:cfg.valueBudget||128}).value*cfg.lookaheadValueWeight;}}ranked.sort((a,b)=>b.v-a.v);best=ranked[0].a;}
   if(cfg.beginner){game._beginnerTurns??=[0,0,0];if(++game._beginnerTurns[id]%3===0){ranked.sort((a,b)=>b.v-a.v);const second=ranked.slice(1).find(r=>r.n<=ranked[0].n&&r.v>-100000&&r.a.reply.discard.slice(0,2)!==ranked[0].a.reply.discard.slice(0,2));if(second)return second.a.reply;}}return best.reply;
  }
  // Keep the first version conservative: honor pon only when shanten improves after discard.
  const base=S.shanten(game.hands[id]);for(const a of options.filter(a=>a.reply.pon)){const h=game.hands[id].clone().fulou(a.reply.pon),s=S.normal(a.reply.pon);if(s[0]!=='z'||![1,5,6,7,(id-game.dealer+3)%3+1].includes(+s[1]))continue;for(const t of h.get_dapai()||[])if(S.shanten(h.clone().dapai(t))<base)return a.reply;}
  return options.find(a=>a.reply.pass)?.reply||options[0].reply;
 }
 function saveResult(storage,game){const key='houseki-sanma-results-v1';let record;try{record=JSON.parse(storage.getItem(key)||'{"games":[],"totals":{}}');}catch{throw Error('保存データを読み込めません。上書きはしません。');}if(!record||!Array.isArray(record.games)||!record.totals)throw Error('保存データが不正です');if(!game.results)throw Error('対局はまだ終了していません');if(record.games.some(g=>g.id===game.id))return record;for(const r of game.results){const t=record.totals[r.id]||{games:0,rankChips:0,bonusChips:0};record.totals[r.id]={games:t.games+1,rankChips:t.rankChips+r.rankChips,bonusChips:t.bonusChips+r.bonusChips};}record.games.push({id:game.id,at:new Date().toISOString(),results:game.results,ruleMeta:E.ResultRules.sanma(game.replayOptions||game.options),options:{customSanma:game.options.customSanma||null,customRuleName:game.options.customRuleName||'',flowerCopies:game.options.flowerCopies,flowerRules:game.options.flowerRules,pocchiTypes:game.options.pocchiTypes,pocchiIppatsuDice:game.options.pocchiIppatsuDice,house:game.options.house}});storage.setItem(key,JSON.stringify(record));return record;}
 return {...S,Game,cpu,saveResult};
};


},
"offline/sanma/scoring.js":function(module,exports,require){
'use strict';
module.exports=function(E){
 const H=require("offline/sanma/variants.js"),Custom=require("offline/sanma/custom.js"),scorePoints=require("offline/sanma/points.js")(E),Bingo=require("offline/sanma/super-bingo.js");
 const Dan=require("offline/sanma/dan.js");const {M,J}=E,normal=t=>M.Shoupai.normal_pai(t).slice(0,2),FLOWERS=['春','夏','秋','冬'];
 const POCCHI={normal:'z0',reverse:'zA',double:'zB',reverseDouble:'zC'},POCCHI_NAMES={normal:'白ポッチ',reverse:'逆ポッチ',double:'倍ポッチ',reverseDouble:'逆倍ポッチ'};
 const DEFAULT_FLOWERS={spring:'linked',summer:'rank',autumn:'dora',winter:'alice'};
 const VARIANTS={spring:['linked','fixed','tulip','off'],summer:['rank','han','off'],autumn:['dora','double','chips','off'],winter:['alice','tulip','dice','chips','off']};
 function options(extra={}){if(extra.customSanma){const c=Custom.validate(extra.customSanma),base=options({...extra,flowerCopies:extra.flowerCopies===0?1:extra.flowerCopies??1,customSanma:null,customRuleName:c.name});if(c.scoring==='dan')return {...base,customSanma:c,customRuleName:c.name,flowerCopies:0,pocchiTypes:[],flowerRules:{spring:'off',summer:'off',autumn:'off',winter:'off'},pocchiIppatsuDice:false,house:H.validate({...H.DEFAULTS,bustAtZero:true,rankOnly:true,southExtension:true,tableRiichi:true,lowPointRiichi:false,riichiPass:true,lastDice:false,pao:false,localTriplets:true,openChantaReduction:true,quadPairs:false,smallWheel:true,honbaRon:2000,fiveMangan:true})};if(c.scoring==='bingo')return {...base,customSanma:c,customRuleName:c.name,flowerCopies:1,pocchiTypes:[],flowerRules:{spring:'off',summer:'off',autumn:'off',winter:'off'},pocchiIppatsuDice:false,house:H.validate({...H.DEFAULTS,bustAtZero:c.bustAtZero,rankOnly:true,tableRiichi:false,lowPointRiichi:false,riichiPass:false,lastDice:false,pao:false,localTriplets:false})};return {...base,customSanma:c,customRuleName:c.name,house:H.validate({...base.house,bustAtZero:c.bustAtZero}),...(c.scoring==='points'?{flowerCopies:c.flowerCopies,pocchiTypes:[],flowerRules:{spring:'off',summer:'off',autumn:'off',winter:'off'},pocchiIppatsuDice:false,house:H.validate({...H.DEFAULTS,bustAtZero:c.bustAtZero,tableRiichi:!c.mighty,lowPointRiichi:false,riichiPass:!c.mighty,lastDice:false,pao:false})}:{})};}if(extra.customRuleName!==undefined&&(typeof extra.customRuleName!=='string'||[...extra.customRuleName.trim()].length>40||/[\u0000-\u001f\u007f]/.test(extra.customRuleName)))throw Error('カスタムルール名は40文字以内です');if(extra.cpuLevel!==undefined)E.CpuProfiles.validate(extra.cpuLevel);const flowerRules={...DEFAULT_FLOWERS,...extra.flowerRules};for(const [k,values]of Object.entries(VARIANTS))if(!values.includes(flowerRules[k]))throw Error('華の設定が不正です');if(extra.flowerCopies!==undefined&&![1,2].includes(extra.flowerCopies))throw Error('華は4枚または8枚です');if(extra.pocchiType&&!['normal','reverse','double','reverseDouble'].includes(extra.pocchiType))throw Error('ポッチの設定が不正です');const pocchiTypes=extra.pocchiTypes??(extra.whitePocchi===false?[]:[extra.pocchiType||'normal']);if(!Array.isArray(pocchiTypes)||pocchiTypes.length>4||new Set(pocchiTypes).size!==pocchiTypes.length||pocchiTypes.some(t=>!POCCHI[t]))throw Error('ポッチは各種類1枚・合計4枚までです');return {house:H.validate(extra.house),pocchiTypes,flowerCopies:1,whitePocchi:true,pocchiType:'normal',pocchiIppatsuDice:false,...extra,house:H.validate(extra.house),flowerRules};}
 function rule(house={},customSanma=null){if(['points','bingo','dan'].includes(customSanma?.scoring)){const c=Custom.validate(customSanma),gemTiles={};Object.assign(gemTiles,Custom.Tiles.gems(c));if(c.redFives)for(const suit of ['p','s'])if(!Object.values(gemTiles).some(g=>g.base===suit+'5'))gemTiles[suit+'0']={id:'red-'+suit,name:'赤',base:suit+'5',han:1,effect:'fixed',chips:0};return M.rule({'配給原点':c.startPoints,'赤牌':{m:0,p:0,s:0},'カンドラ後乗せ':false,'切り上げ満貫あり':false,'数え役満あり':true,'場風牌':[1],gemTiles,sanmaDan:c.scoring==='dan',gemSelection:c.gemSelection,jewelSelectedOnly:true,jewelBonus:!!c.gemSelection.length,fullJewel:!!c.gemSelection.length,nekkyou:c.gemMode==='hard'});}const v=H.validate(house);const gemTiles={};for(const s of ['p','s'])for(const [ch,color,chips]of [['0','金',v.fiveSet==='mixed'?2:1],['A','赤',v.fiveSet==='mixed'?1:0]])gemTiles[s+ch]={id:'sanma-'+s+ch,name:color+'5'+s,base:s+'5',han:1,effect:'fixed',chips,pocchi:false};gemTiles.z0={id:'topaz',name:'白ポッチ',base:'z5',han:0,effect:'fixed',chips:0,pocchi:true};return M.rule({'カンドラ後乗せ':false,'配給原点':35000,'赤牌':{m:0,p:0,s:0},'切り上げ満貫あり':true,'役満の複合あり':v.doubleYakuman,'ダブル役満あり':false,'数え役満あり':true,'場風牌':[1],'ツモ番なしリーチあり':v.lastRiichi,'リーチ後暗槓許可レベル':2,gemTiles,gemSelection:[],jewelBonus:false,fullJewel:false});}
 function makeWall(o,rng=Math.random){if(o.customSanma?.scoring==='bingo'){const a=Bingo.wall();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}if(['points','dan'].includes(o.customSanma?.scoring)){const c=Custom.validate(o.customSanma),a=[];for(const suit of ['m','p','s','z'])for(let n=1;n<=(suit==='z'?7:9);n++){const tile=suit+n;if(!Custom.Tiles.settings(c,tile).included)continue;const specials=Object.entries(rule({},c).gemTiles).filter(([t,g])=>g.base===tile).map(([t])=>t);for(let i=0;i<4;i++)a.push(specials[i]||tile);}for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}for(let f=1;f<=4;f++)for(let i=0;i<c.flowerCopies;i++){const low=(c.noDeadWall?0:4)+1;a.splice(low+Math.floor(rng()*(a.length-low+1)),0,'f'+f);}return a;}const v=H.validate(o.house),a=[];for(const s of ['m','p','s','z'])for(let n=1;n<=(s==='z'?7:9);n++){if(s==='m'&&n!==1&&n!==9)continue;for(let i=0;i<4;i++)a.push(s+((s==='p'||s==='s')&&n===5?(v.fiveSet==='mixed'?(i<2?'5':i===2?'A':'0'):(i<2?'0':'A')):s==='z'&&n===5&&i<o.pocchiTypes.length?POCCHI[o.pocchiTypes[i]][1]:n));}for(let f=1;f<=4;f++)for(let i=0;i<o.flowerCopies;i++)a.push('f'+f);for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
 function counts(hand){return J.rawTiles(hand.toString()).map(normal);}
 function sevenPairs(hand){if(hand._fulou.length)return false;const a=counts(hand),c={};for(const t of a)c[t]=(c[t]||0)+1;return a.length===14&&Object.values(c).every(n=>n%2===0);}
 function shanten(hand){if(hand._fulou.length)return M.Util.xiangting(hand);let pairs=0;for(const s of ['m','p','s','z'])for(let n=1;n<=(s==='z'?7:9);n++)pairs+=Math.floor((hand._bingpai[s][n]||0)/2);return Math.min(M.Util.xiangting(hand),6-pairs);}
 function waits(hand){if(hand._zimo)return [];const n=shanten(hand),out=[];for(const s of ['m','p','s','z'])for(let i=1;i<=(s==='z'?7:9);i++){if(s==='m'&&i!==1&&i!==9||hand._bingpai[s][i]>=4)continue;if(shanten(hand.clone().zimo(s+i))<n)out.push(s+i);}return out;}
 function indicator(t){if(t[0]==='f')return null;return normal(t)==='m1'?'m8':normal(t);}
 function dora(t){return t[0]==='f'?null:M.Shan.zhenbaopai(indicator(t));}
 function springDelta(before,after,o){if(['off','tulip'].includes(o.flowerRules.spring))return 0;if(o.flowerRules.spring==='fixed')return after.length-before.length;return after.filter(t=>t==='f1').length*after.length-before.filter(t=>t==='f1').length*before.length;}
 function effects(flowers,indicators){return [1,2,3,4].map(n=>flowers.filter(t=>t==='f'+n).length+indicators.filter(t=>t==='f'+n).length);}
 function payments(han,yakuman,summer,dealer,tsumo,honba=0,house={}){const v=H.validate(house);let base,tier;
  if(yakuman){base=8000;tier=7;}else if(han>=14){base=8000;tier=7;}else if(han>=11){base=6000;tier=6;}else if(han>=8){base=4000;tier=5;}else if(han>=6){base=3000;tier=4;}else if(han>=4){base=2000;tier=3;}else {tier=Math.max(0,han-1);base=30*2**(han+2);}
  const tiers=[240,480,960,2000,3000,4000,6000,8000,10000];tier=Math.min(v.fiveMangan?8:7,tier+summer);if(summer)base=tiers[tier];if(yakuman&&Number(yakuman)>1)base*=Math.min(2,Number(yakuman));const round=n=>Math.ceil(n/1000)*1000;
  const split=[[1000,1000],[1000,1000],[1000,3000],[3000,5000],[4000,8000],[6000,10000],[8000,16000],[12000,20000],[15000,25000]][tier],multiple=yakuman&&Number(yakuman)>1?Math.min(2,Number(yakuman)):1;
  return {tier,base,label:['1翻','2翻','3翻','満貫','跳満','倍満','三倍満',yakuman?'役満':'数え役満','5倍満'][tier],ron:round(base*(dealer?6:4))+honba*v.honbaRon,child:(dealer?round(base*3):split[0]*multiple)+honba*1000,dealer:(dealer?round(base*3):split[1]*multiple)+honba*1000};
 }
 function score({hand,ron=null,seat=1,rule:gameRule=rule(),indicators=[],ura=[],north=0,flowers=[],flowerRules=DEFAULT_FLOWERS,ippatsu=false,rinshan=false,last=false,honba=0,qianggang=false,openRiichi=false,tianhu=0,house={},roundWind=0,discardedDora=false,openPush=false,customSanma=null,bingoWall=null}){if(customSanma?.scoring==='dan')return Dan.score(E,arguments[0],a=>score(a));if(customSanma?.scoring==='bingo')return Bingo.score(E,arguments[0]);if(customSanma?.scoring==='points'){
   if(customSanma.mighty&&!arguments[0].mightyResolved){const Special=require("offline/special-rules.js"),physical=ron?hand.clone().zimo(ron.slice(0,2)):hand;let best=null,value=-Infinity;for(const [t,h]of Special.candidates(M,J,physical,x=>Custom.Tiles.playable(customSanma,x))){let logical=h;if(ron)logical=h.clone().dapai(ron.slice(0,2));const r=scorePoints({...arguments[0],hand:logical,mightyResolved:true});if(!r)continue;const v=(ron?r.pay.ron:seat===0?r.pay.child*2:r.pay.child+r.pay.dealer)*10000+r.lines.reduce((n,l)=>n+l.amount,0);if(v>value){value=v;best={...r,mightyAs:t,physical:physical.toString()};}}return best;}
   return scorePoints(arguments[0]);
  }
  // Hidden indicators affect a hand only after a closed riichi win.
  ura=hand.lizhi&&hand.menqian?ura:[];
  const v=H.validate(house);if(!arguments[0].rule)gameRule={...rule(v),'場風牌':[roundWind+1]};
  // Evaluate wildcard candidates with sanma's own seven-pairs and flower scoring too.
  if(!ron&&hand.lizhi&&Object.values(POCCHI).includes(hand._zimo)){
   const base=hand.clone().dapai(hand._zimo);let best=null,bestValue=-Infinity,bestChips=-Infinity;
   for(const t of waits(base)){const r=score({...arguments[0],hand:base.clone().zimo(t)});if(!r)continue;if(customSanma?.tileChips?.length)r.lines=r.lines.filter(l=>!l.tile).concat(require("offline/tile-chips.js").breakdown(customSanma.tileChips,counts(hand),{north}));const value=seat===0?r.pay.child*2:r.pay.child+r.pay.dealer,chips=r.lines.reduce((n,l)=>n+l.amount,0);if(value>bestValue||value===bestValue&&chips>bestChips){best={...r,pocchiAs:t,pocchi:hand._zimo,white:true,diceEligible:r.diceEligible,physical:hand.toString()};bestValue=value;bestChips=chips;}}
   if(best){best.diceEligible=v.instantPocchi?best.diceEligible||ippatsu:true;if(v.instantPocchi&&ippatsu){if(v.instantIncludesIppatsu)best.lines=best.lines.filter(l=>l.label!=='一発');best.lines=best.lines.concat({label:'即ポッチ',amount:3});}}return best;
  }
  const physical=ron?hand.clone().zimo(ron.slice(0,2)):hand,eff=effects(flowers,indicators.concat(v.flowerUra?ura:[])),baopai=indicators.map(indicator).filter(Boolean),fubaopai=hand.lizhi?ura.map(indicator).filter(Boolean):[];
  let r=M.Util.hule(hand,ron,M.Util.hule_param({rule:gameRule,menfeng:seat,zhuangfeng:roundWind,lizhi:hand.lizhi?1:0,yifa:ippatsu,lingshang:rinshan,qianggang,tianhu,haidi:last&&!rinshan?(ron?2:1):0,baopai,fubaopai,jewelChoice:arguments[0].jewelChoice,jewelIndicators:arguments[0].jewelIndicators,pocchi:arguments[0].danPocchiPhysical?._zimo}));
  if(sevenPairs(physical)&&(!arguments[0].danMode||new Set(counts(physical)).size===7)){
   const a=counts(physical),suits=new Set(a.map(t=>t[0])),ys=[{name:'七対子',fanshu:2}];if(hand.lizhi)ys.push({name:'立直',fanshu:1});if(!ron)ys.push({name:'門前清自摸和',fanshu:1});if(ippatsu)ys.push({name:'一発',fanshu:1});if(qianggang)ys.push({name:'槍槓',fanshu:1});if(tianhu)ys.push({name:tianhu===1?'天和':'地和',fanshu:'*'});if(a.every(t=>t[0]==='z'))ys.push({name:'字一色',fanshu:'*'});if(a.every(t=>['s2','s3','s4','s6','s8','z6'].includes(t)))ys.push({name:'緑一色',fanshu:'*'});if(a.every(t=>t[0]!=='z'&&/[19]/.test(t[1])))ys.push({name:'清老頭',fanshu:'*'});if(last)ys.push({name:ron?'河底撈魚':'海底摸月',fanshu:1});if(a.every(t=>t[0]!=='z'&&!/[19]/.test(t[1])))ys.push({name:'断幺九',fanshu:1});if(a.every(t=>t[0]==='z'||/[19]/.test(t[1])))ys.push({name:'混老頭',fanshu:2});const quads=Object.values(Object.fromEntries(a.map(t=>[t,a.filter(x=>x===t).length]))).filter(n=>n===4).length;
   if(v.quadPairs&&quads)ys[0]={name:quads*4+'枚使い七対子',fanshu:quads===3?'*':quads*4};
   if(suits.size===1&&!suits.has('z'))ys.push({name:'大車輪',fanshu:'*'});
   else if(suits.size===2&&suits.has('z')){if(v.smallWheel){const pairHan=typeof ys[0].fanshu==='number'?ys[0].fanshu:2;ys[0]={name:'小車輪',fanshu:6};if(v.quadPairs&&quads===3)ys[0]={name:'12枚使い七対子',fanshu:'*'};else if(pairHan>2)ys.push({name:quads*4+'枚使い七対子の加翻',fanshu:pairHan-2});}else ys.push({name:'混一色',fanshu:3});}
   const red=J.rawTiles(physical.toString()).filter(t=>/[ps][0A]/.test(t)).length;if(red)ys.push({name:'赤・金ドラ',fanshu:red});for(const [name,ds]of [['ドラ',indicators],['裏ドラ',hand.lizhi?ura:[]]]){const n=ds.reduce((n,i)=>n+a.filter(t=>t===dora(i)).length,0);if(n)ys.push({name,fanshu:n});}const yakuman=ys.some(y=>y.fanshu==='*'),fan=ys.reduce((n,y)=>n+(typeof y.fanshu==='number'?y.fanshu:0),0);if(!r?.hupai||yakuman&&!r.damanguan||!r.damanguan&&(fan>(r.fanshu||0)||v.smallWheel&&ys.some(y=>y.name==='小車輪')&&fan===(r.fanshu||0)))r={hupai:yakuman?ys.filter(y=>y.fanshu==='*'):ys,fanshu:yakuman?undefined:fan,damanguan:yakuman?1:undefined,fu:30};
  }
  const local=[];if(v.localTriplets){for(const ms of M.Util.hule_mianzi(hand,ron)){const triples=ms.map(m=>M.Shoupai.normal_pai(m).replace(/[+=_!-]/g,'')).filter(m=>/^[mpsz]([1-9])\1\1/.test(m));if([1,2,3,4].filter(n=>triples.some(t=>t[0]==='z'&&+t[1]===n)).length>=3&&!local.some(y=>y.name==='三風'))local.push({name:'三風',fanshu:2});for(const suit of ['m','p','s'])for(let n=1;n<=7;n++){const len=[n,n+1,n+2,n+3].filter((x,i)=>i<3||x<=9).filter(x=>triples.some(t=>t[0]===suit&&+t[1]===x)).length;if(len>=3&&[n,n+1,n+2].every(x=>triples.some(t=>t[0]===suit&&+t[1]===x))&&!local.some(y=>y.name==='三連刻'))local.push({name:'三連刻',fanshu:2});if(n<=6&&len===4&&!local.some(y=>y.name==='四連刻'))local.push({name:'四連刻',fanshu:'*'});}}}if(local.length&&!r?.hupai?.length){const a=counts(physical),colored=J.rawTiles(physical.toString()).filter(t=>/^[ps][0A]$/.test(t)).length;if(colored)local.push({name:'赤・金ドラ',fanshu:colored});for(const [name,ds]of [['ドラ',indicators],['裏ドラ',hand.lizhi?ura:[]]]){const n=ds.reduce((n,i)=>n+a.filter(t=>t===dora(i)).length,0);if(n)local.push({name,fanshu:n});}}if(local.length){r=r?.hupai?.length?{...r,hupai:r.hupai.concat(local),fanshu:(r.fanshu||0)+local.reduce((n,y)=>n+(typeof y.fanshu==='number'?y.fanshu:0),0)}:{hupai:local,fanshu:local.reduce((n,y)=>n+(typeof y.fanshu==='number'?y.fanshu:0),0)};}if(!r?.hupai?.length)return null;
  // North may only remain in kokushi or the four-winds yakuman hands.
  if(!arguments[0].danMode&&counts(physical).includes('z4')&&!r.hupai.some(y=>(v.northExtended?/国士無双|四喜|字一色/:/国士無双|四喜/).test(y.name)||v.northExtended&&y.name==='混一色'&&counts(physical).every(t=>t[0]==='m'||t[0]==='z')))return null;
  const a=counts(physical);if(r.pocchiAs){const i=a.indexOf('z5');if(i>=0)a[i]=r.pocchiAs;}
  let han=r.fanshu||0;const yaku=r.hupai.map(y=>({...y,name:openRiichi&&y.name==='立直'?'オープンリーチ':y.name}));
  for(const y of yaku){if(y.name==='混全帯幺九'){const n=v.openChantaReduction&&!hand.menqian?2:4;han+=n-Number(y.fanshu);y.fanshu=n;}if(y.name==='純全帯幺九'){const n=v.openChantaReduction&&!hand.menqian?4:6;han+=n-Number(y.fanshu);y.fanshu=n;}}
  if(yaku.some(y=>y.name==='混一色')&&a.every(t=>t[0]==='m'||t[0]==='z')){r={...r,damanguan:1};const other=v.doubleYakuman?yaku.filter(y=>typeof y.fanshu==='string'):[];yaku.splice(0,yaku.length,...other,{name:'萬子混一色',fanshu:'*'});}
  const nuki=north*(1+(v.fourNorthEight&&north===4?1:0)+indicators.filter(i=>dora(i)==='z4').length+(hand.lizhi?ura.filter(i=>dora(i)==='z4').length:0));if(nuki){han+=nuki;yaku.push({name:'抜きドラ',fanshu:nuki});}
  const extraUra=north*(hand.lizhi?ura.filter(i=>dora(i)==='z4').length:0);
  if(eff[2]&&flowerRules.autumn==='dora'){const n=a.filter(t=>/[ps]5/.test(t)).length*eff[2];han+=n;if(n)yaku.push({name:'秋ドラ',fanshu:n});}
  if(eff[1]&&flowerRules.summer==='han'){han+=eff[1];yaku.push({name:'夏の加翻',fanshu:eff[1]});}
  if(eff[2]&&flowerRules.autumn==='double'){const fives=a.filter(t=>/[ps]5/.test(t));const n=(v.autumnColoredOnly?J.rawTiles(physical.toString()).filter(t=>/^[ps][0A]$/.test(t)).length:fives.length)+(v.autumnColoredOnly?0:fives.reduce((n,t)=>n+indicators.concat(hand.lizhi?ura:[]).filter(i=>dora(i)===t).length,0));han+=n;if(n)yaku.push({name:'秋・5筒5索ドラ倍増',fanshu:n});}
  if(v.closedKanHan){const n=hand._fulou.filter(m=>!/[+=-]/.test(m)).length;if(n){han+=n;yaku.push({name:'暗槓加翻',fanshu:n});}}if(openPush)yaku.push({name:'オープンへの押し出し',fanshu:'*'});if(v.riichiOnly&&hand.lizhi&&north===0&&flowers.length===0&&!indicators.concat(ura).some(t=>t[0]==='f')&&!ippatsu&&!discardedDora&&yaku.every(y=>['立直','オープンリーチ','門前清自摸和'].includes(y.name)))yaku.push({name:ron?'リーチのみ':'リーヅモのみ',fanshu:'*'});const realYaku=yaku.filter(y=>typeof y.fanshu==='string');if(realYaku.length){r={...r,damanguan:v.doubleYakuman?Math.min(2,new Set(realYaku.map(y=>y.name)).size):1};yaku.splice(0,yaku.length,...realYaku);}const pay=payments(han,r.damanguan||0,flowerRules.summer==='rank'?eff[1]:0,seat===0,!ron,honba,v),lines=[];if(r.damanguan===2)pay.label='ダブル役満';const add=(label,amount)=>{if(amount)lines.push({label,amount});};
  add('一発',ippatsu?v.ippatsuChips:0);add('裏ドラ',v.uraChips?extraUra+(hand.lizhi?ura.reduce((n,i)=>n+a.filter(t=>t===dora(i)).length,0):0):0);add('抜き北',north);const gold=J.rawTiles(physical.toString()).filter(t=>t==='p0'||t==='s0').length;const coloredDouble=eff[2]&&flowerRules.autumn==='double'?2:1;add('金牌',gold*(v.fiveSet==='mixed'?2:1)*coloredDouble);if(v.fiveSet==='mixed')add('赤牌',J.rawTiles(physical.toString()).filter(t=>/^[ps]A$/.test(t)).length*coloredDouble);add('春の表示牌',['off','tulip'].includes(flowerRules.spring)?0:indicators.filter(t=>t==='f1').length*5);if(flowerRules.autumn==='chips')add('秋の祝儀',eff[2]);if(flowerRules.winter==='chips')add('冬の祝儀',eff[3]*2);
  if(r.damanguan)add('本役満',ron?20:10);else if(pay.tier===8)add('5倍満',10);else if(pay.tier===7)add('数え役満',5);else if(pay.tier===6)add('三倍満',3);
  if(v.excessChips&&!r.damanguan&&han>=15)add('数え役満の超過翻',han-14);
  if(customSanma?.tileChips?.length)lines.push(...require("offline/tile-chips.js").breakdown(customSanma.tileChips,counts(physical),{north}));
  const white=!!r.pocchiAs&&Object.values(POCCHI).includes(hand._zimo)&&hand.lizhi,allFlowers=[1,2,3,4].every(n=>flowers.includes('f'+n)||!v.fourFlowerOwn&&indicators.includes('f'+n)),fourNorth=v.fourNorthEight?north===4:north+indicators.filter(t=>normal(t)==='z4').length>=4;const allStar=v.allStar&&hand.menqian&&['p0','pA','s0','sA'].every(t=>J.rawTiles(physical.toString()).filter(x=>x===t).length===(v.fiveSet==='mixed'?1:2));
  return {...r,fu:30,han,yaku,pay,lines,eff,tiles:a,physical:physical.toString(),white,extraUra,gold,allFlowers,fourNorth,allStar,tianhu,diceRuns:r.damanguan||1,diceEligible:!!r.damanguan||pay.tier===8||fourNorth||allFlowers||(v.fiveSet==='original'&&gold===4)||allStar||(v.lastDice&&last)||(!v.instantPocchi&&white),override:v.stackFourSets?0:north===4&&flowers.length===8?200:flowers.length===8||fourNorth&&allFlowers?100:0,allPayBonus:(v.stackFourSets&&north===4&&[1,2,3,4].every(n=>flowers.includes('f'+n))?100:0)+(v.heavenFifty&&tianhu?50:0)};
 }
 function alice({tiles,wall,mode='alice',open=false,winter=1,guarantee=0,north=0}){tiles=tiles.concat(Array(north).fill('z4'));const reveals=[];let chips=0,index=0,safety=guarantee;const tulip=mode==='tulip'||winter>=2,width=mode==='tulip'&&winter>=2?2:1,mult=tulip?1:open?1:2;
  function hit(p){if(p[0]==='f')return 0;const t=normal(p),choices=[t];if(tulip){const s=t[0],n=+t[1];if(s==='z'){const lo=n<5?1:5,hi=n<5?4:7;choices.push(s+(n===lo?hi:n-1),s+(n===hi?lo:n+1));}else if(s==='m')choices.push('m'+(n===1?9:1));else choices.push(s+(n===1?9:n-1),s+(n===9?1:n+1));}return tiles.filter(t=>choices.includes(t)).length;}
  while(index+width<=wall.length){const group=wall.slice(index,index+width);index+=width;const hits=group.reduce((n,t)=>n+hit(t),0);reveals.push({tiles:group,hits});chips+=hits*mult;if(!hits){if(safety)safety--;else break;}}
  return {chips,reveals,mode:tulip?'チューリップ':'アリス',multiplier:mult};
 }
 function tableTulip({tiles,flowers=[],indicators=[],wall=[],north=0}){const owned=tiles.concat(Array(north).fill('z4'),flowers,indicators.filter(t=>t[0]==='f')),reveals=[];let chips=0;for(const p of wall){let hits=0;if(p[0]==='f')hits=owned.filter(t=>t[0]==='f').length*3;else{const r=alice({tiles:owned.filter(t=>t[0]!=='f'),wall:[p],mode:'tulip',winter:1});hits=r.chips*(p[0]==='m'?2:1);}reveals.push({tiles:[p],hits});chips+=hits;if(!hits)break;}return {chips,reveals,mode:'チューリップ（宝石麻雀ルール）',multiplier:1};}
 function oneDie(rng=Math.random){const n=1+Math.floor(rng()*6);return {chips:n,rolls:[[n]]};}
 function twoDice(rng=Math.random){return dice(rng);}
 function dice(rng=Math.random){const rolls=[];let chips=0;for(let i=0;i<100;i++){const a=1+Math.floor(rng()*6),b=1+Math.floor(rng()*6),n=a===1&&b===1?20:a+b;rolls.push([a,b]);chips+=n;if(a!==b)break;}return {chips,rolls};}
 return {H,Custom,Bingo,Dan,tableTulip,FLOWERS,POCCHI,POCCHI_NAMES,DEFAULT_FLOWERS,VARIANTS,options,rule,makeWall,normal,counts,shanten,waits,sevenPairs,springDelta,effects,payments,score,alice,dice,oneDie,twoDice,dora};
};


},
"offline/sanma/custom.js":function(module,exports,require){
'use strict';
const TileChips=require("offline/tile-chips.js"),Tiles=require("offline/sanma/custom-tiles.js"),Special=require("offline/special-rules.js");
const integer=(n,min,max,label)=>{if(!Number.isSafeInteger(n)||n<min||n>max)throw Error(label+'は'+min+'〜'+max+'の整数です');return n;};
function validate(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1)throw Error('カスタム三麻の形式が不正です');
 const name=typeof value.name==='string'?require("offline/result-rules.js").ruleName(value.name).trim():'';
 if(!name||[...name].length>40||/[\u0000-\u001f\u007f]/.test(name))throw Error('ルール名は1〜40文字です');
 const scoring=value.scoring??'points',length=value.length??'east',tsumo=value.tsumo??'loss',dealerRepeat=value.dealerRepeat??'tenpai';
 if(!['points','goto','bingo','dan'].includes(scoring)||!['east','south'].includes(length)||!['loss','split'].includes(tsumo)||!['tenpai','always'].includes(dealerRepeat))throw Error('対局形式が不正です');
 for(const k of ['redFives','nuki','bustAtZero','agariYame'])if(value[k]!==undefined&&typeof value[k]!=='boolean')throw Error('ルール設定が不正です');
 const startPoints=integer(value.startPoints??(scoring==='bingo'?30000:35000),1000,100000,'開始点'),returnPoints=integer(value.returnPoints??(scoring==='bingo'?30000:40000),1000,100000,'返し点');
 if(startPoints%1000||returnPoints%1000)throw Error('開始点・返し点は1000点単位です');
 if((value.notenPool??(scoring==='bingo'?2000:3000))%1000||(value.honbaRon??300)%100||(value.honbaEach??100)%100)throw Error('本場は100点単位、罰符は1000点単位です');
 if(scoring==='bingo'&&(length!=='east'||startPoints!==30000||returnPoints!==30000||(value.notenPool??2000)!==2000))throw Error('スーパービンゴは東風・30000点開始／返し・罰符2000点です');
 const settlement=value.settlement??'points',chipPoint=value.chipPoint??1;if(!['points','rank'].includes(settlement)||!Number.isFinite(chipPoint)||chipPoint<0.1||chipPoint>1000||Math.round(chipPoint*10)!==chipPoint*10)throw Error('精算方法と祝儀換算（0.1〜1000pt、0.1pt単位）を確認してください');
 const uma=value.uma??[20,0,-20];if(!Array.isArray(uma)||uma.length!==3||uma.some(n=>!Number.isSafeInteger(n)||Math.abs(n)>1000)||uma.reduce((a,b)=>a+b)!==0)throw Error('ウマは3人分・合計0の整数です');
 if(scoring==='bingo'&&value.tileChips?.some(r=>r.tile?.[0]==='m'))throw Error('スーパービンゴに萬子はありません');
 if(value.danRiichiMode!==undefined&&!['choice','all'].includes(value.danRiichiMode)||value.danExtractTiming!==undefined&&!['win','instant'].includes(value.danExtractTiming))throw Error('黒船風ルールの追加設定が不正です');const tileRules=Tiles.tileRules(value.tileRules,value.nuki??true),specialTiles=Tiles.specials(value.specialTiles),gemSelection=Tiles.selection(value.gemSelection),gemMode=value.gemMode??'normal';if(!['normal','hard'].includes(gemMode))throw Error('宝石モードが不正です');if(scoring==='points'&&gemSelection.some(id=>!Tiles.settings({tileRules},require("offline/jewels.js").BY_ID[id].base).included))throw Error('山にない牌の宝石は設定できません');
 const mighty=Special.flag(value,'mighty'),noDeadWall=Special.flag(value,'noDeadWall'),homeRun=Special.flag(value,'homeRun'),flowerCopies=Special.flowers(value.flowerCopies);if(mighty&&scoring!=='points')throw Error('万能牌12枚は点数三麻で使用してください');if(noDeadWall&&['bingo','dan','goto'].includes(scoring))throw Error('王牌なしは点数三麻で使用してください');if(mighty&&gemSelection.some(id=>require("offline/jewels.js").BY_ID[id].pocchi)||mighty&&specialTiles.some(t=>t.pocchi))throw Error('少牌の万能牌とポッチは併用できません');if(flowerCopies&&scoring!=='points')throw Error('花牌の枚数指定は点数三麻で使用してください');return {version:1,name,mighty,noDeadWall,homeRun,flowerCopies,tileRules,specialTiles,gemSelection,gemMode,danRiichiMode:value.danRiichiMode==='all'?'all':'choice',danInitialIndicators:integer(value.danInitialIndicators??1,1,2,'開始ドラ表示枚数'),danExtractTiming:value.danExtractTiming==='instant'?'instant':'win',tileChips:TileChips.validate(value.tileChips,{sanma:true}),scoring,settlement,chipPoint,length,startPoints,returnPoints,uma:uma.slice(),tsumo,dealerRepeat,redFives:scoring==='bingo'?true:value.redFives??true,nuki:scoring==='bingo'?false:value.nuki??true,bustAtZero:value.bustAtZero??false,agariYame:value.agariYame??true,honbaRon:integer(value.honbaRon??300,0,10000,'ロン本場'),honbaEach:integer(value.honbaEach??100,0,10000,'ツモ本場'),notenPool:integer(value.notenPool??(scoring==='bingo'?2000:3000),0,12000,'ノーテン罰符')};
}
function mighty(){return validate({version:1,name:'少牌マイティ風・基本',mighty:true,noDeadWall:true,length:'south',startPoints:30000,returnPoints:30000,redFives:false,nuki:false,tsumo:'split',honbaRon:200,honbaEach:100,notenPool:3000});}
function defaults(name='点数三麻・東風'){return validate({version:1,name});}
function finish(points,order,value,chips=[0,0,0]){
 const c=validate(value),oka=(c.returnPoints-c.startPoints)*3/1000;
 return order.map((id,index)=>({id,rank:index+1,points:points[id],score:c.scoring==='points'?Math.round(((c.settlement==='rank'?0:(points[id]-c.returnPoints)/1000+(index===0?oka:0))+c.uma[index])*1000)/1000:0,rankChips:c.scoring==='points'?((c.settlement==='rank'?0:(points[id]-c.returnPoints)/1000+(index===0?oka:0))+c.uma[index])/c.chipPoint:undefined,chipPoint:c.chipPoint,settlement:c.settlement,bonusChips:chips[id]}));
}
const bingo=(name='スーパービンゴ')=>validate({version:1,name,scoring:'bingo',length:'east',startPoints:30000,returnPoints:30000,notenPool:2000,nuki:false,agariYame:true});
function describe(value){const c=validate(value),lines=[c.name+' ／ '+(c.length==='south'?'東南戦':'東風戦')+' ／ '+c.startPoints+'点開始'];if(c.scoring==='dan')lines.push('黒船風ルール：北は全員共通の役牌（刻子・槓子で1翻）。東3局トップ40000点以上で終了、未満で南入。南場は40000点到達で終了。親は連荘を放棄できます。',(c.danRiichiMode==='choice'?'通常リーチは1000点。':'')+'特殊リーチ：待ち牌を全員に公開。5000点・祝儀2枚供託。和了時は表・裏各2枚追加。流局時は各相手に1枚、点棒は供託継続。','開始表示は表・裏各'+c.danInitialIndicators+'枚。0点でトビ、2枚オール払い。ロン1本場2000点・ツモ各1000点。','抜き5萬の色祝儀：'+(c.danExtractTiming==='instant'?'抜いた場で各家から受取。':'和了時に合算。')+'色牌は赤1・金2・プラチナ3枚、各1翻。色表示はドラ先へ色を引継ぎ。白ポッチ表示で白が万能化、裏ポッチは好きな通常ドラ・倍ポッチなら色も選択。','三風2翻・三連刻2翻・小車輪6翻。大車輪・萬子混一色・四連刻は役満。チャンタ4翻/鳴き2翻、純チャン6翻/鳴き4翻。','数え役満13翻、16翻以上5倍満。順位+10/0/−10、2着4万点未満はトップへ3枚、8万点以上トップは追加2枚オール。');else if(c.scoring==='points')lines.push((c.settlement==='rank'?'完全順位制（持ち点差なし）':c.returnPoints+'点返し・オカはトップへ加算')+' ／ ウマ '+c.uma.join('/'),'1000点＝1pt、祝儀1枚＝'+c.chipPoint+'pt。精算ptをチップに換算し祝儀収支と合算。');else if(c.scoring==='bingo')lines.push('スーパービンゴ：萬子なし・7筒7索各8枚・赤5各2枚・華4枚。七士無双／オールセブン。確変チューリップ・16Rを採用。');else lines.push('五等サンマを調整');if(['points','dan'].includes(c.scoring)){lines.push(...c.tileRules.map(r=>TileChips.label(r.tile)+'：'+(!r.included?'不使用':(r.hand?'手牌可':'手牌不可')+'・'+(r.extract?'抜き可':'抜き不可')+'・手牌ドラ'+(r.handDora?1:0)+'翻／抜きドラ'+(r.nukiDora?1:0)+'翻')));lines.push('宝石：'+(c.gemSelection.map(id=>require("offline/jewels.js").BY_ID[id].name).join('・')||'なし')+'（'+(c.gemMode==='hard'?'ハードモード':'通常')+'）','特殊牌：'+(c.specialTiles.map(t=>t.name+' '+t.han+'翻/'+t.chips+'枚').join('・')||'なし'));}if(c.homeRun)lines.push('満塁ホームラン：和了祝儀が状態により変化');if(c.mighty)lines.push('12枚＋仮想万能牌（基本版）');if(c.noDeadWall)lines.push('ツモり切り・表示ドラなし');if(c.flowerCopies)lines.push('花牌 '+c.flowerCopies*4+'枚（抜き1翻・1枚）');lines.push('牌別祝儀：'+TileChips.summary(c.tileChips));return lines;}
module.exports={validate,defaults,finish,bingo,mighty,Tiles,describe,dan:()=>require("offline/sanma/dan.js").profile()};


},
"offline/sanma/custom-tiles.js":function(module,exports,require){
'use strict';
const J=require("offline/jewels.js"),T=require("offline/tile-chips.js");
const BASES=['m1','m5','m9','z4'];
function tileRules(value,nuki=true){
 if(value!==undefined&&(!Array.isArray(value)||value.length>4||new Set(value.map(x=>x?.tile)).size!==value.length||value.some(x=>!BASES.includes(x?.tile))))throw Error('萬子・北の設定が不正です');
 return BASES.map(tile=>{const raw=value?.find(x=>x.tile===tile),r={tile,included:tile!=='m5',hand:true,extract:tile==='z4'&&nuki,handDora:false,nukiDora:tile==='z4',...raw};for(const k of ['included','hand','extract','handDora','nukiDora'])if(typeof r[k]!=='boolean')throw Error('萬子・北の設定が不正です');if(r.included&&!r.hand&&!r.extract)throw Error(T.label(tile)+'は手牌で使うか抜き牌にしてください');return r;});
}
const settings=(c,tile)=>c.tileRules.find(r=>r.tile===tile)||{tile,included:tile[0]!=='m',hand:tile[0]!=='m',extract:false,handDora:false,nukiDora:false};
const playable=(c,t)=>{const r=settings(c,t);return r.included&&r.hand;};
function specials(value=[]){if(!Array.isArray(value)||value.length>24)throw Error('特殊牌の形式が不正です');const seen=new Set();return value.map(t=>{const max=/^[ps][37]$/.test(t?.base)?1:/^(?:[mps]5|z5)$/.test(t?.base)?3:-1,key=t?.base+':'+t?.slot;if(max<0||!Number.isInteger(t.slot)||t.slot<0||t.slot>max||seen.has(key))throw Error('特殊牌の牌種・位置が不正です');seen.add(key);if(typeof t.name!=='string'||!t.name.trim()||[...t.name].length>40)throw Error('特殊牌名は1〜40文字です');for(const k of ['han','chips'])if(!Number.isSafeInteger(t[k])||t[k]<0||t[k]>(k==='han'?13:1000))throw Error('特殊牌の翻数・祝儀が不正です');if(t.pocchi!==undefined&&!['normal','double'].includes(t.pocchi))throw Error('ポッチの種類が不正です');if(t.pocchi&&t.base!=='z5')throw Error('ポッチは白に設定してください');return {base:t.base,slot:t.slot,name:t.name.trim(),han:t.han,chips:t.chips,color:T.color(t.color||'#38c9c5'),...(t.danColor&&['red','gold','platinum'].includes(t.danColor)?{danColor:t.danColor}:{}),...(t.pocchi?{pocchi:t.pocchi}:{})};});}
const token=t=>t.base[0]+(t.base[1]==='3'?['D','E'][t.slot]:t.base[1]==='7'?['F','G'][t.slot]:['0','A','B','C'][t.slot]);
function gems(c){const out={};for(const t of c.specialTiles||[])out[token(t)]={...t,id:'custom-sanma-'+t.base+'-'+t.slot,effect:'fixed',pocchi:!!t.pocchi,pocchiType:t.pocchi};const chosen=J.configure(c.gemSelection||[]);for(const g of Object.values(chosen))for(const [t,x]of Object.entries(out))if(x.base===g.base)delete out[t];Object.assign(out,chosen);return out;}
function selection(ids=[]){J.configure(ids);return ids.slice();}
function nextDora(c,t){const M=require("vendor/majiang-core/lib/shoupai.js"),normal=M.normal_pai(t).slice(0,2),s=normal[0];if(s==='m'){const list=BASES.filter(t=>t[0]==='m'&&settings(c,t).included);if(!list.length)return null;const i=list.indexOf(normal);return list[(i+1)%list.length];}if(s==='z'&&+normal[1]<=4){const list=['z1','z2','z3','z4'].filter(t=>settings(c,t).included);return list[(list.indexOf(normal)+1)%list.length];}return require("vendor/majiang-core/lib/shan.js").zhenbaopai(normal);}
module.exports={BASES,tileRules,settings,playable,specials,token,gems,selection,nextDora};


},
"offline/sanma/dan.js":function(module,exports,require){
'use strict';
// DAN wall, point limits, color inheritance and selectable custom rule preset.
const COLORS=Object.freeze({black:0,red:1,gold:2,platinum:3});
const POCCHI=Object.freeze(['normal','double']);
const SPEC=Object.freeze({
 id:'dan',name:'オススメ黒船風ルール',version:1,startingPoints:35000,rankOnly:true,
 firstChips:10,thirdChips:-10,secondThreshold:40000,secondBelowChips:-3,
 topThreshold:80000,topAllChips:2,honbaRon:2000,bustAtZero:true,bustAllChips:2,
 countedYakuman:13,fiveMangan:16,riichiPoints:5000,riichiChipDeposit:2,
 additionalVisible:2,additionalHidden:2
});
function integer(n,label){if(!Number.isSafeInteger(n))throw Error(label+'は整数です');return n;}
function base(value){
 if(typeof value!=='string'||!/^(?:m[159]|[ps][1-9]|z[1-7])$/.test(value))throw Error('黒船風ルールの牌種が不正です');
 return value;
}
function tile(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('牌の設定が不正です');
 const b=base(value.base),color=value.color??'black',pocchi=value.pocchi??null;
 if(!Object.hasOwn(COLORS,color))throw Error('色牌の設定が不正です');
 if(pocchi!==null&&(!POCCHI.includes(pocchi)||b!=='z5'))throw Error('ポッチの設定が不正です');
 if(b[0]==='z'&&color!=='black')throw Error('字牌に色は設定できません');
 return {base:b,color,pocchi,extracted:b==='m5'};
}
function wall(){
 const tiles=[];
 for(const s of ['m','p','s','z'])for(let n=1;n<=(s==='z'?7:9);n++){
  if(s==='m'&&![1,5,9].includes(n))continue;
  const colors=n===5&&s!=='z'?['platinum','gold','red','black']:['p','s'].includes(s)&&[3,7].includes(n)?['gold','red','black','black']:['black','black','black','black'];
  for(let i=0;i<4;i++)tiles.push(tile({base:s+n,color:colors[i],pocchi:s==='z'&&n===5&&i<2?POCCHI[i]:null}));
 }
 return tiles;
}
function rankSettlement(points,{initialDealer=0}={}){
 if(!Array.isArray(points)||points.length!==3)throw Error('3人分の持ち点が必要です');
 points.forEach(n=>integer(n,'持ち点'));if(![0,1,2].includes(initialDealer))throw Error('起家が不正です');
 const order=[0,1,2].sort((a,b)=>points[b]-points[a]||(a-initialDealer+3)%3-(b-initialDealer+3)%3),[first,second,third]=order;
 const ledger=[{from:third,to:first,amount:10,label:'順位祝儀'}];
 if(points[second]<SPEC.secondThreshold)ledger.push({from:second,to:first,amount:3,label:'2着4万点未満'});
 if(points[first]>=SPEC.topThreshold)for(const from of [second,third])ledger.push({from,to:first,amount:2,label:'8万点以上トップ'});
 const delta=[0,0,0];for(const t of ledger){delta[t.from]-=t.amount;delta[t.to]+=t.amount;}
 return {order,ledger,delta,results:order.map((id,index)=>({id,rank:index+1,points:points[id],rankChips:delta[id],score:0}))};
}
function limit(han,yakuman=0){
 integer(han,'翻数');integer(yakuman,'役満数');if(han<0||yakuman<0)throw Error('翻数・役満数が不正です');
 if(yakuman)return {base:8000*yakuman,label:yakuman===1?'役満':yakuman+'倍役満',counted:false};
 if(han>=16)return {base:10000,label:'5倍満',counted:true};
 if(han>=13)return {base:8000,label:'数え役満',counted:true};
 if(han>=11)return {base:6000,label:'三倍満',counted:false};
 if(han>=8)return {base:4000,label:'倍満',counted:false};
 if(han>=6)return {base:3000,label:'跳満',counted:false};
 if(han>=4)return {base:2000,label:'満貫',counted:false};
 return {base:30*2**(han+2),label:han+'翻',counted:false};
}
function nextDora(b){
 base(b);const s=b[0],n=+b[1];
 if(s==='m')return n===9?'m1':'m9';
 if(s==='z')return s+(n<5?n%4+1:(n-4)%3+5);
 return s+(n%9+1);
}
function visibleEffect(indicator){
 const t=tile(indicator);
 if(t.pocchi)return {target:'z5',pocchi:t.pocchi,color:null};
 return {target:nextDora(t.base),color:t.color==='black'?null:t.color,pocchi:null};
}
function hiddenChoice(indicator,choice){
 const t=tile(indicator);
 if(!t.pocchi)throw Error('任意の裏ドラを選べるのはポッチ表示だけです');
 const selected=tile(choice);
 if(selected.pocchi||t.pocchi==='normal'&&selected.color!=='black')throw Error('通常白ポッチの裏表示では通常ドラを選んでください');
 return {target:selected.base,color:t.pocchi==='double'&&selected.color!=='black'?selected.color:null,pocchi:null};
}
module.exports={SPEC,COLORS,POCCHI,tile,wall,rankSettlement,limit,nextDora,visibleEffect,hiddenChoice};

function profile(){const C=require("offline/sanma/custom.js"),specialTiles=[];for(const b of ['m5','p5','s5'])for(const [slot,color]of ['platinum','gold','red'].entries())specialTiles.push({base:b,slot,name:({platinum:'プラチナ',gold:'金',red:'赤'})[color]+require("offline/tile-chips.js").label(b),han:1,chips:COLORS[color],color:({platinum:'#b4b8ea',gold:'#e8b72c',red:'#e34b59'})[color],danColor:color});for(const b of ['p3','p7','s3','s7'])for(const [slot,color]of ['gold','red'].entries())specialTiles.push({base:b,slot,name:(color==='gold'?'金':'赤')+require("offline/tile-chips.js").label(b),han:1,chips:COLORS[color],color:color==='gold'?'#e8b72c':'#e34b59',danColor:color});for(const [slot,pocchi]of ['normal','double'].entries())specialTiles.push({base:'z5',slot,name:pocchi==='double'?'倍ポッチ':'白ポッチ',han:0,chips:0,color:pocchi==='double'?'#cf8bd7':'#a0c9df',pocchi});return C.validate({version:1,name:'オススメ黒船風ルール',scoring:'dan',length:'east',startPoints:35000,returnPoints:35000,settlement:'rank',uma:[10,0,-10],honbaRon:2000,honbaEach:1000,notenPool:2000,bustAtZero:true,nuki:false,specialTiles,tileRules:C.Tiles.tileRules(undefined,false).map(r=>({...r,...(r.tile==='m5'?{included:true,hand:false,extract:true,nukiDora:true}:{}),...(r.tile==='z4'?{extract:false,nukiDora:false}:{})}))});}
function descriptor(token,rule){const S=require("vendor/majiang-core/lib/shoupai.js"),g=require("offline/jewels.js").gemsFor(rule,token)[0];return {base:S.normal_pai(token).slice(0,2),color:g?.danColor||'black',pocchi:S.normal_pai(token).slice(0,2)==='z5'?(g?.pocchiType||(g?.pocchi?'normal':null)):null};}
function hiddenOptions(indicator,custom){const C=require("offline/sanma/custom.js"),items=[];for(const suit of ['m','p','s','z'])for(let n=1;n<=(suit==='z'?7:9);n++){const base=suit+n;if(!C.Tiles.settings(custom,base).included)continue;for(const color of indicator.pocchi==='double'&&suit!=='z'?['black','red','gold','platinum']:['black'])items.push({base,color});}return items;}
function score(E,args,baseScore){
 const {hand,ron=null,seat=1,rule:baseRule,indicators=[],ura=[],extractedTiles=[],customSanma,danChoices=[],pointsBefore=0,honba=0,danPocchiPhysical=null}=args,J=E.J,M=E.M,C=require("offline/sanma/custom.js"),rule=J.effectiveRule({...baseRule,jewelIndicators:indicators},indicators,hand.lizhi?ura:[]),hidden=hand.lizhi&&(hand.menqian||J.has(rule,hand,'turquoise'))?ura:[];
 const visibleEffects=indicators.map(t=>visibleEffect(descriptor(t,rule))),hiddenEffects=hidden.map((t,i)=>{const d=descriptor(t,rule);return d.pocchi?hiddenChoice(d,danChoices[i]||hiddenOptions(d,customSanma)[0]):{target:nextDora(d.base),color:d.color==='black'?null:d.color,pocchi:null};}),effects=visibleEffects.concat(hiddenEffects),drawn=hand._zimo,drawDescriptor=drawn?descriptor(drawn,rule):null,whiteEffect=drawDescriptor?.base==='z5'?visibleEffects.filter(e=>e.pocchi).at(-1):null,pocchi=drawDescriptor?.pocchi||whiteEffect?.pocchi;
 if(!ron&&!danPocchiPhysical&&(hand.lizhi&&pocchi||J.wildcard(rule,hand))){const ready=hand.clone().dapai(drawn);let best=null,value=-Infinity;for(const suit of ['m','p','s','z'])for(let n=1;n<=(suit==='z'?7:9);n++){const tile=suit+n;if(!C.Tiles.playable(customSanma,tile)||ready._bingpai[suit][n]>=4)continue;const r=score(E,{...args,hand:ready.clone().zimo(tile),danPocchiPhysical:hand},baseScore);if(!r)continue;const v=(ron?r.pay.ron:seat===0?r.pay.child*2:r.pay.child+r.pay.dealer)*10000+r.lines.reduce((n,l)=>n+l.amount,0)*(pocchi==='double'?2:1);if(v>value){value=v;best={...r,white:true,pocchi:drawn,pocchiAs:tile,danPocchiType:pocchi,pocchiName:rule.gemTiles?.[drawn]?.name||(pocchi==='double'?'倍ポッチ':'白ポッチ'),chipMultiplier:(r.chipMultiplier||1)*(pocchi==='double'?2:1)};}}return best;}
 const logical=ron?hand.clone().zimo(ron.slice(0,2)):hand,physical=danPocchiPhysical||logical,raw=J.rawTiles(physical.toString()),tiles=J.rawTiles(logical.toString()).map(t=>M.Shoupai.normal_pai(t).slice(0,2));if(tiles.some(t=>!C.Tiles.playable(customSanma,t))||M.Util.xiangting(logical)!==-1)return null;
 // Core sanma handles the local yaku; colored indicators are scored below.
 const base=baseScore({...args,hand,indicators:[],ura:[],north:0,flowers:[],customSanma:null,danMode:true,jewelIndicators:indicators,rule:{...rule,jewelIndicators:[]}});if(!base)return null;
 let yaku=base.yaku.filter(y=>!['ドラ','裏ドラ','抜きドラ','赤・金ドラ'].includes(y.name)).map(y=>({...y})),han=yaku.reduce((n,y)=>n+(typeof y.fanshu==='number'?y.fanshu:0),0);const allTiles=raw.concat(extractedTiles),lines=[];
 function add(label,amount){if(amount)lines.push({label,amount});}
 for(const [name,list]of [['ドラ',visibleEffects],['裏ドラ',hiddenEffects]]){const n=list.filter(e=>!e.pocchi).reduce((sum,e)=>sum+tiles.filter(t=>t===e.target).length+extractedTiles.filter(t=>M.Shoupai.normal_pai(t).slice(0,2)===e.target).length,0);if(n){han+=n;yaku.push({name,fanshu:n});}if(name==='裏ドラ')add('裏ドラ',n);}
 let inheritedHan=0;for(const [index,t]of allTiles.entries()){const instant=index>=raw.length&&customSanma.danExtractTiming==='instant',d=descriptor(t,rule),own=COLORS[d.color],color=Math.max(own,...effects.filter(e=>e.target===d.base&&e.color).map(e=>COLORS[e.color]));if(color>own&&!own)inheritedHan++;const g=rule.gemTiles?.[t];if(color&&(!instant||color>own))add((color>own?'色ドラ：':'')+(['黒','赤','金','プラチナ'][color])+require("offline/tile-chips.js").label(d.base),color-(instant?own:0));else if(g?.chips&&!instant&&color===0&&(!customSanma.gemSelection.length||index>=raw.length))add(g.name,g.chips);}
 const nuki=extractedTiles.reduce((sum,t)=>sum+(C.Tiles.settings(customSanma,M.Shoupai.normal_pai(t).slice(0,2)).nukiDora?1:0)+(C.Tiles.settings(customSanma,M.Shoupai.normal_pai(t).slice(0,2)).nukiDora&&indicators.some(i=>descriptor(i,rule).base==='m5')&&M.Shoupai.normal_pai(t).slice(0,2)==='m5'?1:0)+(rule.gemTiles?.[t]?.han||0),0);if(nuki){han+=nuki;yaku.push({name:'抜きドラ',fanshu:nuki});}const fixed=tiles.filter(t=>C.Tiles.settings(customSanma,t).handDora).length;if(fixed){han+=fixed;yaku.push({name:'設定ドラ',fanshu:fixed});}if(inheritedHan){han+=inheritedHan;yaku.push({name:'色ドラの色加翻',fanshu:inheritedHan});}if(args.ippatsu)add('一発',1);
 const added=yaku.filter(y=>['ドラ','裏ドラ','抜きドラ','設定ドラ','色ドラの色加翻'].includes(y.name)).reduce((n,y)=>n+(+y.fanshu||0),0),pearls=J.owned(rule,physical).filter(g=>g.effect==='pearl').length,pearlExtra=added*(2**pearls-1);if(pearlExtra){han+=pearlExtra;yaku.push({name:'パール追加翻数倍',fanshu:pearlExtra});}let yakuman=base.damanguan||0;if(yakuman){yaku=yaku.filter(y=>typeof y.fanshu==='string');add('本役満',ron?20:10);}else if(han>=16)add('5倍満',10);else if(han>=13)add('数え役満',5);else if(han>=11)add('三倍満',3);
 lines.push(...require("offline/tile-chips.js").breakdown(customSanma.tileChips,raw.map(t=>M.Shoupai.normal_pai(t).slice(0,2)).concat(extractedTiles.map(t=>M.Shoupai.normal_pai(t).slice(0,2)))));
 const adjusted=han>=16?{han:14,summer:1}:han>=13?{han:14,summer:0}:{han,summer:0},pay=E.Sanma.payments(adjusted.han,yakuman,adjusted.summer,seat===0,!ron,honba,args.house);
 if(!yakuman&&han>=16)pay.label='5倍満';else if(!yakuman&&han>=13)pay.label='数え役満';
 let chipMultiplier=1;if(customSanma.gemSelection.length){const b=J.bonusBreakdown({...base,hupai:yaku,fanshu:han,shoupai:physical.toString(),baojia:ron?0:null,indicators,fubaopai:hidden,garnetUra:hidden,winningTile:M.Shoupai.normal_pai(ron||hand._zimo)},pointsBefore,null,rule);for(const l of b.lines)if(!['一発','裏ドラ','役満祝儀','数え役満祝儀','祝儀手役'].includes(l.label)&&!allTiles.some(t=>rule.gemTiles?.[t]?.danColor&&l.label===rule.gemTiles[t].name))lines.push(l);chipMultiplier=b.multiplier;}
 return {...base,han,fanshu:yakuman?undefined:han,hupai:yaku,yaku,fu:30,pay,lines,tiles,physical:physical.toString(),white:!!danPocchiPhysical,diceEligible:false,allFlowers:false,fourNorth:false,allStar:false,allPayBonus:0,override:0,chipMultiplier,eff:[0,0,0,0],danChoices:danChoices.slice()};
}
module.exports={...module.exports,profile,descriptor,hiddenOptions,score};


},
"offline/sanma/points.js":function(module,exports,require){
'use strict';
function payments(han,fu,yakuman,seat,honba,c){
 const base=yakuman?8000*yakuman:han>=13?8000:han>=11?6000:han>=8?4000:han>=6?3000:han>=5?2000:Math.min(2000,(fu||30)*2**(han+2)),ceil=n=>Math.ceil(n/100)*100,ronPoints=ceil(base*(seat===0?6:4));
 const child=(c.tsumo==='split'?ceil(ronPoints/2):ceil(base*(seat===0?2:1)))+honba*c.honbaEach,dealer=(c.tsumo==='split'?ceil(ronPoints/2):ceil(base*2))+honba*c.honbaEach;
 const label=yakuman?(yakuman===2?'ダブル役満':'役満'):han>=13?'数え役満':han>=11?'三倍満':han>=8?'倍満':han>=6?'跳満':base===2000?'満貫':han+'翻'+fu+'符';
 return {base,label,tier:0,ron:ronPoints+honba*c.honbaRon,child,dealer};
}
module.exports=function(E){
 const {M,J}=E,C=require("offline/sanma/custom.js"),T=C.Tiles,normal=t=>M.Shoupai.normal_pai(t).slice(0,2);
 const before=t=>{const s=t[0],n=+t[1];return s+(s!=='z'?(n===1?9:n-1):n<=4?(n===1?4:n-1):(n===5?7:n-1));};
 function score(args){
  const {hand,ron=null,seat=1,rule:baseRule,indicators=[],ura=[],north=0,extractedTiles=null,flowers=[],ippatsu=false,rinshan=false,last=false,honba=0,qianggang=false,tianhu=0,roundWind=0,customSanma,pocchiPhysical=null,pointsBefore=0,jewelChoice}=args,c=C.validate(customSanma),rule=J.effectiveRule({...baseRule,jewelIndicators:indicators},indicators,hand.lizhi?ura:[]);
  if(!ron&&!pocchiPhysical&&J.wildcard(rule,hand)){
   const base=hand.clone().dapai(hand._zimo);let best=null,bestValue=-Infinity;
   for(const suit of ['m','p','s','z'])for(let n=1;n<=(suit==='z'?7:9);n++){const tile=suit+n;if(!T.playable(c,tile)||base._bingpai[suit][n]>=4)continue;const r=score({...args,hand:base.clone().zimo(tile),pocchiPhysical:hand});if(!r)continue;const v=(ron?r.pay.ron:seat===0?r.pay.child*2:r.pay.child+r.pay.dealer)*10000+r.lines.reduce((n,l)=>n+l.amount,0)*(r.chipMultiplier||1);if(v>bestValue){best={...r,white:true,pocchi:hand._zimo,pocchiAs:tile,pocchiName:J.gemsFor(rule,hand._zimo).map(g=>g.name).join('＋'),chipMultiplier:(r.chipMultiplier||1)*(rule.gemTiles?.[hand._zimo]?.pocchiType==='double'?2:1)};bestValue=v;}}return best;
  }
  const logical=ron?hand.clone().zimo(ron.slice(0,2)):hand,physical=pocchiPhysical||logical,raw=J.rawTiles(physical.toString()),tiles=raw.map(normal),logicalTiles=J.rawTiles(logical.toString()).map(normal);
  if(logicalTiles.some(t=>!T.playable(c,t)))return null;
  const hidden=hand.lizhi&&(hand.menqian||J.has(rule,hand,'turquoise'))?ura:[],visible=indicators.filter(t=>t?.[0]!=='f').map(t=>T.nextDora(c,t)).filter(Boolean).map(before),hiddenMapped=hidden.filter(t=>t?.[0]!=='f').map(t=>T.nextDora(c,t)).filter(Boolean).map(before);
  const r=M.Util.hule(hand,ron,M.Util.hule_param({rule,menfeng:seat,zhuangfeng:roundWind,lizhi:hand.lizhi?1:0,yifa:ippatsu,lingshang:rinshan,qianggang,tianhu,haidi:last&&!rinshan?(ron?2:1):0,baopai:visible,fubaopai:hiddenMapped,jewelIndicators:indicators,jewelChoice,pocchi:pocchiPhysical?physical._zimo:undefined}));
  if(!r?.hupai?.length)return null;
  const yaku=r.hupai.map(y=>({...y})),extracted=extractedTiles?.length?extractedTiles:Array(north).fill('z4'),all=indicators.concat(hidden),nuki=extracted.reduce((sum,t)=>sum+(T.settings(c,normal(t)).nukiDora?1:0)+all.filter(i=>i?.[0]!=='f'&&T.nextDora(c,i)===normal(t)).length+(rule.gemTiles?.[t]?.han||0),0),fixed=logicalTiles.filter(t=>T.settings(c,t).handDora).length;
  let han=r.fanshu||0;if(!r.damanguan){if(flowers.length){han+=flowers.length;yaku.push({name:'花牌',fanshu:flowers.length});}if(nuki){han+=nuki;yaku.push({name:'抜きドラ',fanshu:nuki});}if(fixed){han+=fixed;yaku.push({name:'設定ドラ',fanshu:fixed});}}
  const pearls=J.owned(rule,physical).filter(g=>g.effect==='pearl').length,pearlExtra=(nuki+fixed)*(2**pearls-1);if(pearlExtra&&!r.damanguan){han+=pearlExtra;yaku.push({name:'パール追加翻数倍',fanshu:pearlExtra});}
  const lines=require("offline/tile-chips.js").breakdown(c.tileChips,tiles.concat(extracted.map(normal)));let chipMultiplier=1;if(flowers.length)lines.push({label:'花牌',amount:flowers.length});
  if(c.gemSelection.length||c.specialTiles.length){const h={...r,hupai:yaku,fanshu:han,shoupai:physical.toString(),baojia:ron?0:null,indicators,fubaopai:hidden,garnetUra:hidden,winningTile:normal(ron||hand._zimo),pocchiAs:pocchiPhysical?normal(hand._zimo):undefined};const b=J.bonusBreakdown(h,pointsBefore,null,rule);lines.push(...b.lines);chipMultiplier=b.multiplier;for(const t of extracted){const g=rule.gemTiles?.[t];if(g?.chips)lines.push({label:g.name+'（抜き牌）',amount:g.chips});}}
  return {...r,han,fanshu:r.damanguan?undefined:han,hupai:yaku,yaku,pay:payments(han,r.fu,r.damanguan,seat,honba,c),lines,chipMultiplier,eff:[0,0,0,0],tiles,physical:physical.toString(),white:!!pocchiPhysical,diceEligible:false,allFlowers:false,fourNorth:false,allStar:false,override:0,allPayBonus:0,extractedTiles:extracted.slice()};
 }
 return score;
};
module.exports.payments=payments;


},
"offline/sanma/super-bingo.js":function(module,exports,require){
'use strict';
// Super Bingo wall, special hands and Tulip settlement.
const ORPHANS=['p1','p7','p9','s1','s7','s9',...Array.from({length:7},(_,i)=>'z'+(i+1))];
function wall(){const out=[];for(const suit of ['p','s','z'])for(let n=1;n<=(suit==='z'?7:9);n++)for(let i=0;i<(suit!=='z'&&n===7?8:4);i++)out.push(suit+(suit!=='z'&&n===5&&i<2?'0':n));for(let i=1;i<=4;i++)out.push('f'+i);return out;}
const normal=t=>/[ps]0/.test(t)?t[0]+'5':t;
function counts(tiles){const c=new Map();for(const t of tiles.map(normal))c.set(t,(c.get(t)||0)+1);return c;}
function withinFour(tiles){return [...counts(tiles).values()].every(n=>n<=4);}
function sevenOrphans(tiles,{open=false}={}){if(open||tiles.length!==14)return false;const c=counts(tiles);return c.size===13&&ORPHANS.every(t=>c.has(t))&&[...c.values()].every(n=>n<=2);}
function allSeven(tiles,{open=false}={}){return !open&&tiles.length===14&&tiles.every(t=>['p7','s7'].includes(t));}
function allowedWait(tile,owned){return (counts(owned).get(normal(tile))||0)<4;}
function rank(points,{initialDealer=0}={}){
 if(!Array.isArray(points)||points.length!==3||points.some(n=>!Number.isSafeInteger(n))||![0,1,2].includes(initialDealer))throw Error('精算条件が不正です');
 const order=[0,1,2].sort((a,b)=>points[b]-points[a]||(a-initialDealer+3)%3-(b-initialDealer+3)%3),[first,second,last]=order;
 const transfers=[{from:last,to:first,amount:30}];if(points[second]>=30000)transfers.push({from:last,to:second,amount:10});else transfers.push({from:second,to:first,amount:10});
 const delta=[0,0,0];for(const t of transfers){delta[t.from]-=t.amount;delta[t.to]+=t.amount;}
 return {order,transfers,delta};
}
module.exports={ORPHANS,wall,withinFour,sevenOrphans,allSeven,allowedWait,rank};

function pairs(tiles,open=false){return !open&&tiles.length===14&&[...counts(tiles).values()].every(n=>n%2===0);}
function tulip({tiles,flowers=[],wall=[],riichi=false,yakuman=0,tianhu=false,ippatsu=false,han=0}){
 const count=counts(tiles),sevens=['p7','s7'].filter(t=>(count.get(t)||0)>=3).length,eligible=riichi||yakuman||tianhu;
 if(!eligible)return null;
 let stage=yakuman?(riichi||tianhu?sevens?2:1:0):sevens,stocks=(ippatsu?1:0)+(han>=11||yakuman?1:0),chips=0;
 const initialStage=stage,initialStocks=stocks,reveals=[];
 function hits(t){
  if(t[0]==='f')return flowers.length*3;
  const p=normal(t),s=p[0],n=+p[1],choices=[p];
  if(s==='z'){const lo=n<5?1:5,hi=n<5?4:7;choices.push(s+(n===lo?hi:n-1),s+(n===hi?lo:n+1));}
  else choices.push(s+(n===1?9:n-1),s+(n===9?1:n+1));
  return choices.reduce((sum,p)=>sum+(count.get(p)||0),0);
 }
 for(let i=0;i<wall.length;i+=2){
  const before=stage,group=wall.slice(i,i+(stage?2:1)),values=group.map(hits),total=values.reduce((a,b)=>a+b,0);
  for(let j=0;j<group.length;j++)if(group[j][0]!=='f'&&values[j]>=6)stage=Math.min(2,stage+1);
  const consumed=total===0&&stocks>0;if(consumed)stocks--;
  chips+=total;reveals.push({tiles:group,hits:total,perTile:values,stageBefore:before,stageAfter:stage,stockUsed:consumed,stocksLeft:stocks});
  if(!total&&!consumed)break;
 }
 return {chips,reveals,initialStage,finalStage:stage,initialStocks,multiplier:stage===2?2:1,mode:['通常','確変','16R'][stage]};
}
const pointFunctions=new WeakMap();
function score(E,args){
 const {hand,ron=null,seat=1,rule,indicators=[],ura=[],flowers=[],ippatsu=false,rinshan=false,last=false,honba=0,qianggang=false,tianhu=0,customSanma,bingoWall=null}=args,M=E.M;
 const physical=ron?hand.clone().zimo(ron.slice(0,2)):hand,raw=E.J.rawTiles(physical.toString()),tiles=raw.map(normal),open=physical._fulou.some(m=>/[+=-]/.test(m)),isAll=allSeven(tiles,{open:physical._fulou.length>0});
 if(!withinFour(tiles)&&!isAll)return null;
 if(!pointFunctions.has(E))pointFunctions.set(E,require("offline/sanma/points.js")(E));
 let r;if(isAll)r={damanguan:2,han:0,fu:0,yaku:[{name:'オールセブン',fanshu:'**'}]};
 else if(sevenOrphans(tiles,{open:physical._fulou.length>0}))r={damanguan:1,han:0,fu:0,yaku:[{name:'七士無双',fanshu:'*'}]};
 else r=pointFunctions.get(E)({...args,indicators:indicators.filter(t=>t[0]!=='f'),ura:ura.filter(t=>t[0]!=='f')});
 if(pairs(tiles,physical._fulou.length>0)){
  const ys=[{name:'七対子',fanshu:2}],suits=new Set(tiles.map(t=>t[0]));
  if(hand.lizhi)ys.push({name:'立直',fanshu:1});if(!ron)ys.push({name:'門前清自摸和',fanshu:1});if(ippatsu)ys.push({name:'一発',fanshu:1});
  if(tiles.every(t=>t[0]==='z'))ys.push({name:'字一色',fanshu:'*'});
  if(tiles.every(t=>t[0]!=='z'&&/[19]/.test(t[1])))ys.push({name:'清老頭',fanshu:'*'});
  if(tiles.every(t=>['s2','s3','s4','s6','s8','z6'].includes(t)))ys.push({name:'緑一色',fanshu:'*'});
  if(tianhu)ys.push({name:tianhu===1?'天和':'地和',fanshu:'*'});
  if(tiles.every(t=>t[0]==='z'||/[19]/.test(t[1])))ys.push({name:'混老頭',fanshu:2});
  if(tiles.every(t=>t[0]!=='z'&&!/[19]/.test(t[1])))ys.push({name:'断幺九',fanshu:1});
  if(suits.size===1&&!suits.has('z'))ys.push({name:'清一色',fanshu:6});else if(suits.size===2&&suits.has('z'))ys.push({name:'混一色',fanshu:3});
  const red=raw.filter(t=>/[ps]0/.test(t)).length;if(red)ys.push({name:'赤ドラ',fanshu:red});
  for(const [name,ds]of [['ドラ',indicators],['裏ドラ',hand.lizhi?ura:[]]]){const n=ds.filter(t=>t[0]!=='f').reduce((sum,i)=>sum+tiles.filter(t=>t===M.Shan.zhenbaopai(normal(i))).length,0);if(n)ys.push({name,fanshu:n});}
  const real=ys.filter(y=>typeof y.fanshu==='string'),fan=ys.reduce((n,y)=>n+(typeof y.fanshu==='number'?y.fanshu:0),0);
  if(!r||real.length&&!r.damanguan||!r.damanguan&&fan>(r.han||0))r={damanguan:real.length?1:0,han:fan,fu:25,yaku:real.length?real:ys};
 }
 if(!r)return null;
 const hidden=hand.lizhi&&hand.menqian?ura:[],extraFlower=flowers.length*(1+indicators.concat(hidden).filter(t=>t[0]==='f').length),han=(r.han||r.fanshu||0)+(r.damanguan?0:extraFlower),yaku=r.yaku||r.hupai;
 if(extraFlower&&!r.damanguan)yaku.push({name:'華ドラ',fanshu:extraFlower});
 const lines=[],red=raw.filter(t=>/[ps]0/.test(t)).length,uraCount=hidden.filter(t=>t[0]!=='f').reduce((sum,i)=>sum+tiles.filter(t=>t===M.Shan.zhenbaopai(normal(i))).length,0)+flowers.length*hidden.filter(t=>t[0]==='f').length;
 if(ippatsu)lines.push({label:'一発',amount:1});if(uraCount)lines.push({label:'裏ドラ',amount:uraCount});if(red)lines.push({label:'赤牌',amount:red});if(flowers.length)lines.push({label:'華牌',amount:flowers.length});
 if(r.damanguan)lines.push({label:'本役満',amount:(ron?20:10)*r.damanguan});else if(han>=13)lines.push({label:'数え役満',amount:ron?4:2});
 lines.push(...require("offline/tile-chips.js").breakdown(customSanma.tileChips,tiles));
 const bingoTulip=bingoWall?tulip({tiles,flowers,wall:bingoWall,riichi:!!hand.lizhi,yakuman:r.damanguan||0,tianhu,ippatsu,han}):null;
 if(bingoTulip?.chips)lines.push({label:'確変チューリップ',amount:bingoTulip.chips});
 return {...r,han,fanshu:r.damanguan?undefined:han,hupai:yaku,yaku,pay:require("offline/sanma/points.js").payments(han,r.fu,r.damanguan,seat,honba,customSanma),lines,eff:[0,0,0,0],tiles,physical:physical.toString(),white:false,diceEligible:false,allFlowers:false,fourNorth:false,override:0,allPayBonus:0,bingoTulip};
}
module.exports={...module.exports,pairs,tulip,score,counts,normal};


},
"offline/rule-exchange.js":function(module,exports,require){
'use strict';
module.exports=E=>{
 const SCHEMA='houseki-custom-rule',MAX=65536,KEYS=['house','flowerRules','pocchiTypes','pocchiIppatsuDice','flowerCopies','customSanma','customRuleName'];
 function normalize(value){
  if(!value||value.schema!==SCHEMA||value.version!==1||!['four','sanma'].includes(value.kind))throw Error('対応するルール共有データではありません');
  let profile;if(value.kind==='four')profile=E.CustomFour.validate(value.profile);else{if(!value.profile?.customSanma)throw Error('カスタム三麻の設定がありません');const o=E.Sanma.options(Object.fromEntries(KEYS.filter(k=>value.profile[k]!==undefined).map(k=>[k,value.profile[k]])));profile=Object.fromEntries(KEYS.map(k=>[k,o[k]]));}
  return {schema:SCHEMA,version:1,kind:value.kind,profile};
 }
 function create(kind,profile){return normalize({schema:SCHEMA,version:1,kind,profile});}
 function json(value){return JSON.stringify(normalize(value),null,2);}
 function code(value){const bytes=new TextEncoder().encode(JSON.stringify(normalize(value)));if(bytes.length>32768)throw Error('共有するルールが大きすぎます');let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return 'HM1.'+btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
 function parse(text){
  if(typeof text!=='string'||!text.trim()||text.length>MAX)throw Error('ルール共有データを確認してください（64KBまで）');text=text.trim();
  try{if(!text.startsWith('{')){const found=text.match(/HM1\.[A-Za-z0-9_-]+/);if(found)text=found[0];}if(/^https?:\/\//i.test(text))text=new URL(text).hash.slice(1);if(text.startsWith('#'))text=text.slice(1);if(text.startsWith('rule='))text=new URLSearchParams(text).get('rule')||'';
   if(text.startsWith('HM1.')){let b=text.slice(4);if(!/^[A-Za-z0-9_-]+$/.test(b))throw Error();b=b.replace(/-/g,'+').replace(/_/g,'/');const raw=atob(b.padEnd(Math.ceil(b.length/4)*4,'='));text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0)));}
   return normalize(JSON.parse(text));
  }catch(e){throw Error(e.message?.startsWith('対応する')||e.message?.startsWith('カスタム三麻')?e.message:'読み込めません。共有リンク・共有コード・ルールファイルの内容を確認してください');}
 }
 const route=kind=>kind==='four'?'index.html?setup=1&custom=1':'sanma.html?custom=1';
 function link(value,base='https://mahjong-mania.github.io/'){const v=normalize(value),url=new URL(route(v.kind),base);url.hash='rule='+code(v);return url.href;}
 function name(value){const v=normalize(value);return v.kind==='four'?v.profile.name:v.profile.customSanma.name;}
 function rename(value,newName){const v=normalize(value);if(v.kind==='four')v.profile.name=newName;else{v.profile.customSanma.name=newName;v.profile.customRuleName=newName;}return normalize(v);}
 function availableName(value,existing=[]){const base=name(value);if(!existing.includes(base))return base;for(let i=2;i<=1000;i++){const suffix='（受取'+i+'）',candidate=[...base].slice(0,40-[...suffix].length).join('')+suffix;if(!existing.includes(candidate))return candidate;}throw Error('保存名を変更してください');}
 function summary(value){const v=normalize(value);if(v.kind==='four'){const c=v.profile;return ['カスタム四麻 ／ '+c.name,'順位祝儀 '+c.rankChips.join('/')+'枚','一発 '+c.ippatsuChips+'枚 ／ 裏ドラ '+c.uraChips+'枚 ／ トビ '+c.tobiChips+'枚 ／ コールド '+c.coldChips+'枚オール',...c.tiles.map(t=>E.TileChips.label(t.base)+' '+t.name+'：'+t.chips+'枚'+(t.color?' ／ 枠色 '+t.color:'')),'牌別祝儀：'+E.TileChips.summary(c.tileChips)];}
  const c=v.profile.customSanma,lines=E.Sanma.Custom.describe(c);if(c.scoring==='points')lines.push('ツモ：'+(c.tsumo==='loss'?'ツモ損あり':'ロン点を2人で折半')+' ／ 本場：ロン'+c.honbaRon+'点・ツモ各'+c.honbaEach+'点','流局：'+(c.dealerRepeat==='tenpai'?'親テンパイ連荘':'親は常に連荘')+' ／ ノーテン罰符'+c.notenPool+'点','赤5各1枚 '+(c.redFives?'あり':'なし')+' ／ 0点トビ '+(c.bustAtZero?'あり':'なし')+' ／ 親トップ和了止め '+(c.agariYame?'あり':'なし'));const flowers={spring:{tulip:'リーチ和了時チューリップ',linked:'抜いた華の数に連動する祝儀',fixed:'抜くたび1枚オール',off:'なし'},summer:{rank:'打点1ランクアップ',han:'1翻加算',off:'なし'},autumn:{double:'5筒索のドラ・祝儀2倍',dora:'5筒索にドラ追加',chips:'和了祝儀＋1枚',off:'なし'},winter:{dice:'和了時サイコロ1個',alice:'アリス',tulip:'チューリップ',chips:'和了祝儀＋2枚',off:'なし'}};if(c.scoring==='goto'){lines.push('ポッチ：'+(v.profile.pocchiTypes.map(k=>E.Sanma.POCCHI_NAMES[k]).join('・')||'なし'),'華牌 '+v.profile.flowerCopies*4+'枚',...['spring','summer','autumn','winter'].map((key,index)=>E.Sanma.FLOWERS[index]+'：'+flowers[key][v.profile.flowerRules[key]]),...Object.entries(E.Sanma.H.FIELDS).map(([k,f])=>f.label+'：'+(f.values?f.labels[f.values.indexOf(v.profile.house[k])]:v.profile.house[k]?'あり':'なし')));}return lines;
 }
 return {SCHEMA,MAX,create,normalize,json,code,parse,route,link,name,rename,availableName,summary};
};


},
"online/rooms.js":function(module,exports,require){
'use strict';
const crypto=require("online/crypto.js"),E=require("offline/engine.js");
const RoomChips=require("offline/room-chips.js");
const copy=x=>JSON.parse(JSON.stringify(x));
class Rooms {
 constructor({maxRooms=8,turnMs=20000,callMs=10000,confirmMs=15000,speed=0,idleMs=2*3600000}={}){Object.assign(this,{maxRooms,turnMs,callMs,confirmMs,speed,idleMs});this.rooms=new Map();}
 create(name){this.expire();if(this.rooms.size>=this.maxRooms)throw Error('現在満室です。しばらく待ってください');let code;do{code=crypto.randomBytes(4).toString('hex').toUpperCase();}while(this.rooms.has(code));const r={code,host:0,members:[],selection:E.J.DEFAULT.slice(),customFour:null,nekkyou:false,fourRiichiAbort:false,fourWindsAbort:true,cpuLevel:'standard',game:null,phase:'lobby',touched:Date.now(),id:crypto.randomUUID()};this.rooms.set(code,r);return this.join(code,name);}
 room(code){const r=this.rooms.get(String(code).toUpperCase());if(!r)throw Error('ルームが見つかりません。サーバー再起動の場合は作り直してください');return r;}
 invitation(r,m,options){return require("online/invitations.js").issue(r,m,options);}
 join(code,name,kind,invite){const r=this.room(code);require("online/invitations.js").validate(r,invite);if(r.phase!=='lobby')throw Error('対局開始後は新規参加できません');if(r.members.length>=4)throw Error('満席です');name=String(name||'').trim();if(!name||name.length>16)throw Error('名前は1〜16文字にしてください');const m={id:r.members.length,name,token:crypto.randomBytes(32).toString('hex'),events:[],waiters:new Set(),pending:null,ready:false,lastSeen:Date.now(),joined:Date.now(),seen:new Map()};r.members.push(m);r.touched=Date.now();this.lobby(r);return {room:r.code,token:m.token,self:m.id};}
 auth(code,token){const r=this.room(code),m=r.members.find(m=>m.token===token);if(!m)throw Error('参加情報が無効です');m.lastSeen=Date.now();r.touched=Date.now();return {r,m};}
 emit(m,type,data){if(m.events.length>=20000)throw Error('対局ログ上限です');m.events.push({seq:m.events.length+1,type,data:copy(data)});for(const wake of m.waiters)wake();m.waiters.clear();}
 lobby(r){const data={roomChips:RoomChips.view(r,4),room:r.code,host:r.host,phase:r.phase,selection:r.selection,customFour:r.customFour||null,nekkyou:r.nekkyou,fourRiichiAbort:r.fourRiichiAbort===true,fourWindsAbort:r.fourWindsAbort!==false,cpuLevel:r.cpuLevel,members:r.members.map(m=>({id:m.id,name:m.name,ready:m.ready,connected:Date.now()-m.lastSeen<45000})),cpu:4-r.members.length};for(const m of r.members)this.emit(m,'lobby',data);}
 request(r,m,type,data,callback,ms,fallback){const id=crypto.randomUUID(),deadline=Date.now()+ms;const finish=reply=>{if(m.pending?.id!==id)return;clearTimeout(m.pending.timer);m.pending=null;this.emit(m,'resolved',{id});callback(reply);};m.pending={id,type,data,deadline,finish,timer:setTimeout(()=>finish(fallback()),ms)};m.pending.timer.unref?.();this.emit(m,'prompt',{id,type,data,deadline});}
 command(r,m,command){
  const {type}=command;
  if(type==='configure'){if(m.id!==r.host||r.phase!=='lobby')throw Error('設定変更は開始前のオーナーのみです');const customFour=command.customFour?E.CustomFour.validate(command.customFour):null;E.J.configure(customFour?[]:command.selection);if(customFour&&command.nekkyou)throw Error('カスタムとハードは同時に使用できません');for(const k of ['fourRiichiAbort','fourWindsAbort'])if(command[k]!==undefined&&typeof command[k]!=='boolean')throw Error('途中流局設定が不正です');if(command.nekkyou!==undefined&&typeof command.nekkyou!=='boolean')throw Error('ルール設定が不正です');if(command.cpuLevel!==undefined)E.CpuProfiles.validate(command.cpuLevel);if(command.fourRiichiAbort!==undefined)r.fourRiichiAbort=command.fourRiichiAbort;if(command.fourWindsAbort!==undefined)r.fourWindsAbort=command.fourWindsAbort;r.cpuLevel=command.cpuLevel||r.cpuLevel||'standard';r.selection=customFour?[]:command.selection.slice();r.customFour=customFour;r.nekkyou=command.nekkyou===true;for(const p of r.members)p.ready=false;this.lobby(r);return;}
  if(type==='ready'){if(r.phase!=='lobby')throw Error('すでに開始しています');m.ready=command.ready===true;this.lobby(r);return;}
  if(type==='next'){
   if(command.matchId!==r.matchId||!r.matchId||!['finished','lobby'].includes(r.phase))throw Error('次の対局の準備は終局後に行ってください');
   if(r.phase==='finished'){r.phase='lobby';for(const member of r.members)member.ready=false;}
   m.ready=true;this.lobby(r);return;
  }
  if(type==='start'){if(m.id!==r.host)throw Error('開始できるのはオーナーです');if(r.phase!=='lobby')throw Error('すでに開始しています');if(r.members.length<2)throw Error('人間2人以上で開始できます');if(!r.members.every(p=>p.ready&&Date.now()-p.lastSeen<45000))throw Error('全員の接続と準備完了が必要です');return this.start(r);}
  if(type==='reply'){
   if(typeof command.id!=='string')throw Error('操作IDがありません');if(m.seen.has(command.id))return;
   const p=m.pending;if(!p||p.id!==command.id)throw Error('手番が更新されました');
   const reply=command.reply||{};if(p.type==='action'&&!p.data.options.some(o=>JSON.stringify(o.reply)===JSON.stringify(reply)))throw Error('その操作は選択できません');
   if(p.type!=='action'&&Object.keys(reply).length)throw Error('確認操作が不正です');m.seen.set(p.id,true);if(m.seen.size>100)m.seen.delete(m.seen.keys().next().value);p.finish(copy(reply));return;
  }
  throw Error('不明な操作です');
 }
 start(r){r.phase='playing';r.matchId=crypto.randomUUID();this.lobby(r);const players=[];
  for(let id=0;id<4;id++){const m=r.members[id];let player;
   if(m){player=new E.Player((options,reply,msg,p)=>{const discard=options.some(o=>o.reply.dapai);this.request(r,m,'action',{options},reply,discard?this.turnMs:this.callMs,()=>{const win=options.find(o=>o.reply.hule);if(win)return win.reply;if(discard){const draw=options.find(o=>o.reply.dapai===p.shoupai._zimo+'_')||options.find(o=>o.reply.dapai?.slice(0,2)===p.shoupai._zimo&&!o.reply.dapai.endsWith('*'));if(draw)return draw.reply;}return options.find(o=>Object.keys(o.reply).length===0)?.reply||E.cpu(p,options);});},msg=>this.emit(m,'game',msg));
    player.confirmDraw=(d,done)=>this.request(r,m,'draw',d,done,this.confirmMs,()=>({}));
    player.confirmWin=(h,done)=>this.request(r,m,'win',h,done,this.confirmMs,()=>({}));
    player.confirmRiichi=(d,done)=>this.request(r,m,'riichi',d,done,this.confirmMs,()=>({}));
   }else player=new E.Player((options,reply,msg,p)=>reply(E.cpu(p,options)));
   player.controller=m?'human':'cpu';players.push(player);
  }
  r.game=new E.Game(players,paipu=>{r.phase='finished';r.results=E.settle(paipu);RoomChips.settle(r,r.matchId,r.results);const replay=r.game.exportReplay(r.matchId);for(const m of r.members)this.emit(m,'result',{matchId:r.matchId,rows:r.results,roomChips:RoomChips.view(r,4),cold:!!paipu.cold,replay});this.lobby(r);},{cpuLevel:r.cpuLevel||'standard',gemSelection:r.selection,customFour:r.customFour||null,nekkyou:r.nekkyou,'四家立直流局あり':r.fourRiichiAbort===true,'四風連打流局あり':r.fourWindsAbort!==false});r.game._model.player=[0,1,2,3].map(id=>r.members[id]?.name||'CPU '+(id+1));r.game.speed=this.speed;r.game.kaiju();
 }
 events(r,m,after){if(!Number.isSafeInteger(after)||after<0||after>m.events.length)throw Error('受信位置が不正です');return {head:m.events.length,events:m.events.slice(after,after+200),pending:m.pending?{id:m.pending.id,type:m.pending.type,data:m.pending.data,deadline:m.pending.deadline}:null};}
 expire(){for(const [code,r]of this.rooms)if(Date.now()-r.touched>this.idleMs){r.game?.stop();for(const m of r.members){clearTimeout(m.pending?.timer);for(const wake of m.waiters)wake();}this.rooms.delete(code);}}
 close(){for(const r of this.rooms.values()){r.game?.stop();for(const m of r.members){clearTimeout(m.pending?.timer);m.pending=null;for(const wake of m.waiters)wake();m.waiters.clear();}}this.rooms.clear();}
}
module.exports={Rooms};


},
"online/crypto.js":function(module,exports,require){
'use strict';
// Web Crypto is available in modern Node and in HTTPS browser contexts.
module.exports={randomUUID:()=>globalThis.crypto.randomUUID(),randomBytes:n=>{const bytes=globalThis.crypto.getRandomValues(new Uint8Array(n));return {toString:format=>{if(format!=='hex')throw Error('Unsupported encoding');return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}};}};


},
"offline/room-chips.js":function(module,exports,require){
'use strict';
// Room lifetime, fixed-seat chip totals. Only completed matches are counted.
function settle(room,matchId,rows){
 if(!matchId||!Array.isArray(rows)||!rows.length)throw Error('累積する対局結果が不正です');
 if(room.chipMatchIds?.has(matchId))return false;
 const ids=new Set(),delta=rows.map(row=>{const n=(row.rankChips??0)+(row.bonusChips??0);if(!Number.isSafeInteger(row.id)||row.id<0||row.id>19||ids.has(row.id)||(!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER))throw Error('累積するチップ枚数が不正です');ids.add(row.id);return [row.id,n];});
 if(Math.abs(delta.reduce((n,[,v])=>n+v,0)) > 1e-6)throw Error('チップ収支の合計が0ではありません');
 const totals=(room.chipTotals||[]).slice();for(const [id,n]of delta){totals[id]=(totals[id]||0)+n;if((!Number.isFinite(totals[id])||Math.abs(totals[id])>Number.MAX_SAFE_INTEGER))throw Error('累積チップ枚数が上限を超えました');}
 room.chipTotals=totals;room.chipMatchIds??=new Set();room.chipMatchIds.add(matchId);return true;
}
function view(room,count){return {completedMatches:room.chipMatchIds?.size||0,totals:Array.from({length:count},(_,i)=>room.chipTotals?.[i]||0)};}
module.exports={settle,view};


},
"online/invitations.js":function(module,exports,require){
'use strict';
const crypto=require("online/crypto.js");
function issue(r,m,{rotate=false}={}){
 if(m.id!==r.host)throw Error('招待URLを発行できるのはオーナーです');
 if(r.phase!=='lobby')throw Error('招待URLは開始前に発行してください');
 if(rotate||!r.invitation||r.invitation.expiresAt<=Date.now())r.invitation={token:crypto.randomBytes(32).toString('hex'),expiresAt:Date.now()+2*60*60*1000};
 return {...r.invitation,room:r.code};
}
function validate(r,token){
 if(token===undefined)return; // Manual room-code entry remains available.
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!r.invitation||r.invitation.expiresAt<=Date.now()||token!==r.invitation.token)throw Error('招待URLが無効か期限切れです。オーナーに再発行を依頼してください');
}
module.exports={issue,validate};


},
"online/table-rooms.js":function(module,exports,require){
'use strict';
const crypto=require("online/crypto.js"),E=require("offline/engine.js"),C=require("public/offline/chinchiro-core.js");
const RoomChips=require("offline/room-chips.js");
const copy=x=>JSON.parse(JSON.stringify(x));
const draw=()=>{let b;do{b=parseInt(crypto.randomBytes(1).toString('hex'),16);}while(b>=252);return b%6+1;};
class TableRooms{
 constructor({maxRooms=12,idleMs=7200000,turnMs=30000,cpuMs=700}={}){Object.assign(this,{maxRooms,idleMs,turnMs,cpuMs});this.rooms=new Map();}
 create(name,game='sanma'){this.expire();if(!['sanma','chinchiro'].includes(game))throw Error('ゲームの種類が不正です');if(this.rooms.size>=this.maxRooms)throw Error('満室です');let code;do{code=crypto.randomBytes(4).toString('hex').toUpperCase();}while(this.rooms.has(code));const r={code,kind:game,host:0,members:[],phase:'lobby',revision:0,touched:Date.now(),settings:game==='sanma'?this.sanmaConfig({}):{mode:'normal',tie:'parent',settlement:'classic',initial:1000,stake:10,laps:1},acks:new Set(),timer:null};this.rooms.set(code,r);return this.join(code,name);}
 sanmaConfig(b){const keys=['house','flowerRules','pocchiTypes','pocchiIppatsuDice','flowerCopies','startSeat','cpuLevel','customRuleName','customSanma'],c=Object.fromEntries(keys.filter(k=>b[k]!==undefined).map(k=>[k,b[k]]));return E.Sanma.options(c);}
 room(code){const r=this.rooms.get(String(code).toUpperCase());if(!r)throw Error('ルームが見つかりません');return r;}
 invitation(r,m,options){return require("online/invitations.js").issue(r,m,options);}
 join(code,name,kind,invite){const r=this.room(code);require("online/invitations.js").validate(r,invite);if(kind!==undefined&&kind!==r.kind)throw Error('ゲームの種類が違います');if(r.phase!=='lobby')throw Error('開始後は新しく参加できません');if(r.members.length>=(r.kind==='sanma'?3:20))throw Error('満席です');name=String(name||'').trim().normalize('NFC');if(!name||name.length>16||r.members.some(m=>m.name===name))throw Error('名前は重複しない1〜16文字にしてください');const m={id:r.members.length,name,token:crypto.randomBytes(32).toString('hex'),ready:false,waiters:new Set(),seen:new Set(),lastSeen:Date.now()};r.members.push(m);this.touch(r);return {room:r.code,self:m.id,token:m.token,game:r.kind};}
 auth(code,token){const r=this.room(code),m=r.members.find(m=>m.token===token);if(!m)throw Error('参加情報が無効です');r.touched=m.lastSeen=Date.now();return {r,m};}
 touch(r){r.revision++;r.touched=Date.now();for(const m of r.members){for(const wake of m.waiters)wake();m.waiters.clear();}}
 command(r,m,c){if(!c||typeof c!=='object'||typeof c.type!=='string')throw Error('操作が不正です');if(typeof c.id!=='string'||c.id.length>80)throw Error('操作IDがありません');if(m.seen.has(c.id))return;const host=m.id===r.host;
  if(c.type==='ready'){if(r.phase!=='lobby')throw Error('開始済みです');m.ready=c.ready===true;}
  else if(c.type==='configure'){if(!host||r.phase!=='lobby')throw Error('設定できるのは開始前のオーナーです');r.settings=r.kind==='sanma'?this.sanmaConfig(c.settings||{}):Object.fromEntries(Object.entries(C.config({...c.settings,names:['親','子']})).filter(([k])=>k!=='names'&&k!=='participants'));for(const x of r.members)x.ready=false;}
  else if(c.type==='start'){if(!host||r.phase!=='lobby'||r.members.length<2||!r.members.every(x=>x.ready&&Date.now()-x.lastSeen<45000))throw Error('オーナーと全員の準備完了が必要です');r.matchId=crypto.randomUUID();r.phase='playing';r.acks.clear();r.lastRoll=null;r.game=r.kind==='sanma'?new E.Sanma.Game({...r.settings,names:[0,1,2].map(i=>r.members[i]?.name||'CPU'),participantTypes:[0,1,2].map(i=>r.members[i]?'human':'cpu')}):new C.Game({...r.settings,names:r.members.map(x=>x.name)});}
  else if(c.type==='again'){if(!host||r.phase!=='finished')throw Error('オーナーが終局後に操作してください');r.game=null;r.phase='lobby';r.lastRoll=null;for(const x of r.members)x.ready=false;}
  else{if(r.phase!=='playing'||c.revision!==r.revision)throw Error('手番が更新されました');const g=r.game;if(r.kind==='sanma'){
    if(c.type==='next'&&g.phase==='roundEnd'){if(c.dealerPass){if(!g.danMode()||m.id!==g.dealer||!g.repeat||g.finished)throw Error('親だけが連荘を放棄できます');g.repeat=false;g.nextHonba=0;}r.acks.add(m.id);if(r.members.every(x=>r.acks.has(x.id))){g.act({next:true});r.acks.clear();}}
    else if(c.type==='reply'&&g.actor===m.id&&!['roundEnd','finished'].includes(g.phase)){g.act(c.reply||{});}else throw Error('現在は操作できません');
   }else{if(c.type==='bet'&&g.state.active===m.id){g.setBet(c.amount,m.id);}else if(c.type==='roll'&&g.state.active===m.id&&['roll','last'].includes(g.state.phase)){if(c.bet!==undefined)g.setBet(c.bet,m.id);const values=Array.from({length:g.nextCount},draw);r.lastRoll={id:crypto.randomUUID(),player:m.id,values,held:g.state.partial.slice(),phase:g.state.phase,gesture:{dx:Math.max(-1,Math.min(1,Number(c.gesture?.dx)||0)),strength:Math.max(0,Math.min(1,Number(c.gesture?.strength)||.5))}};g.roll(values);}
    else if(c.type==='next'&&(g.state.phase==='roundEnd'?host:g.state.phase==='result'&&g.state.active===m.id))g.next();else throw Error('現在は操作できません');}
  }
  if(r.game&&(r.kind==='sanma'?r.game.phase==='finished':r.game.state.phase==='finished')){r.phase='finished';this.settleChips(r);}m.seen.add(c.id);if(m.seen.size>128)m.seen.delete(m.seen.values().next().value);this.touch(r);this.schedule(r);
 }
 schedule(r){clearTimeout(r.timer);if(r.kind!=='sanma'||r.phase!=='playing'||r.game.phase==='roundEnd')return;const g=r.game,m=r.members[g.actor];r.timer=setTimeout(()=>{if(r.phase!=='playing')return;try{const choices=g.actions(),reply=m?(choices.find(a=>a.reply.win)?.reply||choices.find(a=>a.reply.pass)?.reply||E.Sanma.cpu(g)):E.Sanma.cpu(g);if(!reply)return;g.act(reply);if(g.phase==='finished'){r.phase='finished';this.settleChips(r);}this.touch(r);this.schedule(r);}catch(e){r.error='進行を停止しました：'+e.message;this.touch(r);}},m?this.turnMs:this.cpuMs);r.timer.unref?.();}
 settleChips(r){const rows=r.kind==='sanma'?r.game.results:r.game.state.scores.map((n,id)=>({id,rankChips:0,bonusChips:n-r.game.settings.initial}));RoomChips.settle(r,r.matchId,rows);}
 view(r,m){const base={roomChips:RoomChips.view(r,r.kind==='sanma'?3:r.members.length),room:r.code,kind:r.kind,host:r.host,self:m.id,phase:r.phase,revision:r.revision,matchId:r.matchId,settings:r.settings,members:r.members.map(x=>({id:x.id,name:x.name,ready:x.ready})),error:r.error||null,acks:[...r.acks]};if(!r.game)return base;if(r.kind==='chinchiro')return {...base,state:r.game.snapshot(),lastRoll:r.lastRoll};const g=r.game;return {...base,state:{names:g.names,phase:g.phase,actor:g.actor,dealer:g.dealer,round:g.round,honba:g.honba,sticks:g.sticks,remaining:g.wall.length,points:g.points,chips:g.chips,homeRun:g.options.customSanma?.homeRun?g.homeRun:null,shuba:g.shuba.slice(),shubaUsed:g.shubaUsed.slice(),indicators:g.indicators,danDeposits:g.danDeposits,danSpecial:g.danSpecial,publicWaits:g.publicWaits,danChoice:g.phase==='danChoice'?g.danChoiceQueue[0]:null,dealerMayPass:g.danMode()&&g.repeat&&!g.finished,north:g.north,extractedTiles:g.extractedTiles,flowers:g.flowers,rivers:g.rivers,hands:g.hands.map((h,id)=>({text:id===m.id||g.openRiichi[id]?h.toString():null,drawn:id===m.id||g.openRiichi[id]?h._zimo:null,count:E.J.rawTiles(h.toString().split(',')[0]).length,melds:h._fulou,riichi:!!h.lizhi,open:!!g.openRiichi[id]})),options:g.actor===m.id&&!['roundEnd','finished'].includes(g.phase)?g.actions():[],roundResult:g.phase==='roundEnd'||g.phase==='finished'?g.summary:null,results:g.results||null,log:g.log.slice(0,30)}};}
 events(r,m,after){if(!Number.isSafeInteger(after)||after<0||after>r.revision)throw Error('受信位置が不正です');return {head:r.revision,events:after<r.revision?[{seq:r.revision,type:'snapshot',data:copy(this.view(r,m))}]:[],pending:null};}
 expire(){for(const [id,r]of this.rooms)if(Date.now()-r.touched>this.idleMs){clearTimeout(r.timer);for(const m of r.members)for(const f of m.waiters)f();this.rooms.delete(id);}}
 close(){for(const r of this.rooms.values()){clearTimeout(r.timer);for(const m of r.members)for(const f of m.waiters)f();}this.rooms.clear();}
}
module.exports={TableRooms};


},
"public/offline/chinchiro-core.js":function(module,exports,require){
/* Chinchiro rules and pass-and-play state. No rendering or external services. */
(function(root,factory){const value=factory();if(typeof module==='object'&&module.exports)module.exports=value;else root.ChinchiroCore=value;})(globalThis,()=>{
 'use strict';
 const copy=x=>JSON.parse(JSON.stringify(x)),PHASES=['roll','last','result','roundEnd','finished'];
 function dice(values,n){if(!Array.isArray(values)||values.length!==n||values.some(v=>!Number.isInteger(v)||v<1||v>6))throw Error('出目が不正です');return values.slice();}
 function evaluate(values){const a=dice(values,3).sort((x,y)=>x-y),key=a.join('');if(key==='111')return {kind:'pin',name:'ピンゾロ',rank:100,multiplier:5,penalty:1};if(a[0]===a[2])return {kind:'triple',name:a[0]+'のゾロ目',rank:90+a[0],multiplier:3,penalty:1};if(key==='456')return {kind:'shigoro',name:'シゴロ',rank:80,multiplier:2,penalty:1};if(key==='123')return {kind:'hifumi',name:'ヒフミ',rank:-1,multiplier:1,penalty:2};let point=a[0]===a[1]?a[2]:a[1]===a[2]?a[0]:0;return point?{kind:'point',name:point+'の目',point,rank:10+point,multiplier:1,penalty:1}:{kind:'none',name:'目なし',rank:0,multiplier:1,penalty:1};}
 const outside=()=>({kind:'outside',name:'しょんべん',rank:-2,multiplier:1,penalty:1});
 function hint(values){const a=dice(values,2),sorted=a.slice().sort((x,y)=>x-y),major=a[0]===a[1]?(a[0]===1?'pin':'triple'):sorted.every(x=>[4,5,6].includes(x))?'shigoro':sorted.every(x=>[1,2,3].includes(x))?'hifumi':'point';const title={pin:'ピンゾロ リーチ',triple:'ゾロ目 リーチ',shigoro:'シゴロ リーチ',hifumi:'ヒフミに注意',point:'最後の1個で勝負'}[major];return {kind:major,title,possibilities:Array.from({length:6},(_,i)=>({die:i+1,...evaluate([...a,i+1])}))};}
 function compare(parent,child,tie='parent'){if(!['parent','push'].includes(tie))throw Error('引き分け設定が不正です');const result=parent.rank===child.rank?(tie==='push'?0:-1):Math.sign(child.rank-parent.rank);const winner=result>0?child:parent,loser=result>0?parent:child;return {result,multiplier:result?Math.max(winner.multiplier,loser.penalty):0,tie:parent.rank===child.rank};}
 function config(input={}){const names=input.names;if(!Array.isArray(names)||names.length<2||names.length>20)throw Error('人数は2〜20人にしてください');const normalized=names.map(n=>String(n).trim().normalize('NFC'));if(normalized.some(n=>!n||n.length>20))throw Error('名前は1〜20文字で入力してください');if(new Set(normalized).size!==normalized.length)throw Error('名前は重複しないようにしてください');const participants=input.participants===undefined?normalized.map(()=> 'human'):input.participants;if(!Array.isArray(participants)||participants.length!==normalized.length||participants.some(t=>!['human','cpu'].includes(t))||!participants.includes('human'))throw Error('各席を人間かCPUから選び、人間を1人以上にしてください');const value={names:normalized,participants:participants.slice(),mode:input.mode||'normal',tie:input.tie||'parent',settlement:input.settlement||'classic',initial:input.initial??1000,stake:input.stake??10,laps:input.laps??1};if(!['normal','reach'].includes(value.mode)||!['parent','push'].includes(value.tie)||!['classic','compare'].includes(value.settlement))throw Error('ゲーム設定が不正です');for(const [key,min,max]of [['initial',0,1000000000],['stake',1,1000000],['laps',1,20]])if(!Number.isInteger(value[key])||value[key]<min||value[key]>max)throw Error(key==='stake'?'賭け枚数は1〜1,000,000枚にしてください':'枚数・周回数の設定が不正です');return value;}
 class Game{
  constructor(input){this.settings=config(input);this.state={schema:'houseki-chinchiro',version:3,turnOrder:'child-first',settings:copy(this.settings),scores:this.settings.names.map(()=>this.settings.initial),bets:this.settings.names.map(()=>this.settings.stake),betLocked:this.settings.names.map(()=>false),round:0,parent:0,active:1,childOffset:1,attempt:1,phase:'roll',partial:[],lastFaces:[],results:{},ledger:[],message:'子から順番に振り、最後に親が振ります。',lastTransfers:[]};}
  static restore(data){if(!data||data.schema!=='houseki-chinchiro'||![1,2,3].includes(data.version))throw Error('保存形式が不正です');const g=new Game(data.settings),s=copy(data),n=g.settings.names.length;if(s.version===1)s.turnOrder='parent-first';if(s.version<3){s.bets=g.settings.names.map(()=>g.settings.stake);s.betLocked=g.settings.names.map((_,i)=>!!s.results?.[i]||i===s.active&&(s.attempt>1||s.phase==='last'));for(const t of s.ledger||[])t.stake??=g.settings.stake;s.version=3;}if(!['child-first','parent-first'].includes(s.turnOrder))throw Error('保存した投げ順が不正です');if(!PHASES.includes(s.phase)||!Number.isInteger(s.round)||s.round<0||s.round>=n*g.settings.laps||s.parent!==s.round%n||!Number.isInteger(s.active)||s.active<0||s.active>=n||!Number.isInteger(s.attempt)||s.attempt<1||s.attempt>3||!Number.isInteger(s.childOffset)||s.childOffset<0||s.childOffset>=n||s.active!==(s.parent+s.childOffset)%n)throw Error('保存した手番が不正です');if(!Array.isArray(s.scores)||s.scores.length!==n||s.scores.some(x=>!Number.isSafeInteger(x))||s.scores.reduce((a,b)=>a+b,0)!==n*g.settings.initial||!Array.isArray(s.ledger))throw Error('保存した収支が不正です');if(!Array.isArray(s.bets)||s.bets.length!==n||s.bets.some(v=>!Number.isInteger(v)||v<1||v>1000000)||!Array.isArray(s.betLocked)||s.betLocked.length!==n||s.betLocked.some(v=>typeof v!=='boolean'))throw Error('保存した賭け枚数が不正です');if(s.phase==='last'){if(g.settings.mode!=='reach')throw Error('保存した投げ順が不正です');dice(s.partial,2);}else if(s.partial.length)throw Error('保存した出目が不正です');if(!Array.isArray(s.lastFaces)||s.lastFaces.length>3||s.lastFaces.some(v=>!Number.isInteger(v)||v<1||v>6))throw Error('保存した出目が不正です');const scores=g.settings.names.map(()=>g.settings.initial),ids=new Set();for(const t of s.ledger){if(!t||typeof t.id!=='string'||t.id!==t.round+':'+t.child||ids.has(t.id)||!Number.isInteger(t.round)||t.round<0||t.round>s.round||!Number.isInteger(t.parent)||t.parent!==t.round%n||!Number.isInteger(t.child)||t.child<0||t.child>=n||t.child===t.parent||!Number.isSafeInteger(t.delta)||!Number.isInteger(t.stake)||t.stake<1||t.stake>1000000||t.round===s.round&&t.stake!==s.bets[t.child])throw Error('保存した精算記録が不正です');ids.add(t.id);scores[t.child]+=t.delta;scores[t.parent]-=t.delta;}if(scores.some((v,i)=>v!==s.scores[i]))throw Error('収支と精算記録が一致しません');for(const [id,r]of Object.entries(s.results)){if(!Number.isInteger(+id)||+id<0||+id>=n||!r)throw Error('保存した役が不正です');const expected=r.kind==='outside'?outside():evaluate(r.faces);for(const k of ['kind','name','rank','multiplier','penalty'])if(r[k]!==expected[k])throw Error('保存した役が不正です');}if((s.phase==='result'||s.phase==='roundEnd'||s.phase==='finished')&&!s.results[s.active])throw Error('保存した結果がありません');if(s.turnOrder==='parent-first'&&s.active!==s.parent&&!s.results[s.parent])throw Error('親の結果がありません');if(s.turnOrder==='child-first'){const previous=s.childOffset===0?n:s.childOffset;for(let i=1;i<previous;i++)if(!s.results[(s.parent+i)%n])throw Error('子の結果がありません');if(s.active!==s.parent&&s.results[s.parent])throw Error('親の投げ順が不正です');if(!['roundEnd','finished'].includes(s.phase)&&s.ledger.some(t=>t.round===s.round))throw Error('親が振る前の精算はできません');}s.settings=copy(g.settings);g.state=s;return g;}
  get canBet(){const s=this.state;return s.active!==s.parent&&this.settings.participants[s.active]==='human'&&s.phase==='roll'&&s.attempt===1&&!s.results[s.active]&&!s.betLocked[s.active];}
  setBet(amount,player=this.state.active){if(player!==this.state.active||!this.canBet)throw Error('賭け枚数は自分が子の最初の投球前だけ変更できます');if(!Number.isInteger(amount)||amount<1||amount>1000000)throw Error('賭け枚数は1〜1,000,000枚の整数にしてください');this.state.bets[player]=amount;return this.snapshot();}
  lockBet(){const s=this.state;if(s.active!==s.parent)s.betLocked[s.active]=true;}
  snapshot(){return copy(this.state);}
  get nextCount(){return this.state.phase==='last'?1:this.settings.mode==='reach'?2:3;}
  roll(values,{out=false}={}){const s=this.state;if(!['roll','last'].includes(s.phase))throw Error('いまは投げられません');if(out){this.lockBet();s.partial=[];s.lastFaces=[];return this.finish(outside(),[]);}const a=dice(values,this.nextCount);this.lockBet();if(this.settings.mode==='reach'&&s.phase==='roll'){s.partial=a;s.lastFaces=a;s.phase='last';s.message=hint(a).title;return this.snapshot();}const full=this.settings.mode==='reach'?[...s.partial,...a]:a;s.partial=[];s.lastFaces=full;const r=evaluate(full);if(r.kind==='none'&&s.attempt<3){s.attempt++;s.phase='roll';s.message='役なし。もう一度（'+s.attempt+'投目／3投まで）';return this.snapshot();}return this.finish(r,full);}
  finish(role,faces){if(this.state.turnOrder==='child-first')return this.finishChildrenFirst(role,faces);const s=this.state;s.results[s.active]={...role,faces:faces.slice()};s.lastTransfers=[];s.message=role.name;
   if(s.active===s.parent){const instant=this.settings.settlement==='classic'&&(role.kind!=='point'||role.point===1||role.point===6);if(instant){const wins=['pin','triple','shigoro'].includes(role.kind)||role.point===6;const mult=wins?role.multiplier:role.penalty;this.transfer(Array.from({length:this.settings.names.length-1},(_,i)=>{const child=(s.parent+i+1)%this.settings.names.length;return {child,delta:(wins?-1:1)*s.bets[child]*mult,reason:'親の'+role.name};}));s.phase='roundEnd';s.message='親の'+role.name+'：'+(wins?'親の勝ち':'親の負け')+'・'+mult+'倍';}else{s.phase='result';s.message='親の役が決まりました。子の番へ進みます。';}}
   else{const c=compare(s.results[s.parent],role,this.settings.tie);this.transfer([{child:s.active,delta:c.result*s.bets[s.active]*c.multiplier,reason:c.tie?(c.result?'同役：親勝ち':'同役：トントン'):role.name+' 対 '+s.results[s.parent].name}]);s.phase=s.childOffset===this.settings.names.length-1?'roundEnd':'result';s.message=c.result>0?'子の勝ち':c.result<0?'親の勝ち':'トントン';}return this.snapshot();}
  finishChildrenFirst(role,faces){const s=this.state,n=this.settings.names.length;s.results[s.active]={...role,faces:faces.slice()};s.lastTransfers=[];
   if(s.active!==s.parent){s.phase='result';s.message=role.name+'：親が振ってから精算します。';return this.snapshot();}
   const instant=this.settings.settlement==='classic'&&(role.kind!=='point'||role.point===1||role.point===6);
   const entries=Array.from({length:n-1},(_,i)=>{const child=(s.parent+i+1)%n;if(!s.results[child])throw Error('子の結果がありません');if(instant&&!['pin','triple','shigoro','hifumi'].includes(s.results[child].kind)){const wins=['pin','triple','shigoro'].includes(role.kind)||role.point===6;const multiplier=wins?Math.max(role.multiplier,s.results[child].penalty):role.penalty;return {child,delta:(wins?-1:1)*s.bets[child]*multiplier,reason:'親の'+role.name+' 対 '+s.results[child].name+'：'+multiplier+'倍'};}const c=compare(role,s.results[child],this.settings.tie);return {child,delta:c.result*s.bets[child]*c.multiplier,reason:c.tie?(c.result?'同役：親勝ち':'同役：トントン'):s.results[child].name+' 対 '+role.name+'：'+c.multiplier+'倍'};});
   this.transfer(entries);s.phase='roundEnd';s.message='親の'+role.name+'：全員の結果を精算しました。';return this.snapshot();}
  transfer(entries){const s=this.state,scores=s.scores.slice(),records=[];for(const e of entries){const id=s.round+':'+e.child;if(s.ledger.some(t=>t.id===id)||records.some(t=>t.id===id))throw Error('二重精算を防止しました');scores[e.child]+=e.delta;scores[s.parent]-=e.delta;records.push({...e,id,round:s.round,parent:s.parent,stake:s.bets[e.child]});}if(scores.some(x=>!Number.isSafeInteger(x)))throw Error('枚数が上限を超えました');s.scores=scores;s.ledger.push(...records);s.lastTransfers=records;}
  next(){const s=this.state,n=this.settings.names.length;if(s.phase==='roundEnd'){if(s.round+1>=n*this.settings.laps){s.phase='finished';s.message='設定した親番が一巡しました。';return this.snapshot();}s.round++;s.bets=this.settings.names.map(()=>this.settings.stake);s.betLocked=this.settings.names.map(()=>false);s.parent=s.round%n;s.turnOrder='child-first';s.active=(s.parent+1)%n;s.childOffset=1;s.results={};s.message='親が交代しました。';}else if(s.phase==='result'){s.childOffset=(s.childOffset+1)%n;s.active=(s.parent+s.childOffset)%n;s.message='次の人へ端末を渡してください。';}else throw Error('結果を確認してから進んでください');s.attempt=1;s.phase='roll';s.partial=[];s.lastFaces=[];s.lastTransfers=[];return this.snapshot();}
  text(){const s=this.state,c=this.settings,clean=v=>String(v).replace(/[\t\r\n]/g,' ');return ['チンチロ '+(c.mode==='reach'?'リーチ':'通常'),s.phase==='finished'?'最終結果':'途中経過（未終了）','設定：'+c.names.length+'人・'+c.laps+'周・全'+c.names.length*c.laps+'親番','進行：'+(s.round+1)+' / '+c.names.length*c.laps+'親番','初期 '+c.initial+'枚 ／ 基本賭け枚数 '+c.stake+'枚（子の投球前に変更可）','引き分け：'+(c.tie==='parent'?'親勝ち':'トントン'),'精算：'+(c.settlement==='classic'?'通常方式':'双方の役を比較'),'名前\t操作\t持ち枚数\t収支',...c.names.map((n,i)=>clean(n)+'\t'+(c.participants[i]==='cpu'?'CPU':'人間')+'\t'+s.scores[i]+'枚\t'+(s.scores[i]-c.initial)+'枚'),'','精算履歴（収支は子から見た値）','親番\t親\t子\t賭け枚数\t子の収支\t理由',...s.ledger.map(t=>[t.round+1,clean(c.names[t.parent]),clean(c.names[t.child]),t.stake+'枚',t.delta+'枚',clean(t.reason)].join('\t'))].join('\n');}
 }
 return {evaluate,hint,compare,config,Game};
});


}};const cache={};function require(id){if(cache[id])return cache[id].exports;const m=cache[id]={exports:{}};modules[id](m,m.exports,require);return m.exports;}globalThis.JewelOffline=require("offline/engine.js");globalThis.JewelRooms=require("online/rooms.js");globalThis.JewelTables=require("online/table-rooms.js");})();
