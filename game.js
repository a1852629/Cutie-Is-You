const SIZE=9;
const levels=[
 {title:"A new rule",instruction:"Make BABA IS YOU, then reach the flag. Push the word tiles into a line to bring yourself into the game.",map:[
 "#########",
 "#.......#",
 "#..B....#",
 "#..A....#",
 "#..B....#",
 "#.......#",
 "#..IS...#",
 "#..YOU..#",
 "#..@..F.#"]},
 {title:"Cake situation",instruction:"The cake is blocked by a sleepy wall of words. Make CAKE IS WIN to finish this level. You can push more than one tile at a time.",map:[
 "#########",
 "#.......#",
 "#.C.....#",
 "#.A.....#",
 "#.K.....#",
 "#.E.....#",
 "#.IS....#",
 "#.WIN..F#",
 "#..@....#"]},
 {title:"The birthday surprise",instruction:"One last puzzle! Make LIANA IS WIN. Then step onto the flag to claim your birthday surprise.",map:[
 "#########",
 "#.......#",
 "#.L.....#",
 "#.I.....#",
 "#.A.....#",
 "#.N.....#",
 "#.A.....#",
 "#.IS.WIN#",
 "#..@..F.#"]}
];
const wordInfo={B:["BABA","noun"],A:["IS","verb"],"I":["IS","verb"],S:["IS","verb"],Y:["YOU","property"],O:["YOU","property"],U:["YOU","property"],C:["CAKE","noun"],K:["CAKE","noun"],E:["CAKE","noun"],W:["WIN","property"],N:["WIN","property"],L:["LIANA","noun"]};
// Levels are built from readable word objects; map glyphs are converted below.
let levelIndex=0, board=[], player={x:3,y:8}, history=[], sound=false, completed=false;
const $=id=>document.getElementById(id);
const boardEl=$("board");
function makeLevel(index){
 levelIndex=index; history=[]; completed=false;
 const raw=levels[index].map;
 board=Array.from({length:SIZE},()=>Array(SIZE).fill(null));
 player={x:1,y:1};
 for(let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++){
   const ch=raw[y][x];
   if(ch==="#") board[y][x]={type:"wall"};
   else if(ch==="@") player={x,y};
   else if(ch==="F") board[y][x]={type:"flag"};
 }
 // Deliberately arranged word tiles for each puzzle.
 const layouts=[
   [["BABA",2,2,"noun"],["IS",2,3,"verb"],["YOU",2,4,"property"]],
   [["CAKE",2,2,"noun"],["IS",2,3,"verb"],["WIN",2,4,"property"]],
   [["LIANA",2,2,"noun"],["IS",2,3,"verb"],["WIN",2,4,"property"]]
 ];
 for(const [text,x,y,kind] of layouts[index]) board[y][x]={type:"word",text,kind};
 // Add a few movable decoy words to make each level a small rearrangement puzzle.
 const extras=[
   [["ROCK",5,2,"noun"],["IS",5,3,"verb"],["PUSH",5,4,"property"]],
   [["WALL",5,2,"noun"],["IS",5,3,"verb"],["STOP",5,4,"property"]],
   [["BIRTHDAY",5,2,"noun"],["IS",5,3,"verb"],["YOU",5,4,"property"]]
 ];
 for(const [text,x,y,kind] of extras[index]) board[y][x]={type:"word",text,kind};
 $("levelNumber").textContent=`LEVEL 0${index+1}`;
 $("levelTitle").textContent=levels[index].title;
 $("levelCount").textContent=`${index+1} / 3`;
 $("instruction").textContent=levels[index].instruction;
 $("status").textContent="Push the word tiles. Build a valid rule to change the world.";
 render();
}
function cloneState(){return {board:board.map(row=>row.map(c=>c?{...c}:null)),player:{...player}}}
function restore(s){board=s.board.map(r=>r.map(c=>c?{...c}:null));player={...s.player};render()}
function wordsAt(x,y){return board[y][x]&&board[y][x].type==="word"}
function ruleExists(noun,verb,property){
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  if(board[y][x]?.text===noun){
   if(x+2<SIZE&&board[y][x+1]?.text===verb&&board[y][x+2]?.text===property)return true;
   if(y+2<SIZE&&board[y+1][x]?.text===verb&&board[y+2][x]?.text===property)return true;
  }
 }
 return false;
}
function activeRules(){
 const rules=[];
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  for(const [dx,dy] of [[1,0],[0,1]]){
   const a=board[y][x],b=board[y+dy]?.[x+dx],c=board[y+2*dy]?.[x+2*dx];
   if(a?.type==="word"&&b?.type==="word"&&c?.type==="word"&&b.text==="IS")rules.push([a.text,c.text]);
  }
 }
 return rules;
}
function hasRule(noun,prop){return activeRules().some(r=>r[0]===noun&&r[1]===prop)}
function move(dx,dy){
 if($("gameWrap").classList.contains("hidden")||completed)return;
 const nx=player.x+dx,ny=player.y+dy;
 if(nx<0||ny<0||nx>=SIZE||ny>=SIZE)return;
 if(board[ny][nx]?.type==="wall"){say("That wall isn't going anywhere. Try changing the rules.");return}
 history.push(cloneState());
 if(board[ny][nx]?.type==="word"){
  const chain=[];let cx=nx,cy=ny;
  while(cx>=0&&cy>=0&&cx<SIZE&&cy<SIZE&&board[cy][cx]?.type==="word"){
   chain.push([cx,cy]);cx+=dx;cy+=dy;
  }
  if(cx<0||cy<0||cx>=SIZE||cy>=SIZE||board[cy][cx]?.type==="wall"){
   history.pop();say("No room to push those words.");return;
  }
  for(let i=chain.length-1;i>=0;i--){const [x,y]=chain[i];board[y+dy][x+dx]=board[y][x];board[y][x]=null}
 }
 player={x:nx,y:ny};
 const rules=activeRules();
 const isYou=rules.some(r=>r[0]==="BABA"&&r[1]==="YOU")||rules.some(r=>r[0]==="LIANA"&&r[1]==="YOU");
 if(!isYou&&levelIndex===0){say("You moved! Build BABA IS YOU to activate the player rule.");}
 else if(!isYou&&levelIndex===2){say("Almost there — make LIANA IS YOU, then find the flag.");}
 else say("Nice move. Keep experimenting with the rules.");
 render();
 const target=levelIndex===0?"BABA":levelIndex===1?"CAKE":"LIANA";
 if(hasRule(target,"WIN")&&(levelIndex!==0) && board[player.y][player.x]?.type==="flag")winLevel();
 if(levelIndex===0&&hasRule("BABA","YOU")&&board[player.y][player.x]?.type==="flag")winLevel();
 if(levelIndex===2&&hasRule("LIANA","WIN")&&board[player.y][player.x]?.type==="flag")winLevel();
}
function say(t){$("status").textContent=t}
function render(){
 boardEl.innerHTML="";
 const rules=activeRules();
 $("status").dataset.rules=rules.map(r=>r.join(" IS ")).join(" · ");
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const cell=document.createElement("div");cell.className="cell";
  const obj=board[y][x];
  if(obj?.type==="wall")cell.classList.add("wall");
  if(obj?.type==="word"){
   const w=document.createElement("div");w.className=`word ${obj.kind}`;w.textContent=obj.text;cell.appendChild(w);
  }
  if(obj?.type==="flag"){const f=document.createElement("div");f.className="entity flag";f.textContent="⚑";cell.appendChild(f)}
  if(player.x===x&&player.y===y){const p=document.createElement("div");p.className="entity player";p.textContent="🐰";cell.appendChild(p)}
  boardEl.appendChild(cell);
 }
}
function winLevel(){
 if(completed)return;completed=true;
 if(levelIndex<2){
  say("Rule changed! Level complete. Loading the next puzzle…");
  setTimeout(()=>makeLevel(levelIndex+1),900);
 }else{
  $("gameWrap").classList.add("hidden");$("complete").classList.remove("hidden");
 }
}
function undo(){if(history.length){restore(history.pop());say("Undid your last move.")}else say("Nothing to undo yet.")}
document.addEventListener("keydown",e=>{
 const keys={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
 if(keys[e.key]){e.preventDefault();move(...keys[e.key])}
 if(e.key.toLowerCase()==="z")undo();
});
document.querySelectorAll(".move").forEach(b=>b.addEventListener("click",()=>{const d={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[b.dataset.dir];move(...d)}));
$("undoBtn").addEventListener("click",undo);
$("restartBtn").addEventListener("click",()=>{if(!$("gameWrap").classList.contains("hidden"))makeLevel(levelIndex)});
$("startBtn").addEventListener("click",()=>{$("intro").classList.add("hidden");$("gameWrap").classList.remove("hidden");makeLevel(0)});
$("playAgainBtn").addEventListener("click",()=>{$("complete").classList.add("hidden");$("gameWrap").classList.remove("hidden");makeLevel(0)});
$("soundBtn").addEventListener("click",()=>{sound=!sound;$("soundBtn").textContent=`♪ Sound: ${sound?"on":"off"}`;$("soundBtn").setAttribute("aria-pressed",String(sound));say("Sound toggle is a visual placeholder for now.")});
