const $ = (id) => document.getElementById(id);

// Inputs
const totalEl = $("total"), peopleEl = $("people"), tipEl = $("tip"),
      roundingEl = $("rounding"), notesEl = $("notes"), tipIncludedEl = $("tipIncluded");

// Resultados
const out = $("out"), totalWithTipEl = $("totalWithTip"), tipAmountEl = $("tipAmount"),
      perPersonEl = $("perPerson"), perPersonExtraEl = $("perPersonExtra"),
      peopleListEl = $("peopleList"), peopleCountEl = $("peopleCount"),
      totalLabelEl = $("totalLabel");

// Botões
const copyBtn = $("copyBtn"), resetBtn = $("resetBtn");

// LocalStorage
const STORE = "price-splitter:last";

// Formata centavos -> R$ X,XX
const fmt = (cents) => {
  const neg = cents < 0; cents = Math.abs(cents);
  return `${neg?'- ':''}R$ ${Math.floor(cents/100)},${String(cents%100).padStart(2,"0")}`;
};

// Anima número
const animateNumber = (el, start, end, ms=600) => {
  const t0 = performance.now(), d = end - start;
  const step = (t) => {
    const k = Math.min(1, (t - t0)/ms);
    const eased = 0.5 - 0.5 * Math.cos(Math.PI*k);
    el.textContent = fmt(Math.round(start + d*eased));
    if(k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

// Salva/Carrega
const save = (obj) => localStorage.setItem(STORE, JSON.stringify(obj));
const load = () => { try { return JSON.parse(localStorage.getItem(STORE)||"null") } catch { return null } };

// Pré-carrega
(function(){
  const last = load(); if(!last) return;
  totalEl.value = last.total ?? "";
  peopleEl.value = last.people ?? 2;
  tipEl.value = last.tip ?? 10;
  roundingEl.value = last.rounding ?? "no";
  notesEl.value = last.notes ?? "";
  tipIncludedEl.checked = !!last.tipIncluded;
  if(last.result) render(last.result, false);
})();

// Cálculo (centavos)
function calculate(){
  const raw = (totalEl.value||"").trim().replace(",",".");
  const totalFloat = parseFloat(raw);
  const people = Math.max(1, parseInt(peopleEl.value)||1);
  const tipPct  = Math.max(0, Math.min(100, parseFloat(tipEl.value)||0));
  const rounding = roundingEl.value;
  const tipIncluded = tipIncludedEl.checked;

  if(isNaN(totalFloat) || totalFloat < 0){
    alert("Digite um valor válido."); return null;
  }

  const total = Math.round(totalFloat * 100);
  let tip, totalWithTip;

  if(tipIncluded){
    // Se a gorjeta já está incluída:
    // total = base * (1 + p)  => tip = total * p / (1 + p)
    tip = Math.round(total * (tipPct / (100 + tipPct)));
    totalWithTip = total; // já vem com gorjeta
  } else {
    // Soma gorjeta ao total
    tip = Math.round(total * (tipPct/100));
    totalWithTip = total + tip;
  }

  // Divisão
  let base = Math.floor(totalWithTip / people);
  let remainder = totalWithTip - base*people;
  const persons = new Array(people).fill(base);

  if(rounding === "no"){
    for(let i=0;i<remainder;i++) persons[i] += 1;
  } else if(rounding === "up"){
    base = Math.ceil(totalWithTip / people);
    persons.fill(base);
    let excess = base*people - totalWithTip;
    for(let i=people-1;i>=0 && excess>0;i--){ persons[i]-=1; excess--; }
  } else {
    for(let i=0;i<remainder;i++) persons[i] += 1;
  }

  const sum = persons.reduce((a,b)=>a+b,0);
  if(sum !== totalWithTip) persons[0] += (totalWithTip - sum);

  return { people, tipPct, total, tip, totalWithTip, persons, perRef: persons[0], tipIncluded };
}

// Render
function render(res, animate=true){
  out.hidden = false;
  peopleListEl.innerHTML = "";
  peopleCountEl.textContent = `${res.people} pessoa(s)`;

  // Label dinâmico do total
  totalLabelEl.textContent = res.tipIncluded ? "Total informado (já com gorjeta)" : "Total com gorjeta";

  if(animate){
    animateNumber(totalWithTipEl, 0, res.totalWithTip, 650);
    animateNumber(perPersonEl, 0, res.perRef, 650);
    animateNumber(tipAmountEl, 0, res.tip, 650);
  } else {
    totalWithTipEl.textContent = fmt(res.totalWithTip);
    perPersonEl.textContent = fmt(res.perRef);
    tipAmountEl.textContent = `Gorjeta: ${fmt(res.tip)}`;
  }

  const allEqual = res.persons.every(v => v === res.persons[0]);
  perPersonExtraEl.textContent = allEqual ? "" : "Alguns pagarão 1 centavo a mais/menos.";

  res.persons.forEach((cents,i)=>{
    const item = document.createElement("div");
    item.className = "person";
    item.innerHTML = `<p>Pessoa ${i+1}</p><div class="money">${fmt(cents)}</div>`;
    peopleListEl.appendChild(item);
  });

  save({
    total: totalEl.value,
    people: peopleEl.value,
    tip: tipEl.value,
    rounding: roundingEl.value,
    notes: notesEl.value,
    tipIncluded: res.tipIncluded,
    result: res
  });

  // rola até o resultado
  out.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Eventos
document.getElementById("splitForm").addEventListener("submit", (e)=>{
  e.preventDefault();
  const res = calculate();
  if(res) render(res, true);
});

resetBtn.addEventListener("click", ()=>{
  totalEl.value=""; peopleEl.value=2; tipEl.value=10; roundingEl.value="no"; notesEl.value="";
  $("tipIncluded").checked = false;
  out.hidden = true; localStorage.removeItem(STORE);
});

copyBtn.addEventListener("click", ()=>{
  const data = load(); if(!data || !data.result){ alert("Calcule algo antes."); return; }
  const r = data.result;
  const totalLine = r.tipIncluded ? "Total (informado, com gorjeta): " : "Total (com gorjeta): ";
  let text = `${totalLine}${fmt(r.totalWithTip)}\nGorjeta (${r.tipPct}%): ${fmt(r.tip)}\n\nPor pessoa:\n`;
  r.persons.forEach((c,i)=> text += `Pessoa ${i+1}: ${fmt(c)}\n`);
  if(notesEl.value) text += `\nObs: ${notesEl.value}`;
  navigator.clipboard?.writeText(text).then(()=>alert("Copiado!"));
});

// Enter no campo total já calcula
totalEl.addEventListener("keydown", (e)=>{
  if(e.key === "Enter"){ e.preventDefault(); document.querySelector(".btn").click(); }
});
