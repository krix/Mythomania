const HERO_ARG=process.argv[2];
import { aiPlay } from "../src/duel/ai";
import { mulligan, playRound, type DuelState } from "../src/duel/engine";
import * as R from "../src/odyssey/run";
function autoFight(d: DuelState): DuelState { let s=d; if (s.phase==="mulligan") s=mulligan(s,0,[]); while(s.phase!=="gameOver") s=playRound(s,[aiPlay(s,0,"held"),aiPlay(s,1,s.players[1].aiLevel??"held")]); return s; }
let act1=0;
const per:Record<string,number>={};
const deathAt: Record<string,number> = {}; let wins=0; const hpBeforeBoss:number[]=[]; let bossFights=0, bossWins=0, fights=0, fightWins=0, dmg=0;
for (let i=1;i<=300;i++){
  let r=R.newRun(i*7919, HERO_ARG||undefined); r=R.chooseStartArtifact(r,(r.phase as any).options[0]);
  for(let g=0;g<200;g++){ const ph=r.phase;
    if(ph.kind==="dead"){ const k=r.pos??"?"; deathAt[k]=(deathAt[k]??0)+1; break;}
    if(ph.kind==="victory"){wins++;break;}
    if(ph.kind==="actEnd"){act1++; r=R.nextAct(r); continue;}
    if(ph.kind==="start"){ r=R.chooseStartArtifact(r,ph.options[0]); continue;}
    if(ph.kind==="map"){ const opts=R.reachable(r); if(opts[0]==="boss") hpBeforeBoss.push(r.hp);
      // bevorzugt Hafen wenn wenig Leben
      const pref = opts.find(id=>R.nodeById(r,id).type==="hafen" && r.hp<7) ?? opts[0]; r=R.travel(r,pref);}
    else if(ph.kind==="fight"){ const d=autoFight(ph.duel); if(ph.boss){bossFights++; if(d.result===0)bossWins++;} else {fights++; if(d.result===0) fightWins++; dmg+=R.fightDamage(r,d,false);} r=R.finishFight(R.updateFight(r,d)); }
    else if(ph.kind==="reward") r=R.takeReward(r,ph.cards[0]??null);
    else if(ph.kind==="event") r=R.resolveEvent(r,ph.event==="aiolos"?1:0);
    else if(ph.kind==="market"){ const b=ph.cards.find(c=>!c.sold&&c.price<=r.drachmen); r=R.leaveMarket(b?R.marketBuy(r,{card:b.id}):r); }
    else if(ph.kind==="harbor") r=R.harbor(r,"heal");
    else if(ph.kind==="pickCard") r=R.pickCard(r,(ph.cards??r.deck).find(c=>c!==r.hero)??null);
    else if(ph.kind==="upgrade") r=R.applyUpgrade(r, R.canCheapen(r,(ph as any).card)?{cost:true}:{stat:"cunning"});
  }
}
console.log({act1, wins, deathAt, avgHpBeforeBoss: hpBeforeBoss.reduce((a,b)=>a+b,0)/hpBeforeBoss.length, bossFights, bossWins, fights, fightWins, avgDmg: dmg/fights});
