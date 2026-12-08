(() => {
'use strict';
const R = window.RADAR;
if (!R) {
  document.body.innerHTML = '<main class="empty">RADAR data missing</main>';
  return;
}
const ix = Object.fromEntries(R.columns.map((name, i) => [name, i]));
const rows = R.rows.map((a) => ({
  rank: a[ix.rank], slug: a[ix.slug], name: a[ix.name], category: R.categories[a[ix.category]], chains: a[ix.chains].map((c) => R.chain_tokens[c]),
  tvl: a[ix.tvl_usd], change: a[ix.change_7d], age: a[ix.age_days], value: a[ix.implied_value_usd],
  prob: a[ix.token_probability_bps] / 100, difficulty: a[ix.farm_difficulty_score], watch: a[ix.watchlist] === 1,
  capital: a[ix.recommended_capital_usd], hold: a[ix.hold_days], multiple: a[ix.category_multiple_x10000] / 10000,
  momentum: a[ix.momentum_multiplier_x10000] / 10000, maturity: a[ix.maturity_multiplier_x10000] / 10000, distribution: a[ix.distribution_multiplier_x10000] / 10000, comps: a[ix.comparable_count], compWeight: a[ix.comp_evidence_weight_x100] / 100
}));
const bySlug = new Map(rows.map((r) => [r.slug, r]));
const state = { q: '', segment: 'all', category: 'all', chain: 'all', sort: 'value', selected: rows[0].slug };
const $ = (id) => document.getElementById(id);
const fmtInt = (n) => Math.round(n).toLocaleString('en-US');
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
function money(n, exact = false) {
  if (exact) return '$' + fmtInt(n);
  const abs = Math.abs(n);
  if (abs >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
  if (abs >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (abs >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (abs >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
  return '$' + fmtInt(n);
}
const pct = (n) => n === null || n === undefined ? '—' : (n > 0 ? '+' : '') + n.toFixed(1) + '%';
const ageFmt = (a) => a === null || a === undefined ? '—' : a >= 730 ? (a / 365).toFixed(1) + 'y' : a >= 365 ? '1y+' : a + 'd';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clsChange = (n) => n === null || n === undefined ? 'zero' : n > 0 ? 'pos' : n < 0 ? 'neg' : 'zero';
const diffLabel = (d) => d >= 75 ? 'hard' : d >= 58 ? 'demanding' : d >= 42 ? 'moderate' : 'light';
const median = (xs) => xs.length ? [...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)] : 0;

function evidence(r) {
  const out = ['NO_TOKEN_RECORDED', r.watch ? 'HOUSE_WATCHLIST' : r.tvl >= R.floor_usd ? 'ABOVE_FLOOR_OUTSIDE_WATCHLIST' : 'EARLY_BELOW_FLOOR'];
  if (r.change === null || r.change === undefined) out.push('7D_UNREPORTED');
  else if (r.change >= 5) out.push('7D_EXPANSION');
  else if (r.change <= -5) out.push('7D_CONTRACTION');
  else out.push('7D_STABLE');
  if (r.age === null || r.age === undefined) out.push('AGE_UNREPORTED');
  else if (r.age >= 730) out.push('TOKENLESS_' + Math.floor(r.age / 365) + 'Y_PLUS');
  else if (r.age >= 365) out.push('TOKENLESS_1Y_PLUS');
  else if (r.age < 180) out.push('YOUNG_RECORD');
  if (r.chains.length >= 4) out.push('MULTICHAIN_' + r.chains.length);
  out.push(r.comps >= 5 ? 'COMPS_' + r.comps : r.comps > 0 ? 'SPARSE_COMPS_' + r.comps : 'NO_EXACT_COMPS');
  return out;
}

function primaryAction(r) {
  const chain = r.chains[0] || 'the primary chain named in its app';
  const c = r.category.toLowerCase();
  if (c.includes('risk curator') || c.includes('allocator')) return `Open ${r.name}'s vault list on ${chain}, choose the deepest low-leverage vault, and deposit $${r.capital} in a stable asset without looping it.`;
  if (c.includes('rwa')) return `Complete any identity check ${r.name} requires, mint or subscribe for $${r.capital} of its yield asset on ${chain}, and keep the receipt token in the farming wallet.`;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${r.capital} of a liquid stable asset to ${r.name} on ${chain}; if borrowing is part of the product, borrow no more than 18% of the collateral value.`;
  if (c.includes('derivat') || c.includes('basis') || c.includes('options')) return `Deposit $${r.capital} as margin on ${r.name} on ${chain}, open one small hedged position, and keep leverage below 2x so the farm survives a volatile week.`;
  if (c.includes('dex') || c.includes('liquidity')) return `Swap about $25 through ${r.name} on ${chain}, then add $${r.capital} to its most liquid pool rather than a thin incentive pool.`;
  if (c.includes('yield') || c.includes('farm')) return `Deposit $${r.capital} into ${r.name}'s main vault or farm on ${chain}, choosing the strategy with the clearest underlying asset and no lock-up surprise.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake or delegate $${r.capital} through ${r.name} on ${chain}, keep the receipt liquid if the product issues one, and note the unbonding period before entering.`;
  if (c.includes('payment') || c.includes('card')) return `Fund $${r.capital} in ${r.name}'s payment or balance product on ${chain} and make one genuine transfer or spend rather than only opening an account.`;
  return `Create one real position of $${r.capital} in ${r.name} on ${chain}, using the core product rather than a peripheral quest or referral page.`;
}
function primaryCostTime(r) {
  const c = r.category.toLowerCase();
  if (c.includes('risk curator') || c.includes('allocator')) return [`$${r.capital} of capital plus about $6 network gas`, '20 minutes to compare vaults and deposit'];
  if (c.includes('rwa')) return [`$${r.capital} of capital, possible KYC time, and about $5 gas`, '30 minutes plus any compliance review'];
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return [`$${r.capital} supplied plus about $5 gas and borrow interest`, '20 minutes to supply and set the position'];
  if (c.includes('derivat') || c.includes('basis') || c.includes('options')) return [`$${r.capital} margin, funding or spread cost, and about $6 gas`, '25 minutes to set up and check liquidation terms'];
  if (c.includes('dex') || c.includes('liquidity')) return [`$${r.capital} of liquidity plus swap fees and about $7 gas`, '25 minutes including the test swap'];
  if (c.includes('yield') || c.includes('farm')) return [`$${r.capital} deposited plus about $5 gas and any performance fee`, '20 minutes to review the strategy and deposit'];
  if (c.includes('staking') || c.includes('restak')) return [`$${r.capital} staked plus about $5 gas; the opportunity cost is the lock-up`, "15 minutes to stake, plus the protocol's unbonding period"];
  if (c.includes('payment') || c.includes('card')) return [`$${r.capital} funded plus transfer fees that should stay under $8`, '20 minutes to fund and transact'];
  return [`$${r.capital} of capital plus about $5 network gas`, '20 minutes to read the app flow and transact'];
}
function secondaryAction(r) {
  const c = r.category.toLowerCase();
  if (c.includes('lend') || c.includes('cdp')) return 'Repay a small slice of the debt after one week, then re-borrow only if the rate is still favorable; this creates genuine account history without circular leverage.';
  if (c.includes('dex') || c.includes('liquidity')) return 'Withdraw and re-add a small fraction of the liquidity once, or compound the earned fees, so the wallet shows normal user behavior rather than a single dormant deposit.';
  if (c.includes('derivat') || c.includes('basis')) return 'Reduce the hedge after one week, pay funding once, and keep the remaining margin below the protocol\'s first liquidation warning band.';
  if (c.includes('rwa')) return 'If a distribution is paid, reinvest part of it or transfer the receipt once to prove control of the position; do not split it across Sybil wallets.';
  if (c.includes('curator') || c.includes('allocator')) return 'After the first epoch, compare the vault\'s net return with its benchmark and either rebalance once or leave a documented reason for staying.';
  return `Use the product once more on ${r.chains[0] || 'the primary chain'} in a way consistent with its category, keeping the amount small and the transaction history natural.`;
}
function farmPlan(r) {
  const chain = r.chains[0] || 'the primary chain named in its app';
  const alt = r.chains[1] || null;
  const weeks = Math.max(4, Math.ceil(r.hold / 7));
  const expansionStep = alt
    ? `After the first position settles, repeat a smaller $${Math.max(25, Math.round(r.capital / 4))} position on ${alt} only if the same account can be managed safely; otherwise depth on one chain is better than thin activity everywhere. Cost: the added position plus about $4 gas. Time: 15 minutes.`
    : `The snapshot names only ${chain}, so do not fragment the wallet across chains; after one week, either increase the same position by no more than 25% or leave it unchanged with the reason written down. Cost: optional added capital plus about $3 gas. Time: 10 minutes.`;
  const [primaryCost, primaryTime] = primaryCostTime(r);
  return [
    `Create a fresh wallet dedicated to ${r.name}, fund it with the native gas asset for ${chain}, and store the recovery phrase offline. Cost: about $4 of gas. Time: 10 minutes.`,
    `${primaryAction(r)} Cost: ${primaryCost}. Time: ${primaryTime}.`,
    `${secondaryAction(r)} Cost: about $3 to $8 in fees depending on the chain. Time: 15 minutes after the first week.`,
    expansionStep,
    `Make one real interaction every 7 days for ${weeks} weeks: deposit, withdraw a small slice, repay, compound, vote, or use the product's core flow. Cost: roughly $2 to $6 each week. Time: 10 minutes weekly.`,
    `Keep at least $${r.capital} in the position for ${r.hold} days, then reassess rather than leaving capital in a farm whose rewards never materialize. Cost: continued exposure to the position. Time: ${r.hold} days.`,
    `Record the wallet address, entry date, transaction hashes, chain, and position size in a farm log; before exit, verify any points or claim page only from links published inside ${r.name}'s own app. Cost: none. Time: 10 minutes.`
  ];
}

function setupControls() {
  const segments = [
    ['all', `All ${rows.length} rows`], ['core', 'House watchlist'], ['early', 'Below-floor early'],
    ['growth', '7d expansion ≥ +5%'], ['conviction', 'High conviction'], ['easy', 'Difficulty ≤ 55'],
    ['multichain', '4+ chains'], ['billion', 'Implied value ≥ $1B']
  ];
  $('segment').innerHTML = segments.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  const cats = [...new Set(rows.map((r) => r.category))].sort();
  $('category').innerHTML = '<option value="all">All categories</option>' + cats.map((c) => `<option>${esc(c)}</option>`).join('');
  const chains = [...new Set(rows.flatMap((r) => r.chains))].sort();
  $('chain').innerHTML = '<option value="all">All chains</option>' + chains.map((c) => `<option>${esc(c)}</option>`).join('');
  const sorts = [['value','Implied value'],['prob','Token probability'],['difficulty','Farm difficulty'],['tvl','TVL'],['growth','7d change'],['age','Tokenless age'],['category','Category'],['chain','Chain count'],['rank','Model rank']];
  $('sort').innerHTML = sorts.map(([v,t]) => `<option value="${v}">${t}</option>`).join('');
  $('q').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); renderBoard(); });
  for (const key of ['segment','category','chain','sort']) $(key).addEventListener('change', (e) => { state[key] = e.target.value; renderBoard(); });
  $('reset').addEventListener('click', () => {
    Object.assign(state, { q:'', segment:'all', category:'all', chain:'all', sort:'value' });
    $('q').value=''; $('segment').value='all'; $('category').value='all'; $('chain').value='all'; $('sort').value='value';
    history.replaceState(null, '', '#/board'); document.body.classList.remove('detail-focus'); renderBoard();
  });
}
function passSegment(r) {
  if (state.segment === 'core') return r.watch;
  if (state.segment === 'early') return !r.watch && r.tvl < R.floor_usd;
  if (state.segment === 'growth') return (r.change ?? -999) >= 5;
  if (state.segment === 'conviction') return r.prob >= 62 && r.value >= 100_000_000;
  if (state.segment === 'easy') return r.difficulty <= 55;
  if (state.segment === 'multichain') return r.chains.length >= 4;
  if (state.segment === 'billion') return r.value >= 1_000_000_000;
  return true;
}
function filteredRows() {
  let out = rows.filter(passSegment);
  if (state.category !== 'all') out = out.filter((r) => r.category === state.category);
  if (state.chain !== 'all') out = out.filter((r) => r.chains.includes(state.chain));
  if (state.q) out = out.filter((r) => [r.slug,r.name,r.category,r.chains.join(' ')].join(' ').toLowerCase().includes(state.q));
  const sorters = {
    value: (a,b) => b.value-a.value || a.rank-b.rank,
    prob: (a,b) => b.prob-a.prob || a.rank-b.rank,
    difficulty: (a,b) => a.difficulty-b.difficulty || a.rank-b.rank,
    tvl: (a,b) => b.tvl-a.tvl || a.rank-b.rank,
    growth: (a,b) => (b.change ?? -999)-(a.change ?? -999) || a.rank-b.rank,
    age: (a,b) => (b.age ?? -1)-(a.age ?? -1) || a.rank-b.rank,
    category: (a,b) => a.category.localeCompare(b.category) || a.rank-b.rank,
    chain: (a,b) => b.chains.length-a.chains.length || a.rank-b.rank,
    rank: (a,b) => a.rank-b.rank
  };
  return out.sort(sorters[state.sort] || sorters.value);
}
function headerCell(key, label) {
  const active = state.sort === key ? ' data-active="1"' : '';
  return `<th data-sort="${key}"${active}>${label}</th>`;
}
function renderHead() {
  $('thead').innerHTML = `<tr>
    ${headerCell('rank','#')}${headerCell('rank','Protocol / evidence')}${headerCell('category','Category')}${headerCell('chain','Chains')}
    ${headerCell('tvl','TVL')}${headerCell('growth','7d')}${headerCell('age','Age')}${headerCell('prob','Token prob')}${headerCell('difficulty','Farm diff')}${headerCell('value','Implied value')}
  </tr>`;
  $('thead').querySelectorAll('th[data-sort]').forEach((th) => th.addEventListener('click', () => {
    state.sort = th.dataset.sort;
    $('sort').value = state.sort;
    renderBoard();
  }));
}
function rowHtml(r) {
  const scope = r.watch ? 'wl-core' : r.tvl >= R.floor_usd ? 'floor+' : 'early';
  const comp = `${r.comps}cmp`;
  const rowEvidence = `${scope} · ${comp} · ${r.chains.length}ch · ${ageFmt(r.age)}`;
  return `<tr data-slug="${esc(r.slug)}" class="${r.slug===state.selected?'selected':''}">
    <td class="rank">${r.rank}</td>
    <td class="protocol-cell"><span class="protocol-name">${esc(r.name)}</span>${r.watch?'<span class="pill watch">WL</span>':''}<span class="protocol-slug">${esc(r.slug)} · ${esc(rowEvidence)}</span></td>
    <td class="cat-cell">${esc(r.category)}</td>
    <td class="chain-cell" title="${esc(r.chains.join(', '))}">${esc(r.chains.slice(0,2).join(' + '))}${r.chains.length>2?' +'+(r.chains.length-2):''}</td>
    <td class="num">${money(r.tvl)}</td>
    <td class="num ${clsChange(r.change)}">${pct(r.change)}</td>
    <td class="num">${ageFmt(r.age)}</td>
    <td><span class="meter"><i style="width:${clamp(r.prob,0,100)}%"></i></span><span>${r.prob.toFixed(0)}%</span></td>
    <td><span class="meter diff"><i style="width:${clamp(r.difficulty,0,100)}%"></i></span><span>${r.difficulty}</span></td>
    <td class="num value-cell">${money(r.value)}</td>
  </tr>`;
}
function renderBoard() {
  renderHead();
  const list = filteredRows();
  $('tbody').innerHTML = list.length ? list.map(rowHtml).join('') : `<tr><td colspan="10" class="empty">No rows pass this filter.</td></tr>`;
  $('resultCount').textContent = `${list.length}/${rows.length} rows`;
  const agg = list.reduce((s,r)=>s+r.value,0);
  const activeBits = [
    $('segment').selectedOptions[0]?.textContent || 'All rows',
    state.category === 'all' ? null : state.category,
    state.chain === 'all' ? null : state.chain,
    state.q ? `search “${state.q}”` : null
  ].filter(Boolean).join(' · ');
  $('filterBrief').innerHTML = `<span><b>${list.length}</b> rows in view</span><span>aggregate implied <b>${money(agg)}</b></span><span>median token probability <b>${median(list.map(r=>r.prob)).toFixed(0)}%</b></span><span>median difficulty <b>${median(list.map(r=>r.difficulty)).toFixed(0)}/100</b></span><span class="spacer">${esc(activeBits)}</span>`;
  $('tbody').querySelectorAll('tr[data-slug]').forEach((tr) => tr.addEventListener('click', () => {
    state.selected = tr.dataset.slug;
    location.hash = '#/detail/' + state.selected;
  }));
  renderInspector();
}
function riskNote(r) {
  const c = r.category.toLowerCase();
  if (c.includes('risk curator') || c.includes('allocator')) return 'Primary risk is curator selection and vault smart-contract failure; size the position so a total loss does not exceed the expected airdrop value.';
  if (c.includes('rwa')) return 'Primary risk is issuer, redemption and compliance friction; verify the exact share class can be transferred or redeemed before scaling beyond the test position.';
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'Primary risk is liquidation and oracle failure; keep borrow utilization low enough that a 20% collateral drawdown does not force a sale.';
  if (c.includes('derivat') || c.includes('basis') || c.includes('options')) return 'Primary risk is funding drift and liquidation; the hedge exists to create usage history, not directional profit.';
  if (c.includes('dex') || c.includes('liquidity')) return 'Primary risk is impermanent loss and pool migration; prefer the deepest pair even when its displayed incentive rate is lower.';
  if (c.includes('yield') || c.includes('farm')) return 'Primary risk is strategy leverage hidden inside the vault; read the underlying positions rather than trusting the headline APY.';
  if (c.includes('staking') || c.includes('restak')) return 'Primary risk is lock-up and slashing; the unbonding period decides whether the position can be exited before any claim window.';
  if (c.includes('payment') || c.includes('card')) return 'Primary risk is operational custody and channel liquidity; use a small genuine balance rather than circular transfers.';
  return 'Primary risk is contract execution and governance change; keep the position small enough to unwind within one week.';
}
function stepMarkup(step, index) {
  const costAt = step.indexOf(' Cost: ');
  const timeAt = costAt >= 0 ? step.indexOf(' Time: ', costAt) : -1;
  const action = costAt >= 0 ? step.slice(0, costAt) : step;
  const cost = costAt >= 0 ? step.slice(costAt + 7, timeAt >= 0 ? timeAt : step.length).replace(/\.$/, '') : '';
  const time = timeAt >= 0 ? step.slice(timeAt + 7).replace(/\.$/, '') : '';
  return `<li><b>${String(index + 1).padStart(2, '0')}</b><span>${esc(action)}${cost ? `<em>${esc(cost)} · ${esc(time)}</em>` : ''}</span></li>`;
}
function renderInspector() {
  const r = bySlug.get(state.selected) || rows[0];
  const flags = evidence(r);
  const plan = farmPlan(r);
  const exact = money(r.value, true);
  const catCohort = rows.filter((x) => x.category === r.category).sort((a,b)=>b.value-a.value || a.rank-b.rank);
  const catRank = catCohort.findIndex((x) => x.slug === r.slug) + 1;
  const percentile = (r.rank / rows.length) * 100;
  $('inspector').innerHTML = `
    <div class="inspect-head">
      <div class="inspect-topline"><span class="rank-chip">RANK ${r.rank}</span><span class="status-chip">${r.watch?'house watchlist':'early radar'}</span><span class="status-chip">${esc(diffLabel(r.difficulty))} farm</span></div>
      <h2 class="inspect-title">${esc(r.name)}</h2>
      <div class="inspect-slug">${esc(r.slug)} · ${esc(r.category)}</div>
      <div class="context-line">top ${percentile < 1 ? '1' : percentile.toFixed(0)}% of board · category rank ${catRank}/${catCohort.length} · ${r.chains.length} chain${r.chains.length === 1 ? '' : 's'}</div>
      <div class="inspect-value"><strong>${exact}</strong><span>implied token value<br>if today\'s record persists</span></div>
    </div>
    <div class="inspect-body">
      <div class="metric-grid">
        <div class="mini-metric"><span>TVL</span><strong>${money(r.tvl)}</strong></div>
        <div class="mini-metric"><span>7d change</span><strong class="${clsChange(r.change)}">${pct(r.change)}</strong></div>
        <div class="mini-metric"><span>tokenless age</span><strong>${ageFmt(r.age)}</strong></div>
        <div class="mini-metric"><span>suggested position</span><strong>$${r.capital}</strong></div>
        <div class="mini-metric"><span>minimum hold</span><strong>${r.hold}d</strong></div>
        <div class="mini-metric"><span>comparable evidence</span><strong>${r.compWeight.toFixed(1)}</strong></div>
      </div>
      <div class="bars">
        <div class="bar-row"><span>token prob</span><div class="bar-track"><i style="width:${r.prob}%"></i></div><b>${r.prob.toFixed(0)}%</b></div>
        <div class="bar-row"><span>farm difficulty</span><div class="bar-track diff"><i style="width:${r.difficulty}%"></i></div><b>${r.difficulty}/100</b></div>
      </div>
      <div class="detail-split">
        <div class="detail-left">
          <div class="risk-note"><b>Risk posture</b>${esc(riskNote(r))}</div>
          <div class="section-label">Evidence flags</div><div class="flags">${flags.map((f)=>`<span class="flag">${esc(f)}</span>`).join('')}</div>
          <div class="section-label">Value ledger</div><div class="ledger">
            <div><span>TVL base</span><b>${money(r.tvl,true)}</b></div>
            <div><span>cat mult · ${r.comps}c · w${r.compWeight.toFixed(2)}</span><b>× ${r.multiple.toFixed(4)}</b></div>
            <div><span>7d momentum</span><b>× ${r.momentum.toFixed(4)}</b></div>
            <div><span>tokenless maturity</span><b>× ${r.maturity.toFixed(4)}</b></div>
            <div><span>chain distribution</span><b>× ${r.distribution.toFixed(4)}</b></div>
            <div><span>watchlist integrity</span><b>× ${r.watch?'1.0400':'1.0000'}</b></div>
          </div>
          <div class="section-label">Chains</div><div class="chain-list">${r.chains.map((c)=>`<span>${esc(c)}</span>`).join('')||'<span>unreported</span>'}</div>
        </div>
        <div class="detail-right">
          <div class="section-label">Concrete farm route · $${r.capital} suggested position</div>
          <ol class="steps compact">${plan.map(stepMarkup).join('')}</ol>
        </div>
      </div>
    </div>`;
}
function renderKpis() {
  const total = rows.reduce((s,r)=>s+r.value,0);
  const medProb = rows.map(r=>r.prob).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
  const hard = rows.filter(r=>r.difficulty>=75).length;
  const billion = rows.filter(r=>r.value>=1e9).length;
  const kpis = [
    ['Ranked board', rows.length, `${rows.length - R.totals.watchlist_covered} outside watchlist`],
    ['Watchlist audit', `${R.totals.watchlist_covered}/${R.watchlist_size}`, 'house floor covered'],
    ['Total implied', money(total), 'sum of ranked claims', true],
    ['Median token probability', medProb.toFixed(0)+'%', 'planning prior, not timing'],
    ['$1B+ implied cohort', billion, 'large-cap launch surface'],
    ['Hard farm routes', hard, 'difficulty score ≥ 75']
  ];
  $('kpis').innerHTML = kpis.map(([l,v,s,a])=>`<div class="kpi${a?' accent':''}"><div class="label">${l}</div><div class="value">${v}</div><div class="sub">${s}</div></div>`).join('');
}
function renderMethodology() {
  $('methodology').innerHTML = `<div class="method-formula">implied = tvl_usd × category_multiple × momentum × maturity × distribution × watchlist<br>
category_multiple = (weighted median tokenized mcap/TVL × evidence_weight + global median × 6) / (evidence_weight + 6), clamped 0.045–0.95<br>
evidence_weight = 0.5 + log10(comparable TVL / $5M), clamped to +2; small or thin comparables therefore move the multiple less than deep markets.<br>
momentum uses reported 7d TVL change clamped −30% to +45%; maturity rises with days tracked without a token; distribution rewards up to six chains.<br>
token probability is a separate planning prior: 15 + 24×category tokenization rate + 24×log TVL score + 17×age curve + 8×momentum + 6×chain reach + 6×watchlist, capped 7–94%. Difficulty combines suggested capital, chain count, category operating complexity, and crowding.</div>
<table class="comp-table"><thead><tr><th>Category</th><th>comps</th><th>evidence wt</th><th>raw median</th><th>shrunk ×</th></tr></thead><tbody>
${R.comps.slice(0,12).map((c)=>`<tr><td>${esc(c[0])}</td><td>${c[1]}</td><td>${Number(c[2]).toFixed(2)}</td><td>${Number(c[3]).toFixed(4)}</td><td>${Number(c[4]).toFixed(4)}</td></tr>`).join('')}
</tbody></table>`;
}
function renderCoverage() {
  const core = rows.filter(r=>r.watch);
  const early = rows.filter(r=>!r.watch && r.tvl < R.floor_usd).length;
  $('coverage').innerHTML = `<div class="coverage-line"><span>House watchlist rows covered</span><b>${core.length}/${R.watchlist_size}</b></div>
<div class="coverage-line"><span>Early rows below $50M floor</span><b>${early}</b></div>
<div class="coverage-line"><span>Tokenless protocols in snapshot</span><b>${R.tokenless_universe}</b></div>
<p class="note">The board treats the watchlist as a floor, not a ceiling. Rows outside it are still pre-token records; wrapped, staked, versioned, bridge, and exchange-custody products are excluded by deterministic structural rules rather than by name.</p>
${core.slice(0,12).map(r=>`<div class="coverage-line"><span>${esc(r.slug)}</span><b>#${r.rank}</b></div>`).join('')}`;
}
function renderLive() {
  $('liveRef').innerHTML = `<p class="note">Already-tokenized protocols are never ranked as opportunities. They only supply the market-cap/TVL evidence used to shrink category multiples.</p>` + R.live.slice(0,12).map((x,i)=>`<div class="live-row"><span>${i+1}</span><b>${esc(x[1])}</b><span>${money(x[3])}</span><span>${Number(x[5]).toFixed(2)}×</span></div>`).join('');
}
function applyHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  document.body.classList.toggle('detail-focus', parts[0] === 'detail');
  if (parts[0] === 'detail' && parts[1] && bySlug.has(decodeURIComponent(parts[1]))) {
    state.selected = decodeURIComponent(parts[1]);
    renderBoard();
  } else if (parts[0] === 'filter' && parts[1]) {
    const wanted = parts[1] === 'watchlist' ? 'core' : parts[1];
    if ([...$('segment').options].some((o)=>o.value===wanted)) {
      state.segment = wanted; $('segment').value = wanted; renderBoard();
    }
  }
}
function boot() {
  $('asof').textContent = R.as_of;
  $('sourceLine').textContent = R.source.replace(/^DefiLlama\s*/, 'DefiLlama · ');
  $('subtitle').textContent = `${R.board_size} pre-token protocols · ${R.watchlist_size}/40 watchlist covered · deterministic from ${R.as_of}`;
  setupControls(); renderKpis(); renderMethodology(); renderCoverage(); renderLive(); renderBoard(); applyHash();
  window.addEventListener('hashchange', applyHash);
}
boot();
})();
