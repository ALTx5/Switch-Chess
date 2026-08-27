(()=>{
const symbols={white:{king:"♔",queen:"♕",rook:"♖",bishop:"♗",knight:"♘",pawn:"♙"},black:{king:"♚",queen:"♛",rook:"♜",bishop:"♝",knight:"♞",pawn:"♟"}};
const names={king:"King",queen:"Queen",rook:"Rook",bishop:"Bishop",knight:"Knight",pawn:"Pawn"};
const values={king:0,queen:900,rook:500,bishop:325,knight:300,pawn:100};
const backRank=["rook","knight","bishop","queen","king","bishop","knight","rook"];
const $=s=>document.querySelector(s),boardEl=$("#board"),turnLabel=$("#turnLabel"),turnDot=$("#turnDot"),lastMoveEl=$("#lastMove"),announcement=$("#announcement"),undoBtn=$("#undoBtn"),modeModal=$("#modeModal"),promotionModal=$("#promotionModal"),modeLabel=$("#modeLabel");
let state,selected,legalTargets,history,result,lastMove,mode="pvp",thinking=false,humanColor="white",botElo=1400,pendingPromotion=null,reviewIndex=null,reviewPerspective="white";

const other=c=>c==="white"?"black":"white",inside=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
const copyBoard=b=>b.map(row=>row.map(p=>p?{...p}:null));
const copyState=s=>({board:copyBoard(s.board),turn:s.turn,enPassant:s.enPassant?{...s.enPassant}:null});

function newGame(){
  const board=Array.from({length:8},()=>Array(8).fill(null));
  for(let c=0;c<8;c++){
    board[0][c]={color:"black",type:backRank[c],royal:backRank[c]==="king",moved:false};
    board[1][c]={color:"black",type:"pawn",royal:false,moved:false};
    board[6][c]={color:"white",type:"pawn",royal:false,moved:false};
    board[7][c]={color:"white",type:backRank[c],royal:backRank[c]==="king",moved:false};
  }
  state={board,turn:"white",enPassant:null};selected=null;legalTargets=[];history=[];result=null;lastMove=null;thinking=false;pendingPromotion=null;reviewIndex=null;
  announcement.classList.remove("show");promotionModal.classList.remove("show");render();
  if(mode==="ai"&&humanColor==="black")startAI();
}

function rays(b,r,c,dirs,color){
  const out=[];for(const[dr,dc]of dirs){let nr=r+dr,nc=c+dc;while(inside(nr,nc)){if(!b[nr][nc])out.push([nr,nc]);else{if(b[nr][nc].color!==color)out.push([nr,nc]);break}nr+=dr;nc+=dc}}return out;
}
function basicMoves(s,r,c,attacksOnly=false){
  const b=s.board,p=b[r][c];if(!p)return[];const land=(nr,nc)=>inside(nr,nc)&&(!b[nr][nc]||b[nr][nc].color!==p.color);
  if(p.type==="rook")return rays(b,r,c,[[1,0],[-1,0],[0,1],[0,-1]],p.color);
  if(p.type==="bishop")return rays(b,r,c,[[1,1],[1,-1],[-1,1],[-1,-1]],p.color);
  if(p.type==="queen")return rays(b,r,c,[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],p.color);
  if(p.type==="king")return[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]].map(([dr,dc])=>[r+dr,c+dc]).filter(([nr,nc])=>land(nr,nc));
  if(p.type==="knight")return[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]].map(([dr,dc])=>[r+dr,c+dc]).filter(([nr,nc])=>land(nr,nc));
  const dir=p.color==="white"?-1:1;if(attacksOnly)return[[r+dir,c-1],[r+dir,c+1]].filter(([nr,nc])=>inside(nr,nc));
  const out=[];if(inside(r+dir,c)&&!b[r+dir][c]){out.push([r+dir,c]);if(!p.moved&&r===(p.color==="white"?6:1)&&!b[r+2*dir][c])out.push([r+2*dir,c])}
  for(const dc of[-1,1]){
    if(inside(r+dir,c+dc)&&b[r+dir][c+dc]?.color===other(p.color))out.push([r+dir,c+dc]);
    else if(s.enPassant?.r===r+dir&&s.enPassant?.c===c+dc&&s.enPassant.color===other(p.color))out.push([r+dir,c+dc]);
  }return out;
}
function royalSquare(s,color){for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(s.board[r][c]?.color===color&&s.board[r][c].royal)return[r,c];return null}
function isAttacked(s,r,c,byColor){for(let ar=0;ar<8;ar++)for(let ac=0;ac<8;ac++)if(s.board[ar][ac]?.color===byColor&&basicMoves(s,ar,ac,true).some(([tr,tc])=>tr===r&&tc===c))return true;return false}
function inCheck(s,color){const sq=royalSquare(s,color);return sq?isAttacked(s,sq[0],sq[1],other(color)):true}

function castleMoves(s,r,c){
  const b=s.board,p=b[r][c],out=[];if(!p?.royal||p.type!=="king"||p.moved||inCheck(s,p.color))return out;
  for(const side of[-1,1]){
    const rookCol=side<0?0:7,rook=b[r][rookCol],between=side<0?[1,2,3]:[5,6];
    if(!rook||rook.color!==p.color||rook.type!=="rook"||rook.moved||between.some(col=>b[r][col]))continue;
    if(!isAttacked(s,r,c+side,other(p.color))&&!isAttacked(s,r,c+2*side,other(p.color)))out.push([r,c+2*side]);
  }return out;
}
function applyMove(s,fr,fc,tr,tc,promotionType="queen"){
  const next=copyState(s),b=next.board,moving=b[fr][fc],captured=b[tr][tc];let actualCaptured=captured,special="";
  if(moving.type==="pawn"&&!captured&&fc!==tc&&s.enPassant?.r===tr&&s.enPassant?.c===tc){actualCaptured=b[s.enPassant.pawnR][tc];b[s.enPassant.pawnR][tc]=null;special="en passant"}
  b[fr][fc]=null;b[tr][tc]={color:moving.color,type:actualCaptured&&!moving.royal?actualCaptured.type:moving.type,royal:moving.royal,moved:true};
  if(moving.type==="king"&&Math.abs(tc-fc)===2){const rookFrom=tc>fc?7:0,rookTo=tc>fc?tc-1:tc+1;b[tr][rookTo]={...b[tr][rookFrom],moved:true};b[tr][rookFrom]=null;special="castle"}
  if(moving.type==="pawn"&&(tr===0||tr===7))b[tr][tc].type=promotionType;
  next.enPassant=null;if(moving.type==="pawn"&&Math.abs(tr-fr)===2)next.enPassant={r:(fr+tr)/2,c:fc,pawnR:tr,color:moving.color};
  next.turn=other(s.turn);return{state:next,moving,captured:actualCaptured,special};
}
function legalMovesFor(s,r,c,color){
  const p=s.board[r][c];if(!p||p.color!==color)return[];
  return[...basicMoves(s,r,c),...castleMoves(s,r,c)].filter(([tr,tc])=>!s.board[tr][tc]?.royal&&!inCheck(applyMove(s,r,c,tr,tc).state,color));
}
function allMoves(s,color){const out=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(s.board[r][c]?.color===color)for(const[tr,tc]of legalMovesFor(s,r,c,color))out.push([r,c,tr,tc]);return out}

function choose(r,c){
  if(result||thinking||reviewIndex!==null||(mode==="ai"&&state.turn!==humanColor))return;
  if(selected&&legalTargets.some(([tr,tc])=>tr===r&&tc===c)){
    const moving=state.board[selected[0]][selected[1]];
    if(moving.type==="pawn"&&(r===0||r===7)){openPromotion(selected[0],selected[1],r,c,moving.color);return}
    commitMove(selected[0],selected[1],r,c);return
  }
  if(state.board[r][c]?.color===state.turn){selected=[r,c];legalTargets=legalMovesFor(state,r,c,state.turn)}else{selected=null;legalTargets=[]}render();
}
function openPromotion(fr,fc,tr,tc,color){
  pendingPromotion=[fr,fc,tr,tc];
  document.querySelectorAll("[data-promote]").forEach(btn=>{const type=btn.dataset.promote;btn.innerHTML=`<span class="piece ${color}">${symbols[color][type]}</span>`});
  promotionModal.classList.add("show");
}
function commitMove(fr,fc,tr,tc,promotionType="queen"){
  history.push({state:copyState(state),result,lastMove});const moved=applyMove(state,fr,fc,tr,tc,promotionType);state=moved.state;
  const promoted=moved.moving.type==="pawn"&&(tr===0||tr===7),to=`${"abcdefgh"[tc]}${8-tr}`,transformed=moved.captured&&!moved.moving.royal&&!promoted;
  lastMove=moved.special==="castle"?`${names[moved.moving.type]} castled ${tc>fc?"kingside":"queenside"}`:promoted?`Pawn ${moved.captured?`captured ${names[moved.captured.type]} and `:""}promoted to ${names[promotionType]} on ${to}`:moved.captured?`${names[moved.moving.type]} captured ${names[moved.captured.type]} on ${to}${moved.special?" en passant":""}${transformed?" — and became one!":" — the king stays a king"}`:`${names[moved.moving.type]} moved to ${to}`;
  selected=null;legalTargets=[];evaluateEnd();render();if(mode==="ai"&&state.turn!==humanColor&&!result)startAI();
}
function evaluateEnd(){if(allMoves(state,state.turn).length)return;result=inCheck(state,state.turn)?`${other(state.turn)[0].toUpperCase()+other(state.turn).slice(1)} wins by checkmate!`:"Draw by stalemate"}

function positionScore(s,botColor){let score=0;for(const row of s.board)for(const p of row)if(p)score+=(p.color===botColor?1:-1)*(values[p.type]+(p.royal?2500:0));return score}
function search(s,depth,alpha,beta,botColor){
  const moves=allMoves(s,s.turn);if(!moves.length)return inCheck(s,s.turn)?(s.turn===botColor?-100000:100000):0;if(depth===0)return positionScore(s,botColor);
  if(s.turn===botColor){let best=-Infinity;for(const m of moves){best=Math.max(best,search(applyMove(s,...m).state,depth-1,alpha,beta,botColor));alpha=Math.max(alpha,best);if(beta<=alpha)break}return best}
  let best=Infinity;for(const m of moves){best=Math.min(best,search(applyMove(s,...m).state,depth-1,alpha,beta,botColor));beta=Math.min(beta,best);if(beta<=alpha)break}return best;
}
function chooseAIMove(){
  const moves=allMoves(state,state.turn);if(botElo===600)return moves[Math.floor(Math.random()*moves.length)];
  const depth=botElo>=1800?3:botElo>=1400?2:1,scored=moves.map(m=>({m,score:search(applyMove(state,...m).state,depth-1,-Infinity,Infinity,state.turn)+Math.random()*(botElo===1000?80:8)})).sort((a,b)=>b.score-a.score);
  if(botElo===1000&&scored.length>2)return scored[Math.floor(Math.random()*Math.min(3,scored.length))].m;return scored[0]?.m;
}
function startAI(){thinking=true;render();setTimeout(()=>{const move=chooseAIMove();thinking=false;if(move)commitMove(...move)},350)}
function undo(){
  if(thinking||!history.length)return;let prev=history.pop();if(mode==="ai"&&prev.state.turn!==humanColor&&history.length)prev=history.pop();
  ({state,result,lastMove}=prev);selected=null;legalTargets=[];reviewIndex=null;announcement.classList.remove("show");render();
}

function previousMove(){
  if(thinking||!history.length)return;
  if(reviewIndex===null){reviewPerspective=mode==="ai"?humanColor:state.turn;reviewIndex=history.length-1}else if(reviewIndex>0)reviewIndex--;
  selected=null;legalTargets=[];render();
}
function nextMove(){
  if(reviewIndex===null)return;
  if(reviewIndex<history.length-1)reviewIndex++;else reviewIndex=null;
  render();
}

function render(){
  const view=reviewIndex===null?state:history[reviewIndex].state,viewResult=reviewIndex===null?result:history[reviewIndex].result;
  boardEl.innerHTML="";boardEl.classList.toggle("thinking",thinking);boardEl.classList.toggle("reviewing",reviewIndex!==null);
  const perspective=reviewIndex!==null?reviewPerspective:(mode==="ai"?humanColor:state.turn),flipped=perspective==="black"&&!viewResult,order=flipped?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7],checked=inCheck(view,view.turn),royal=royalSquare(view,view.turn);
  for(const r of order)for(const c of order){const sq=document.createElement("button");sq.className=`square ${(r+c)%2?"dark":"light"}`;sq.setAttribute("aria-label",`${"abcdefgh"[c]}${8-r}${view.board[r][c]?`, ${view.board[r][c].color} ${view.board[r][c].type}`:""}`);if(reviewIndex===null&&selected?.[0]===r&&selected?.[1]===c)sq.classList.add("selected");if(checked&&royal?.[0]===r&&royal?.[1]===c)sq.classList.add("check");const legal=reviewIndex===null&&legalTargets.some(([tr,tc])=>tr===r&&tc===c);if(legal)sq.classList.add(view.board[r][c]?"capture":"legal");if(view.board[r][c])sq.innerHTML=`<span class="piece ${view.board[r][c].color}">${symbols[view.board[r][c].color][view.board[r][c].type]}</span>`;const displayRow=order.indexOf(r),displayCol=order.indexOf(c);if(displayCol===0)sq.insertAdjacentHTML("beforeend",`<span class="coord rank">${8-r}</span>`);if(displayRow===7)sq.insertAdjacentHTML("beforeend",`<span class="coord file">${"abcdefgh"[c]}</span>`);sq.addEventListener("click",()=>choose(r,c));boardEl.appendChild(sq)}
  const who=view.turn[0].toUpperCase()+view.turn.slice(1);turnLabel.textContent=reviewIndex!==null?`Reviewing move ${reviewIndex} of ${history.length}`:result?"Game over":thinking?`${botElo} Elo computer is thinking…`:`${who} to move${checked?" — Check!":""}`;turnDot.style.background=view.turn==="white"?"white":"#20312d";lastMoveEl.textContent=reviewIndex!==null?(history[reviewIndex].lastMove||"Starting position"):lastMove||"Select a piece to begin";undoBtn.disabled=!history.length||thinking||(mode==="ai"&&humanColor==="black"&&history.length===1);$("#prevMoveBtn").disabled=thinking||!history.length||reviewIndex===0;$("#nextMoveBtn").disabled=reviewIndex===null;modeLabel.textContent=mode==="pvp"?"2 Players":`${botElo} Elo`;if(result&&reviewIndex===null){announcement.innerHTML=`${result}<small>Undo or start a new game</small>`;announcement.classList.add("show")}else if(reviewIndex!==null)announcement.classList.remove("show");
}

$("#resetBtn").addEventListener("click",()=>modeModal.classList.add("show"));$("#modeBtn").addEventListener("click",()=>modeModal.classList.add("show"));$("#closeModal").addEventListener("click",()=>modeModal.classList.remove("show"));modeModal.addEventListener("click",e=>{if(e.target===modeModal)modeModal.classList.remove("show")});
document.querySelectorAll(".mode-choice").forEach(btn=>btn.addEventListener("click",()=>{mode=btn.dataset.mode;if(mode==="ai"){const choice=$("#colorChoice").value;humanColor=choice==="random"?(Math.random()<.5?"white":"black"):choice;botElo=Number($("#eloChoice").value)}modeModal.classList.remove("show");newGame()}));
document.querySelectorAll("[data-promote]").forEach(btn=>btn.addEventListener("click",()=>{if(!pendingPromotion)return;const move=pendingPromotion;pendingPromotion=null;promotionModal.classList.remove("show");commitMove(...move,btn.dataset.promote)}));
$("#themeBtn").addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem("switchChessDark",document.body.classList.contains("dark"));$("#themeBtn").textContent=document.body.classList.contains("dark")?"☀":"☾"});undoBtn.addEventListener("click",undo);
$("#prevMoveBtn").addEventListener("click",previousMove);$("#nextMoveBtn").addEventListener("click",nextMove);
document.addEventListener("keydown",event=>{if(event.target.matches("select,input")||promotionModal.classList.contains("show"))return;if(event.key==="ArrowLeft"){event.preventDefault();previousMove()}else if(event.key==="ArrowRight"){event.preventDefault();nextMove()}});
if(localStorage.getItem("switchChessDark")==="true"){document.body.classList.add("dark");$("#themeBtn").textContent="☀"}newGame();
})();
