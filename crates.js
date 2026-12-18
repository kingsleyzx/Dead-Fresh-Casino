/* Dead Fresh Carlton: the Casino Shop. Lucky Crates (game skins), Charm Crates
   (per-game boosts), luck potions, the skin locker and the horizontal roll.
   Everything is bought with play chips; nothing here costs or pays real money.
   The main script reads skins through window.SHOP.sk(game) and lets charms adjust
   payouts through window.SHOP.charm(...). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const D = () => window.DFC;

  /* ================= odds (placeholders until the owner sets them) ================= */
  const RAR = [
    { n: 'Common', c: '#b9d3c6', w: 54.49 },
    { n: 'Uncommon', c: '#3dffa2', w: 25 },
    { n: 'Rare', c: '#4db8ff', w: 12 },
    { n: 'Epic', c: '#c77dff', w: 6 },
    { n: 'Legendary', c: '#ffd84d', w: 2 },
    { n: 'Mythic', c: '#ff3b5c', w: .5 },
    { n: 'Secret', c: '#c6f42d', w: .01 }
  ];
  const MYTHIC = 5, SECRET = 6;
  const CRATE_PCT = .01, CHARM_PCT = .05, WPN_PCT = .03, CRATE_MIN = 10000, WPN_MIN = 25000, DUPE_BACK = .5;
  const PCT = { skin: CRATE_PCT, charm: CHARM_PCT, weapon: WPN_PCT }, MIN = { skin: CRATE_MIN, charm: CRATE_MIN, weapon: WPN_MIN };
  const CNAME = { skin: 'Lucky Crate', charm: 'Charm Crate', weapon: 'Weapon Crate' };
  /* ================= titles: earned in games, shown next to your name ================= */
  const TT = [
    { id: 'rocket', n: 'Rocket Man', c: '#ff7a1a', d: 'Cash out Crash at 50× or higher' },
    { id: 'mines', n: 'Minesweeper', c: '#ff4d4d', d: 'Clear 10 tiles in one Mines round' },
    { id: 'plinko', n: 'Plinko Prophet', c: '#a46bff', d: 'Land a Plinko ball in an edge slot' },
    { id: 'road', n: 'Road Runner', c: '#ffd84d', d: 'Cross every lane in Chicken Dash on Hard or Daredevil' },
    { id: 'shark', n: 'Pool Shark', c: '#3dffa2', d: 'Win 10 Pool matches against players', need: 10 },
    { id: 'ice', n: 'Ice Cold', c: '#8fe3ff', d: 'Win 10 Table Hockey matches', need: 10 },
    { id: 'gm', n: 'Grandmaster', c: '#ffd84d', d: 'Beat the Hard chess bot' },
    { id: 'ace', n: 'Hole in One', c: '#c6f42d', d: 'Ace a hole in mini golf' },
    { id: 'party', n: 'Party Animal', c: '#ff5ec4', d: 'Win 25 party games', need: 25 },
    { id: 'chosen', n: 'The Chosen One', c: '#c6f42d', d: 'Pull a Secret skin' },
    { id: 'void', n: 'Void Walker', c: '#a46bff', d: 'Get a Secret weapon' },
    { id: 'goat', n: "History's Greatest Gambler", c: '#ffd84d', d: 'Make 100,000,000 chips profit across Crash, Plinko, Mines and Wheel' },
    { id: 'loser', n: "History's Greatest Loser", c: '#ff3b3b', d: 'Lose 100,000,000 chips' }
  ];
  const TTID = Object.fromEntries(TT.map(t => [t.id, t]));
  const TTI = {"rocket": "<path d=\"M12 2.5c3.2 2.1 5 6 5 9.8l-2.2 4.2H9.2L7 12.3C7 8.5 8.8 4.6 12 2.5z\" fill=\"currentColor\" fill-opacity=\".25\"/><circle cx=\"12\" cy=\"9.5\" r=\"2\"/><path d=\"M9.2 16.5 7 19.5M14.8 16.5l2.2 3M12 17v4.5\"/>", "mines": "<circle cx=\"10.5\" cy=\"14\" r=\"6.5\" fill=\"currentColor\" fill-opacity=\".3\"/><path d=\"M15 9.5l2.5-2.5\"/><path d=\"M19 3.5v2M21.5 6h-2M20.3 4.2l-1.2 1.2\"/><circle cx=\"8.3\" cy=\"11.8\" r=\"1.4\" fill=\"currentColor\"/>", "plinko": "<circle cx=\"12\" cy=\"5\" r=\"1.6\" fill=\"currentColor\"/><circle cx=\"8\" cy=\"10\" r=\"1.6\" fill=\"currentColor\"/><circle cx=\"16\" cy=\"10\" r=\"1.6\" fill=\"currentColor\"/><circle cx=\"4.5\" cy=\"15\" r=\"1.6\" fill=\"currentColor\"/><circle cx=\"12\" cy=\"15\" r=\"1.6\" fill=\"currentColor\"/><circle cx=\"19.5\" cy=\"15\" r=\"1.6\" fill=\"currentColor\"/><path d=\"M3 20.5h18\"/>", "road": "<path d=\"M7 21 10 3M17 21 14 3\"/><path d=\"M12 5v2.5M12 11v2.5M12 17v2.5\"/>", "shark": "<path d=\"M3 17c4.5 0 7.5-3 9.5-12 1.6 6.4 4.4 10.3 8.5 12\" fill=\"currentColor\" fill-opacity=\".3\"/><path d=\"M2 20.5c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5\"/>", "ice": "<path d=\"M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7\"/><path d=\"M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5\"/>", "gm": "<path d=\"M5 19h14l-1.5-9-3.5 4-2-6-2 6-3.5-4z\" fill=\"currentColor\" fill-opacity=\".3\"/><path d=\"M4 21.5h16\"/><circle cx=\"12\" cy=\"5\" r=\"1.3\" fill=\"currentColor\"/>", "ace": "<path d=\"M8 20V3l9 3.8L8 10.6\"/><ellipse cx=\"9.5\" cy=\"20.2\" rx=\"6\" ry=\"1.6\"/>", "party": "<path d=\"M3 21l5-13 8 8z\" fill=\"currentColor\" fill-opacity=\".3\"/><path d=\"M14 4.5v.01M19.5 9.5v.01M18 3l-1 2.5M21 6l-2.5 1M13 9c1.5-1 2.5-2.5 2.5-4.5\"/>", "chosen": "<path d=\"M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z\"/><circle cx=\"12\" cy=\"12\" r=\"3.2\" fill=\"currentColor\"/>", "void": "<path d=\"M14.5 2 8 11.5h5L9.5 22 18 9.5h-5.2z\" fill=\"currentColor\" fill-opacity=\".3\"/>", "goat": "<path d=\"M3.5 18h17l-1-10-4.5 4.5L12 5l-3 7.5L4.5 8z\" fill=\"currentColor\" fill-opacity=\".35\"/><path d=\"M3.5 21h17\"/><circle cx=\"12\" cy=\"13.8\" r=\"1.3\" fill=\"currentColor\"/>", "loser": "<path d=\"M3 4.5 9 11l4-3.5 8 10\"/><path d=\"M21 12.5v5h-5\"/><path d=\"M3 21h18\"/>"};
  const ttBadge = (id, big) => { const t = TTID[id]; return t ? `<span class="ttl tt-${id}${big ? ' big' : ''}"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TTI[id]}</svg></i><b>${t.n}</b></span>` : ''; };

  /* charm strength by rarity: up = extra on winnings, cut = share of a loss handed back */
  const CHARM = [{ up: .10, cut: .05 }, { up: .25, cut: .08 }, { up: .45, cut: .12 }, { up: .70, cut: .16 }, { up: 1.00, cut: .20 }, { up: 1.50, cut: .25 }, { up: 2.50, cut: .35 }];
  const CHARM_PLAYS = 10;
  const POTS = [
    { lv: 1, n: 'Luck Potion', boost: .5, pct: .2, c: '#3dffa2' },
    { lv: 2, n: 'Greater Luck Potion', boost: 1, pct: .4, c: '#c77dff' },
    { lv: 3, n: 'Supreme Luck Potion', boost: 2, pct: .8, c: '#ff4dd8', rb: 1 }
  ];
  const POT_ROLLS = 100;
  /* game passes: bought once with play chips, then switched on or off */
  const GPS = [{ id: 'skip', n: 'Auto Skip', cost: 150000, d: 'Crates open instantly. No reel spin, straight to what you won. Turn it on or off whenever you like.' }];
  /* profile styles: bought once, then equipped on your profile */
  const PSTY = [
    { id: 'blue', n: 'Cool Blue', cost: 100000, c: '#29d3ff', d: 'Electric blue cover with an icy glow.' },
    { id: 'chrome', n: 'Chrome', cost: 250000, c: '#dfe4ea', d: 'Polished chrome with a moving shine.' },
    { id: 'sweet', n: 'Sweet Pink', cost: 1000000, c: '#f49ac4', d: 'Pastel pink stripes, floating hearts and an anime cover.' },
    { id: 'gold', n: 'Gold', cost: 500000, c: '#ffd84d', d: 'Solid gold with sparkles. The flex.' }
  ];
  const PSID = {}; PSTY.forEach(x => { PSID[x.id] = x; });
  /* weapons: one equipped at a time. Each gives a small passive across the casino
     (crates, potions, charms, refills; never game odds) and plays a finisher when
     you win a party game. f is the finisher: slash, smash or shot. */
  const WPN = [
    { id: 'club', s: '1,100 chip refills', r: 0, n: 'Wooden Club', t: 'club', f: 'smash', c: '#c98a4b', b: { refill: 1100 }, d: 'Auto refill and Refill give 1,100 chips instead of 1,000' },
    { id: 'dagger', s: 'Lucky Crates 5% off', r: 0, n: 'Iron Dagger', t: 'dagger', f: 'slash', c: '#b9c4cc', b: { skin: .05 }, d: 'Lucky Crates cost 5% less' },
    { id: 'knuckles', s: '2% of losses back', r: 0, n: 'Brass Knuckles', t: 'knuckles', f: 'smash', c: '#d9a92c', b: { back: .02 }, d: 'Get 2% of every lost bet back' },
    { id: 'kunai', s: 'Weapon Crates 3% off', r: 0, n: 'Shadow Kunai', t: 'kunai', f: 'shot', c: '#9aa3ad', b: { wcheap: .03 }, d: 'Weapon Crates cost 3% less' },
    { id: 'sabre', s: 'Lucky Crates 10% off', r: 1, n: 'Steel Sabre', t: 'sabre', f: 'slash', c: '#d8e6f0', b: { skin: .1 }, d: 'Lucky Crates cost 10% less' },
    { id: 'xbow', s: 'Potions +10 openings', r: 1, n: 'Crossbow', t: 'xbow', f: 'shot', c: '#9be7c4', b: { pot: 10 }, d: 'Luck potions last 110 openings instead of 100' },
    { id: 'mace', s: '3% refund on losses', r: 1, n: 'Spiked Mace', t: 'mace', f: 'smash', c: '#8c9aa3', b: { refund: .03 }, d: '3% chance a losing bet is refunded in full' },
    { id: 'rapier', s: '+2% on winnings', r: 1, n: 'Silver Rapier', t: 'rapier', f: 'slash', c: '#e6ebf0', b: { boost: .02 }, d: 'Every win pays 2% more' },
    { id: 'spear', s: '+5% crate luck', r: 2, n: 'Frost Spear', t: 'spear', f: 'shot', c: '#7fe3ff', b: { luck: .05 }, d: '+5% luck on every crate you open' },
    { id: 'revolver', s: 'Dupes pay 20% more', r: 2, n: 'Chrome Revolver', t: 'gun', f: 'shot', c: '#e6ebf0', b: { dupe: 1.2 }, d: 'Duplicate skins and weapons pay 20% more chips' },
    { id: 'trident', s: '5% free crate openings', r: 2, n: 'Tide Trident', t: 'trident', f: 'shot', c: '#29d3ff', b: { free: .05 }, d: '5% chance a crate you open is not used up' },
    { id: 'chakram', s: '+6% on versus wins', r: 2, n: 'Ember Chakram', t: 'chakram', f: 'slash', c: '#ff9f43', b: { pvp: .06 }, d: 'Win 6% more in head-to-head matches and party pots' },
    { id: 'hammer', s: 'Charms +5 plays', r: 3, n: 'Thunder Hammer', t: 'hammer', f: 'smash', c: '#c77dff', b: { chp: 5 }, d: 'Charms last 15 plays instead of 10' },
    { id: 'halberd', s: '+8% luck · Weapon Crates 8% off', r: 3, n: 'Royal Halberd', t: 'halberd', f: 'slash', c: '#4db8ff', b: { luck: .08, wcheap: .08 }, d: '+8% crate luck and Weapon Crates cost 8% less' },
    { id: 'flail', s: '+12% on 5× wins', r: 3, n: 'Storm Flail', t: 'flail', f: 'smash', c: '#7fe3ff', b: { bigw: .12 }, d: 'Wins of 5× or more pay an extra 12%' },
    { id: 'scythe', s: '+20% luck · crates 15% off · ×1.05 chips', r: 4, n: 'Golden Scythe', t: 'scythe', f: 'slash', c: '#ffd84d', b: { luck: .2, cheap: .15, boost: .05 }, d: '+20% crate luck, every crate 15% cheaper, and every win pays ×1.05' },
    { id: 'bow', s: '+15% luck · 6% refund on losses', r: 4, n: 'Sunfire Longbow', t: 'bow', f: 'shot', c: '#ffb020', b: { luck: .15, refund: .06 }, d: '+15% crate luck and a 6% chance a losing bet is refunded' },
    { id: 'claymore', s: '+8% winnings · charms +4 plays', r: 4, n: 'Crown Claymore', t: 'claymore', f: 'slash', c: '#ffd84d', b: { boost: .08, chp: 4 }, d: 'Every win pays 8% more and charms last 4 extra plays' },
    { id: 'axe', s: '+30% luck · 2,000 refills', r: 5, n: 'Hellfire Axe', t: 'axe', f: 'smash', c: '#ff3b2e', b: { luck: .3, refill: 2000 }, d: '+30% crate luck and refills give 2,000 chips' },
    { id: 'staff', s: '+25% luck · 10% of losses back', r: 5, n: 'Bloodmoon Scepter', t: 'staff', f: 'shot', c: '#ff2e4d', b: { luck: .25, back: .1, refill: 1500 }, d: '+25% crate luck, 10% of every lost bet back, refills give 1,500 chips' },
    { id: 'katana', s: '+50% luck · crates 25% off · void tax', r: 6, n: 'Void Katana', t: 'katana', f: 'void', c: '#c6f42d', b: { luck: .5, cheap: .25, tax: .2 }, d: '+50% crate luck, every crate 25% cheaper, and when you beat someone there is a 20% chance they lose 50% more' }
  ];
  const WPID = {}; WPN.forEach(w => { WPID[w.id] = w; });
  const AVE = ['⛳', '🏌️', '👑', '💎', '🔥', '🍀', '🎲', '🦅', '🐐', '🌙', '⚡', '🎱'];
  const AVBG = ['#1d5c3c', '#0f3a24', '#5a3d06', '#1f3f7a', '#6a1020', '#145a32', '#3a2a6a', '#4a3a20', '#2f4f4f', '#1a1f4a', '#5a4a06', '#202020'];
  const BIO_MAX = 160, SHOW_MAX = 6, UN_GAP = 30 * 864e5;
  const STATS = [['net', 'Net profit'], ['wr', 'Win rate'], ['bw', 'Biggest win'], ['bx', 'Best multiplier'], ['w', 'Wins'], ['l', 'Losses'], ['e', 'Total earned'], ['lo', 'Total lost'], ['bets', 'Bets placed'], ['c', 'Crates opened']];
  const okAv = a => typeof a === 'string' && (/^e:\d{1,2}$/.test(a) ? Number(a.slice(2)) < AVE.length : a.length < 24000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(a));
  const GAMES = ['chess', 'plinko', 'crash', 'mines', 'pool', 'wheel', 'hockey'];
  const CGAMES = GAMES.concat('dice');
  const GNAME = { chess: 'Chess', plinko: 'Plinko', crash: 'Crash', mines: 'Mines', pool: 'Pool', wheel: 'Wheel', hockey: 'Table Hockey', dice: 'Dice' };

  /* ================= skins ================= */
  const DEF = {
    plinko: { b: '#f08e4c', h: '#f8c5a3', t: '240,142,76' },
    crash: { body: '#fdfbf6', belly: '#d3d9be', fin: '#f08e4c', win: '#c6f42d', fl: '#ffd84d', fl2: '#fff3c4', line: '#ffd84d', glow: '255,216,77', sp: null },
    mines: { t1: '#54bf8d', t2: '#3b8d67', sh: '#33644d', pat: '', g: ['#c6f42d', '#a7d219', '#e2f995'], m: ['#f08e4c', '#fadbc7'] },
    pool: { cols: ['#ffd23f', '#48bd86', '#e0402f', '#6a3fa0', '#ff8a3d', '#2f9e5b', '#8b1e2d', '#1b1414', '#ffd23f', '#48bd86'], cue: '#f6f1e7', base: '#f6f1e7' },
    wheel: { pal: { 0: '#294638', 1.2: '#c6f42d', 1.5: '#ffd84d', 1.7: '#ff9f43', 2: '#f08e4c', 3: '#f2985c', 3.3: '#fdfbf6', 29.7: '#ffd84d' }, rim: ['#ffe8a3', '#c98a1c', '#ffd56a'], on: '#fff6cf', off: '#7a5410', ink: '#1d1200' },
    hockey: { m: ['#c6f42d', '#a2cc19', '#e5fa9f'], pk: '#375f4c', pr: '#ffd84d', tr: '255,216,77' },
    chess: { w: { c: '#e2d4b8', r: .34, m: 0, cc: .55, e: .55 }, b: { c: '#0b0806', r: .32, m: 0, cc: .9, e: .35 } }
  };
  const SK = [
    // chess
    { id: 'chs-box', g: 'chess', r: 0, n: 'Boxwood & Rosewood', p: { w: { c: '#e8c98f', r: .45, cc: .4, e: .5 }, b: { c: '#5a1f12', r: .38, cc: .7, e: .45 } } },
    { id: 'chs-club', g: 'chess', r: 0, n: 'Clubhouse Green', p: { w: { c: '#efe8d6', r: .34, cc: .55, e: .55 }, b: { c: '#0f3a24', r: .3, cc: .9, e: .45 } } },
    { id: 'chs-marble', g: 'chess', r: 1, n: 'Carrara Marble', p: { w: { c: '#f4f2ee', r: .16, cc: 1, e: .8 }, b: { c: '#1d1f22', r: .14, cc: 1, e: .7 } } },
    { id: 'chs-jade', g: 'chess', r: 2, n: 'Jade & Onyx', p: { w: { c: '#5fc48f', r: .12, cc: 1, e: .9 }, b: { c: '#07090a', r: .1, cc: 1, e: .8 } } },
    { id: 'chs-crystal', g: 'chess', r: 3, n: 'Crystal & Smoke', p: { w: { c: '#eaf6ff', r: .04, cc: 1, e: 1.4, o: .62 }, b: { c: '#3a3f47', r: .04, cc: 1, e: 1.2, o: .78 } } },
    { id: 'chs-gold', g: 'chess', r: 4, n: '24K Gold & Platinum', p: { w: { c: '#f0c24e', r: .26, m: 1, cc: .35, e: .85 }, b: { c: '#c9d0d8', r: .24, m: 1, cc: .35, e: .8 } } },
    // plinko
    { id: 'plk-mint', g: 'plinko', r: 0, n: 'Mint Ball', p: { b: '#3dffa2', h: '#c9ffe5', t: '61,255,162' } },
    { id: 'plk-ice', g: 'plinko', r: 0, n: 'Ice Ball', p: { b: '#7fd3ff', h: '#e2f6ff', t: '127,211,255' } },
    { id: 'plk-golf', g: 'plinko', r: 1, n: 'Tour Golf Ball', p: { b: '#fbfbf6', h: '#ffffff', t: '198,244,45', golf: 1 } },
    { id: 'plk-ember', g: 'plinko', r: 2, n: 'Ember', p: { b: '#ff4d2e', h: '#ffc07a', t: '255,120,40', glow: '#ff6a2e' } },
    { id: 'plk-neon', g: 'plinko', r: 3, n: 'Neon Pulse', p: { b: '#c6f42d', h: '#f4ffd0', t: '198,244,45', glow: '#c6f42d', pulse: 1 } },
    { id: 'plk-rainbow', g: 'plinko', r: 4, n: 'Prism', p: { b: '#ff5ec4', h: '#ffffff', t: '255,255,255', rainbow: 1, glow: '#ffffff' } },
    // crash
    { id: 'crs-stealth', g: 'crash', r: 0, n: 'Stealth', p: { body: '#2b2f33', belly: '#1a1d20', fin: '#4a5157', win: '#7fd3ff', fl: '#7fd3ff', fl2: '#e2f6ff', line: '#7fd3ff', glow: '127,211,255', sp: '127,211,255' } },
    { id: 'crs-mint', g: 'crash', r: 0, n: 'Mint Condition', p: { body: '#e9fff4', belly: '#bfe9d3', fin: '#3dffa2', win: '#101b16', fl: '#3dffa2', fl2: '#e9fff4', line: '#3dffa2', glow: '61,255,162', sp: '61,255,162' } },
    { id: 'crs-cherry', g: 'crash', r: 1, n: 'Cherry Bomb', p: { body: '#ff4d5e', belly: '#c22c3b', fin: '#ffffff', win: '#ffd84d', fl: '#ffd84d', fl2: '#ffffff', line: '#ff6b78', glow: '255,77,94', sp: '255,90,110' } },
    { id: 'crs-plasma', g: 'crash', r: 2, n: 'Plasma', p: { body: '#8e5bff', belly: '#5d33c7', fin: '#ff5ec4', win: '#c6f42d', fl: '#ff5ec4', fl2: '#ffd6f2', line: '#c77dff', glow: '199,125,255', sp: '255,94,196' } },
    { id: 'crs-gold', g: 'crash', r: 3, n: 'Gold Rush', p: { body: '#ffd84d', belly: '#c99a12', fin: '#101b16', win: '#ffffff', fl: '#ffffff', fl2: '#fff6cf', line: '#ffd84d', glow: '255,216,77', sp: '255,216,77', sparkle: 1 } },
    { id: 'crs-comet', g: 'crash', r: 4, n: 'Rainbow Comet', p: { body: '#ffffff', belly: '#dfe7ff', fin: '#ff5ec4', win: '#4db8ff', fl: '#ffffff', fl2: '#ffffff', line: '#ffffff', glow: '255,255,255', sp: '255,255,255', rainbow: 1 } },
    // mines
    { id: 'mns-ruby', g: 'mines', r: 0, n: 'Ruby Vault', p: { t1: '#c2414f', t2: '#8a2733', sh: '#5e1820', pat: '', g: ['#ff4d6d', '#c9183e', '#ffb3c1'], m: ['#2b2f33', '#8a949c'] } },
    { id: 'mns-sapph', g: 'mines', r: 0, n: 'Sapphire Dots', p: { t1: '#3b6fd8', t2: '#2a4fa3', sh: '#1d3670', pat: 'radial-gradient(rgba(255,255,255,.16) 2px,transparent 2.5px) 0 0/14px 14px', g: ['#4db8ff', '#1f7fd1', '#c9ecff'], m: ['#ff8a3d', '#ffd9bd'] } },
    { id: 'mns-argyle', g: 'mines', r: 1, n: 'Clubhouse Argyle', p: { t1: '#2f7a52', t2: '#1f5539', sh: '#143826', pat: 'linear-gradient(45deg,rgba(255,255,255,.09) 25%,transparent 25%,transparent 75%,rgba(255,255,255,.09) 75%) 0 0/22px 22px,linear-gradient(45deg,rgba(0,0,0,.12) 25%,transparent 25%,transparent 75%,rgba(0,0,0,.12) 75%) 11px 11px/22px 22px', g: ['#3dffa2', '#18b46c', '#c9ffe5'], m: ['#f2e9d8', '#ffffff'] } },
    { id: 'mns-marble', g: 'mines', r: 2, n: 'Diamond Marble', p: { t1: '#eceae4', t2: '#c9c6bd', sh: '#9e9a8f', pat: 'linear-gradient(115deg,transparent 40%,rgba(120,120,120,.18) 42%,transparent 46%),linear-gradient(35deg,transparent 60%,rgba(120,120,120,.14) 62%,transparent 65%)', g: ['#e8fbff', '#9fd8ea', '#ffffff'], m: ['#1d1f22', '#8a949c'] } },
    { id: 'mns-gold', g: 'mines', r: 3, n: 'Black Card', p: { t1: '#232323', t2: '#111111', sh: '#000000', pat: 'repeating-linear-gradient(90deg,rgba(255,216,77,.16) 0 1px,transparent 1px 9px)', g: ['#ffd84d', '#c99a12', '#fff3c4'], m: ['#ff4d5e', '#ffc2c8'], glow: '#ffd84d' } },
    { id: 'mns-galaxy', g: 'mines', r: 4, n: 'Galaxy', p: { t1: '#4b2a8c', t2: '#1c0f3d', sh: '#0e0726', pat: 'radial-gradient(1.5px 1.5px at 20% 30%,#fff,transparent),radial-gradient(1px 1px at 70% 60%,#fff,transparent),radial-gradient(1.2px 1.2px at 40% 80%,#c9ecff,transparent),radial-gradient(1px 1px at 85% 20%,#ffd6f2,transparent)', g: ['#ff5ec4', '#7d3cff', '#c9ecff'], m: ['#3dffa2', '#e9fff4'], glow: '#c77dff' } },
    // pool
    { id: 'pol-pastel', g: 'pool', r: 0, n: 'Pastel Set', p: { cols: ['#ffe28a', '#9be7c4', '#ff9e94', '#c3a6f0', '#ffc39a', '#8fd6a8', '#e89aa8', '#4a4a4a', '#ffe28a', '#9be7c4'], cue: '#fffdf7', base: '#fffdf7' } },
    { id: 'pol-mono', g: 'pool', r: 0, n: 'Monochrome', p: { cols: ['#d9d9d9', '#bdbdbd', '#a1a1a1', '#858585', '#696969', '#4d4d4d', '#313131', '#111111', '#d9d9d9', '#bdbdbd'], cue: '#ffffff', base: '#ffffff' } },
    { id: 'pol-neon', g: 'pool', r: 1, n: 'Neon Rack', p: { cols: ['#fff200', '#39ff14', '#ff3131', '#bc13fe', '#ff8b00', '#00ffd5', '#ff1f8e', '#111111', '#fff200', '#39ff14'], cue: '#ffffff', base: '#f6f1e7', glow: 1 } },
    { id: 'pol-jewel', g: 'pool', r: 2, n: 'Crown Jewels', p: { cols: ['#ffd84d', '#18b46c', '#d0103a', '#5b2bd6', '#ff7a1a', '#0f8f6e', '#9e1239', '#0b0b0b', '#ffd84d', '#18b46c'], cue: '#f9f6ff', base: '#f9f6ff', shine: 1 } },
    { id: 'pol-metal', g: 'pool', r: 3, n: 'Chrome & Gold', p: { cols: ['#ffd84d', '#d8dee6', '#ffcf5c', '#b9c2cc', '#e6b13a', '#c7ced6', '#d9a62b', '#2b2f33', '#ffd84d', '#d8dee6'], cue: '#ffffff', base: '#eef2f6', metal: 1 } },
    { id: 'pol-galaxy', g: 'pool', r: 4, n: 'Cosmic Rack', p: { cols: [], cue: '#ffffff', base: '#ffffff', rainbow: 1, glow: 1 } },
    // wheel
    { id: 'whl-mint', g: 'wheel', r: 0, n: 'Mint Julep', p: { pal: { 0: '#1f3a2e', 1.2: '#9be7c4', 1.5: '#3dffa2', 1.7: '#5fd39b', 2: '#18b46c', 3: '#c9ffe5', 3.3: '#ffffff', 29.7: '#3dffa2' }, rim: ['#e9fff4', '#3a9c70', '#c9ffe5'], on: '#e9fff4', off: '#1f5539', ink: '#0b1f15' } },
    { id: 'whl-ocean', g: 'wheel', r: 0, n: 'Ocean Club', p: { pal: { 0: '#13263d', 1.2: '#7fd3ff', 1.5: '#4db8ff', 1.7: '#2f8fe0', 2: '#1f6cc4', 3: '#c9ecff', 3.3: '#ffffff', 29.7: '#4db8ff' }, rim: ['#e2f6ff', '#3a6c9c', '#c9ecff'], on: '#e2f6ff', off: '#1d3670', ink: '#08152a' } },
    { id: 'whl-sunset', g: 'wheel', r: 1, n: 'Sunset Drive', p: { pal: { 0: '#3d1f2a', 1.2: '#ffb36b', 1.5: '#ff8a5c', 1.7: '#ff6b6b', 2: '#ff4d8d', 3: '#ffd27a', 3.3: '#fff2d6', 29.7: '#ffd84d' }, rim: ['#ffe0c2', '#d1543b', '#ffc4a3'], on: '#fff2d6', off: '#7a2e1f', ink: '#2a0f0a' } },
    { id: 'whl-royal', g: 'wheel', r: 2, n: 'Royal Purple', p: { pal: { 0: '#24123f', 1.2: '#b18cff', 1.5: '#ffd84d', 1.7: '#8e5bff', 2: '#c77dff', 3: '#ffe9a3', 3.3: '#ffffff', 29.7: '#ffd84d' }, rim: ['#fff3c4', '#c99a12', '#ffe08a'], on: '#fff3c4', off: '#4b2a8c', ink: '#1a0b33' } },
    { id: 'whl-onyx', g: 'wheel', r: 3, n: 'Onyx & Gold', p: { pal: { 0: '#0c0c0c', 1.2: '#3a3a3a', 1.5: '#c99a12', 1.7: '#585858', 2: '#e6b13a', 3: '#8a8a8a', 3.3: '#fff3c4', 29.7: '#ffd84d' }, rim: ['#fff3c4', '#8a6a10', '#ffd84d'], on: '#ffd84d', off: '#2b2210', ink: '#0c0c0c', inkLight: '#fff3c4' } },
    { id: 'whl-prism', g: 'wheel', r: 4, n: 'Prism Wheel', p: { pal: DEFPAL(), rim: ['#ffffff', '#b9c2cc', '#ffffff'], on: '#ffffff', off: '#555555', ink: '#101010', rainbow: 1 } },
    // hockey
    { id: 'hky-ice', g: 'hockey', r: 0, n: 'Ice Blue', p: { m: ['#7fd3ff', '#3f9fd6', '#e2f6ff'], pk: '#1d3670', pr: '#7fd3ff', tr: '127,211,255' } },
    { id: 'hky-ember', g: 'hockey', r: 0, n: 'Ember', p: { m: ['#ff6a3d', '#c4421d', '#ffd0bd'], pk: '#3a1a10', pr: '#ff6a3d', tr: '255,106,61' } },
    { id: 'hky-royal', g: 'hockey', r: 1, n: 'Royal', p: { m: ['#8e5bff', '#5d33c7', '#e3d6ff'], pk: '#24123f', pr: '#ffd84d', tr: '199,125,255' } },
    { id: 'hky-chrome', g: 'hockey', r: 2, n: 'Chrome', p: { m: ['#d8dee6', '#8a949c', '#ffffff'], pk: '#111111', pr: '#d8dee6', tr: '216,222,230', metal: 1 } },
    { id: 'hky-gold', g: 'hockey', r: 3, n: 'Gold Standard', p: { m: ['#ffd84d', '#c99a12', '#fff3c4'], pk: '#1a1405', pr: '#ffd84d', tr: '255,216,77', metal: 1, glow: '#ffd84d' } },
    { id: 'hky-neon', g: 'hockey', r: 4, n: 'Neon Rainbow', p: { m: ['#ff5ec4', '#7d3cff', '#ffffff'], pk: '#101010', pr: '#ffffff', tr: '255,255,255', rainbow: 1, glow: '#ffffff' } },
    // mythic: the Inferno set
    { id: 'chs-inferno', g: 'chess', r: 5, n: 'Blood Ruby & Obsidian', p: { w: { c: '#6a0010', r: .12, cc: 1, e: .75, em: '#ff1a2e', ei: .22, pulse: 1 }, b: { c: '#0a0304', r: .22, cc: 1, e: .4, em: '#ff6a1a', ei: 5, lava: 1, pulse: 1 } } },
    { id: 'plk-inferno', g: 'plinko', r: 5, n: 'Inferno', p: { b: '#ff2e4d', h: '#fff4c2', t: '255,46,77', fire: 1 } },
    { id: 'crs-inferno', g: 'crash', r: 5, n: 'Hellfire', p: { body: '#1a0508', belly: '#0a0203', fin: '#ff2e4d', win: '#ffd84d', fl: '#ff2e4d', fl2: '#ffd84d', line: '#ff2e4d', glow: '255,46,77', sp: '255,120,60', fire: 1 } },
    { id: 'mns-inferno', g: 'mines', r: 5, n: 'Dragon Scale', p: { t1: '#8a1022', t2: '#3a0510', sh: '#1e0208', pat: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><g fill='none' stroke='%23ff8a3d' stroke-linecap='round' stroke-linejoin='round' opacity='.85'><path d='M4 10l9 6 4 11 12 3 6 10' stroke-width='1.6'/><path d='M40 4l-3 9 8 8 13 1' stroke-width='1.3'/><path d='M50 30l-6 9 3 10 11 6' stroke-width='1.5'/><path d='M8 46l10-2 6 8' stroke-width='1.2'/></g></svg>") 0 0/64px 64px,radial-gradient(circle at 50% 0,transparent 58%,rgba(255,120,120,.2) 60%,transparent 66%) 0 0/16px 12px`, g: ['#ff2e4d', '#a3001c', '#ffc2cc'], m: ['#ff6a2e', '#ffe0a3'], glow: '#ff5a14', fire: 1 } },
    { id: 'pol-inferno', g: 'pool', r: 5, n: 'Blood Moon', p: { cols: ['#ffb020', '#ff2e4d', '#b3001b', '#5c0010', '#ff6a2e', '#d4143a', '#7a0018', '#0c0203', '#ffb020', '#ff2e4d'], cue: '#fff1f1', base: '#2a0509', fire: 1 } },
    { id: 'whl-inferno', g: 'wheel', r: 5, n: 'Inferno Wheel', p: { pal: { 0: '#1a0508', 1.2: '#ff6a2e', 1.5: '#ff2e4d', 1.7: '#b3001b', 2: '#ff8a5c', 3: '#ffb020', 3.3: '#fff1f1', 29.7: '#ffd84d' }, rim: ['#ffd0d6', '#b3001b', '#ff2e4d'], on: '#ffd84d', off: '#3a0510', ink: '#1a0508', inkLight: '#fff1f1', fire: 1 } },
    { id: 'hky-inferno', g: 'hockey', r: 5, n: 'Magma', p: { m: ['#ff2e4d', '#8a0018', '#ffd0d6'], pk: '#120203', pr: '#ff2e4d', tr: '255,46,77', glow: '#ff5a14', fire: 1 } },
    // secret: the Dead Fresh set
    { id: 'chs-secret', g: 'chess', r: 6, n: 'Dead Fresh Diamond', p: { w: { c: '#ffffff', r: .02, cc: 1, e: 2, o: .5 }, b: { c: '#c6f42d', r: .18, m: 1, cc: .6, e: 1 } } },
    { id: 'plk-secret', g: 'plinko', r: 6, n: 'Dead Fresh Pro V', p: { b: '#fbfbf6', h: '#ffffff', t: '198,244,45', golf: 1, glow: '#c6f42d', pulse: 1 } },
    { id: 'crs-secret', g: 'crash', r: 6, n: 'Dead Fresh One', p: { body: '#0b0b0b', belly: '#000000', fin: '#c6f42d', win: '#3dffa2', fl: '#c6f42d', fl2: '#ffffff', line: '#c6f42d', glow: '198,244,45', sp: '61,255,162', sparkle: 1 } },
    { id: 'mns-secret', g: 'mines', r: 6, n: 'Dead Fresh Vault', p: { t1: '#141414', t2: '#030303', sh: '#000000', pat: 'linear-gradient(rgba(198,244,45,.18) 1px,transparent 1px) 0 0/12px 12px,linear-gradient(90deg,rgba(198,244,45,.18) 1px,transparent 1px) 0 0/12px 12px', g: ['#ffffff', '#bfefff', '#ffffff'], m: ['#c6f42d', '#f4ffd0'], glow: '#c6f42d' } },
    { id: 'pol-secret', g: 'pool', r: 6, n: 'Dead Fresh Rack', p: { cols: ['#c6f42d', '#3dffa2', '#ffffff', '#c6f42d', '#3dffa2', '#ffffff', '#c6f42d', '#050505', '#c6f42d', '#3dffa2'], cue: '#ffffff', base: '#111111', glow: 1, metal: 1 } },
    { id: 'whl-secret', g: 'wheel', r: 6, n: 'Dead Fresh Wheel', p: { pal: { 0: '#050505', 1.2: '#3dffa2', 1.5: '#c6f42d', 1.7: '#18b46c', 2: '#e9fff4', 3: '#a7d219', 3.3: '#ffffff', 29.7: '#c6f42d' }, rim: ['#f4ffd0', '#101b16', '#c6f42d'], on: '#c6f42d', off: '#0a140f', ink: '#050505', inkLight: '#f4ffd0' } },
    { id: 'hky-secret', g: 'hockey', r: 6, n: 'Dead Fresh', p: { m: ['#c6f42d', '#101b16', '#f4ffd0'], pk: '#050505', pr: '#c6f42d', tr: '198,244,45', metal: 1, glow: '#c6f42d' } }
  ];
  function DEFPAL() { return { 0: '#222222', 1.2: '#ff5e5e', 1.5: '#ffd84d', 1.7: '#3dffa2', 2: '#4db8ff', 3: '#c77dff', 3.3: '#ffffff', 29.7: '#ff5ec4' }; }
  const BYID = {}; SK.forEach(s => { BYID[s.id] = s; if (s.g === 'chess') s.p.srgb = 1; });

  /* ================= inventory (kept in the player's wallet) ================= */
  function inv() {
    const d = D(); if (!d) return { sk: [], eq: {}, pot: null, ch: {} };
    const S = d.S; let v = S.inv;
    if (!v || typeof v !== 'object') v = S.inv = {};
    if (!Array.isArray(v.sk)) v.sk = [];
    v.sk = v.sk.filter(id => BYID[id]);
    if (!v.eq || typeof v.eq !== 'object') v.eq = {};
    for (const g in v.eq) if (v.eq[g] && (!BYID[v.eq[g]] || !v.sk.includes(v.eq[g]))) delete v.eq[g];
    if (v.pot && !(POTS[v.pot.lv - 1] && v.pot.left > 0)) v.pot = null;
    const cnt = x => Math.max(0, Math.min(9999, Math.floor(Number(x) || 0)));
    if (!v.cr || typeof v.cr !== 'object') v.cr = {}; v.cr = { skin: cnt(v.cr.skin), charm: cnt(v.cr.charm), weapon: cnt(v.cr.weapon) };
    if (!v.pt || typeof v.pt !== 'object') v.pt = {}; v.pt = { 1: cnt(v.pt[1]), 2: cnt(v.pt[2]), 3: cnt(v.pt[3]) };
    if (!v.st || typeof v.st !== 'object') v.st = {}; v.st = { skin: cnt(v.st.skin), charm: cnt(v.st.charm), weapon: cnt(v.st.weapon), best: Math.max(-1, Math.min(RAR.length - 1, Number.isInteger(v.st.best) ? v.st.best : -1)) };
    if (!v.ch || typeof v.ch !== 'object') v.ch = {};
    for (const g of Object.keys(v.ch)) { if (!GNAME[g] || !Array.isArray(v.ch[g])) { delete v.ch[g]; continue; } v.ch[g] = v.ch[g].filter(c => c && CHARM[c.r] && c.left > 0).slice(0, 20); if (!v.ch[g].length) delete v.ch[g]; }
    // game passes owned, and whether each is switched on
    const gp = v.gp && typeof v.gp === 'object' ? v.gp : {}; v.gp = {}; GPS.forEach(g => { if (gp[g.id]) v.gp[g.id] = 1; });
    const op = v.opt && typeof v.opt === 'object' ? v.opt : {}; v.opt = {}; GPS.forEach(g => { if (v.gp[g.id] && op[g.id]) v.opt[g.id] = 1; });
    v.wp = Array.isArray(v.wp) ? WPN.map(w => w.id).filter(id => v.wp.includes(id)) : [];
    if (!v.wp.includes(v.we)) v.we = '';
    v.tt = Array.isArray(v.tt) ? TT.map(t => t.id).filter(id => v.tt.includes(id)) : [];
    if (!v.tt.includes(v.te)) v.te = '';
    { const c = x => Math.max(0, Math.min(1e6, Math.floor(Number(x) || 0))), o = v.tc && typeof v.tc === 'object' ? v.tc : {}; v.tc = { shark: c(o.shark), ice: c(o.ice), party: c(o.party) }; }
    v.ps = Array.isArray(v.ps) ? PSTY.map(x => x.id).filter(id => v.ps.includes(id)) : [];
    // profile: bio, picture, style, showcase picks, hidden stats, last name change
    const pf = v.pf && typeof v.pf === 'object' ? v.pf : {};
    v.pf = {
      bio: typeof pf.bio === 'string' ? pf.bio.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, BIO_MAX) : '',
      av: okAv(pf.av) ? pf.av : '',
      st: v.ps.includes(pf.st) ? pf.st : '',
      sc: Array.isArray(pf.sc) ? pf.sc.filter((id, i, a) => BYID[id] && v.sk.includes(id) && a.indexOf(id) === i).slice(0, SHOW_MAX) : [],
      hide: Array.isArray(pf.hide) ? STATS.map(x => x[0]).filter(k => pf.hide.includes(k)) : [],
      unAt: Number.isFinite(pf.unAt) ? pf.unAt : 0
    };
    return v;
  }
  const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') ? merge(a[k], b[k]) : b[k]; return o; };
  const skCache = {};
  function sk(g) {
    const d = D(); if (!d || !DEF[g]) return DEF[g];
    const id = d.S.inv && d.S.inv.eq ? d.S.inv.eq[g] : null, s = id && BYID[id];
    if (!s) return DEF[g];
    return skCache[id] || (skCache[id] = merge(DEF[g], s.p));
  }

  /* ================= charms ================= */
  function charmOf(g) { const v = inv(); const l = v.ch[g]; return l && l.length ? l[0] : null; }
  /* returns the adjusted payout and uses up one play */
  function charm(g, bet, w) {
    const v = inv(), l = v.ch[g]; if (!l || !l.length) return null;
    const c = l[0], k = CHARM[c.r]; let nw = w;
    if (w > bet) nw = bet + (w - bet) * (1 + k.up);
    else if (w < bet) nw = w + (bet - w) * k.cut;
    nw = Math.floor(nw * 100) / 100;
    c.left--; if (c.left <= 0) { l.shift(); if (!l.length) delete v.ch[g]; }
    setTimeout(() => { pill(); refresh(); }, 0);
    return { w: nw, extra: Math.round((nw - w) * 100) / 100, r: c.r };
  }
  function pill() {
    const el = $('charmPill'); if (!el) return; const d = D(); if (!d) return;
    const g = d.view, c = GNAME[g] ? charmOf(g) : null, l = c ? inv().ch[g] : null;
    if (!c) { el.hidden = true; return; }
    const k = CHARM[c.r], more = l.length - 1;
    el.hidden = false; el.style.setProperty('--rc', RAR[c.r].c);
    el.innerHTML = `${ART.clv}<span><b>${RAR[c.r].n} charm</b> +${Math.round(k.up * 100)}% on wins · ${Math.round(k.cut * 100)}% of losses back</span><em>${c.left} ${c.left === 1 ? 'play' : 'plays'} left${more ? ` · +${more} queued` : ''}</em>`;
  }

  /* ================= weapon passives ================= */
  const myWp = () => { const d = D(); const v = d && d.S.inv; return v && WPID[v.we] && Array.isArray(v.wp) && v.wp.includes(v.we) ? WPID[v.we] : null; };
  const wb = k => { const w = myWp(); return w && w.b[k] || 0; };
  const disc = kind => wb('cheap') + (kind === 'skin' ? wb('skin') : kind === 'charm' ? wb('charmc') : kind === 'weapon' ? wb('wcheap') : 0);
  const dupeAmt = kind => Math.floor((kind === 'weapon' ? WPN_MIN : CRATE_MIN) * DUPE_BACK * (wb('dupe') || 1));
  const refillAmt = () => wb('refill') || 1000;
  const potRolls = () => POT_ROLLS + wb('pot');
  const charmPlays = () => CHARM_PLAYS + wb('chp');
  /* applied to every settled bet after charms: returns the new payout and a short note for the toast */
  function wpay(b, w, m, pvp) {
    const W = myWp(); if (!W || !(b > 0)) return null; const B = W.b; let nw = w, why = '';
    if (w > b) {
      let up = (B.boost || 0) + (pvp ? B.pvp || 0 : 0) + (m >= 5 ? B.bigw || 0 : 0);
      if (up > 0) { nw = b + (w - b) * (1 + up); why = 'bonus'; }
    } else if (w < b && !pvp) {
      if (B.refund && Math.random() < B.refund) { nw = b; why = 'refund'; }
      else if (B.back) { nw = w + (b - w) * B.back; why = 'back'; }
    }
    nw = Math.floor(nw * 100) / 100; const extra = Math.round((nw - w) * 100) / 100;
    return extra > 0 ? { w: nw, extra, why, n: W.n, c: W.c } : null;
  }
  /* Void Katana: when its owner beats you, 20% chance you lose half your stake again */
  const taxOf = id => { const w = WPID[id]; return w && w.b.tax || 0; };

  /* ================= odds ================= */
  function luck() { const p = inv().pot; return (p ? POTS[p.lv - 1].boost : 0) + wb('luck'); }
  const potL = () => { const p = inv().pot; return p ? POTS[p.lv - 1].boost : 0; };
  const WPN_SECRET = .002; // 1 in 50,000 before luck
  const baseW = kind => RAR.map((r, k) => kind === 'weapon' ? (k === SECRET ? WPN_SECRET : k === 0 ? r.w + RAR[SECRET].w - WPN_SECRET : r.w) : r.w);
  function weights(L, kind) { return baseW(kind).map((w, k) => w * (1 + L * k / 4)); }
  function odds(L, kind) { const w = weights(L, kind), t = w.reduce((a, b) => a + b, 0); return w.map(x => x / t); }
  function rollRar(L, kind) { const o = odds(L, kind); let x = Math.random(); for (let k = 0; k < o.length; k++) { if ((x -= o[k]) < 0) return k; } return 0; }
  const pickSkin = r => { const l = SK.filter(s => s.r === r); return l[Math.floor(Math.random() * l.length)]; };
  const pickCharm = r => ({ kind: 'charm', r, g: CGAMES[Math.floor(Math.random() * CGAMES.length)] });
  const price = pct => { const d = D(); return d ? Math.max(1, Math.floor(d.S.bal * pct)) : 1; };
  const unitPrice = (kind, bal) => Math.floor(Math.max(MIN[kind], Math.floor(bal * PCT[kind])) * (1 - disc(kind)));
  const cratePrice = kind => { const d = D(); return unitPrice(kind, d ? d.S.bal : 0); };
  const pickWpn = r => { const l = WPN.filter(w => w.r === r); return l[Math.floor(Math.random() * l.length)]; };

  /* ================= weapon art: layered vector, metal gradients, no outlines-as-style ================= */
  const L = (id, stops, v) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
  const WDEFS = `<svg id="wgdefs" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>
    ${L('wg-steel', [[0, '#3c4750'], [.3, '#cfdbe3'], [.46, '#ffffff'], [.54, '#8b9eab'], [.8, '#56656f'], [1, '#2a333a']])}
    ${L('wg-iron', [[0, '#22292e'], [.35, '#8c9aa3'], [.5, '#d9e2e7'], [.62, '#5d6a73'], [1, '#1b2125']])}
    ${L('wg-ironv', [[0, '#d9e2e7'], [.35, '#8c9aa3'], [.7, '#4a565e'], [1, '#1b2125']], 1)}
    ${L('wg-gold', [[0, '#4f3504'], [.28, '#d9a92c'], [.45, '#fff6c9'], [.55, '#f2c14e'], [.78, '#9a6c0c'], [1, '#3d2803']])}
    ${L('wg-goldv', [[0, '#fff6c9'], [.3, '#f2c14e'], [.65, '#a8740c'], [1, '#4f3504']], 1)}
    ${L('wg-frost', [[0, '#0b3a5c'], [.3, '#5ec8f0'], [.46, '#f2fdff'], [.54, '#9eeaff'], [.8, '#2a86b8'], [1, '#08263d']])}
    ${L('wg-chrome', [[0, '#2a3036'], [.18, '#f3f6f9'], [.36, '#7d8690'], [.52, '#ffffff'], [.7, '#9aa3ad'], [1, '#30373e']])}
    ${L('wg-chromev', [[0, '#ffffff'], [.22, '#c9d0d8'], [.45, '#4a5158'], [.55, '#6b737b'], [.8, '#e6eaef'], [1, '#5b6169']], 1)}
    ${L('wg-hell', [[0, '#0d0203'], [.3, '#3a070b'], [.5, '#7a1410'], [.7, '#2a0406'], [1, '#090101']])}
    ${L('wg-hellv', [[0, '#5c0b10'], [.5, '#1c0305'], [1, '#090101']], 1)}
    ${L('wg-void', [[0, '#e4ff8a'], [.06, '#3d5a12'], [.3, '#070a04'], [.5, '#2f4716'], [.58, '#82a83a'], [.66, '#0c1206'], [1, '#020301']])}
    ${L('wg-wood', [[0, '#3b200c'], [.3, '#8a5427'], [.5, '#b97a3f'], [.7, '#7a4820'], [1, '#2e1808']])}
    ${L('wg-woodd', [[0, '#140a05'], [.4, '#4a2a16'], [.55, '#6b4024'], [1, '#100804']])}
    ${L('wg-black', [[0, '#050505'], [.45, '#2b2b2e'], [.55, '#3a3a3e'], [1, '#050505']])}
    ${L('wg-purple', [[0, '#e9dcff'], [.25, '#9b78d6'], [.55, '#3d2466'], [.8, '#5b3d8a'], [1, '#1d1030']], 1)}
    ${L('wg-grip', [[0, '#2b0e0a'], [.4, '#6a2418'], [.55, '#8a3a26'], [1, '#1c0806']])}
    ${L('wg-ember', [[0, '#3a1204'], [.3, '#c4560f'], [.46, '#ffe0a0'], [.56, '#ff9f43'], [.8, '#8a2a06'], [1, '#2a0c02']])}
    ${L('wg-royal', [[0, '#0a1f4a'], [.3, '#3f7fd9'], [.46, '#e6f3ff'], [.56, '#6aa8ff'], [.8, '#1d4a9a'], [1, '#081634']])}
    ${L('wg-royalv', [[0, '#e6f3ff'], [.3, '#6aa8ff'], [.7, '#1d4a9a'], [1, '#081634']], 1)}
    ${L('wg-blood', [[0, '#1a0206'], [.3, '#7a0a1c'], [.48, '#ff5a6e'], [.56, '#c4102e'], [.8, '#4a0410'], [1, '#120104']])}
    ${L('wg-storm', [[0, '#0b2a3a'], [.3, '#3fa8d0'], [.46, '#e8fbff'], [.56, '#7fe3ff'], [.8, '#1d6a8a'], [1, '#06202c']])}
    <radialGradient id="wg-ball" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".18" stop-color="#d9e2e7"/><stop offset=".55" stop-color="#5d6a73"/><stop offset="1" stop-color="#14191c"/></radialGradient>
    <radialGradient id="wg-orbR" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff0f2"/><stop offset=".25" stop-color="#ff5a6e"/><stop offset=".6" stop-color="#b0001e"/><stop offset="1" stop-color="#2a0006"/></radialGradient>
    <radialGradient id="wg-orbB" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#9ff0ff"/><stop offset=".65" stop-color="#1d8ab8"/><stop offset="1" stop-color="#062030"/></radialGradient>
    ${L('wg-lime', [[0, '#3d5a08'], [.45, '#e4ff8a'], [.6, '#a7d219'], [1, '#2a3d06']])}
    <radialGradient id="wg-gemR" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffd0d6"/><stop offset=".35" stop-color="#ff2e4d"/><stop offset="1" stop-color="#4a0010"/></radialGradient>
    <radialGradient id="wg-gemG" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f4ffd0"/><stop offset=".35" stop-color="#c6f42d"/><stop offset="1" stop-color="#1f3304"/></radialGradient>
    <radialGradient id="wg-gemB" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#7fe3ff"/><stop offset="1" stop-color="#0b3a5c"/></radialGradient>
    <radialGradient id="wg-gemP" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f6eaff"/><stop offset=".35" stop-color="#c77dff"/><stop offset="1" stop-color="#2a0f4a"/></radialGradient>
    <pattern id="wg-wrap" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="7" height="7" fill="#2a170b"/><rect width="7" height="3.2" fill="#5a3418"/><rect y="2.6" width="7" height=".7" fill="#8a5a30" opacity=".7"/></pattern>
    <pattern id="wg-wire" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="5" height="5" fill="#1a0f08"/><rect width="5" height="1.6" fill="#d9a92c"/><rect width="5" height=".5" fill="#fff6c9" opacity=".7"/></pattern>
    <pattern id="wg-ito" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#050505"/><path d="M0 4.5 4.5 0 9 4.5 4.5 9z" fill="#132206"/><path d="M0 4.5 4.5 0 9 4.5 4.5 9z" fill="none" stroke="#c6f42d" stroke-width=".7" opacity=".75"/><path d="M1.6 4.5 4.5 1.6" stroke="#f4ffd0" stroke-width=".5" opacity=".5"/></pattern>
    <pattern id="wg-hwrap" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#120304"/><rect width="6" height="2.6" fill="#3a0a0c"/><rect y="2.2" width="6" height=".5" fill="#ff5a2e" opacity=".55"/></pattern>
    <filter id="wf-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="wf-blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="wf-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="2" dy="5" stdDeviation="3.5" flood-color="#000" flood-opacity=".55"/></filter>
  </defs></svg>`;
  function wDefs() { if (!document.getElementById('wgdefs')) { const t = document.createElement('div'); t.innerHTML = WDEFS; document.body.appendChild(t.firstElementChild); } }
  const K = '#06090b', SW = 'stroke="' + K + '" stroke-width="1.1" stroke-linejoin="round"';
  const hl = (d, o, w) => `<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity="${o || .75}" stroke-width="${w || .9}" stroke-linecap="round"/>`;
  const sh = (d, o, w) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o || .45}" stroke-width="${w || 1}" stroke-linecap="round"/>`;
  const stud = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#wg-iron)" ${SW}/><circle cx="${x - r * .35}" cy="${y - r * .35}" r="${r * .32}" fill="#fff" opacity=".8"/>`;
  const WART = {
    knuckles: () => `<g filter="url(#wf-shadow)">
      ${[46, 82, 118, 154].map(x => `<path d="M${x - 7} 60L${x} 40L${x + 7} 60Z" fill="url(#wg-iron)" ${SW}/><path d="M${x} 40L${x + 7} 60H${x}Z" fill="#000" opacity=".3"/>`).join('')}
      <path fill-rule="evenodd" d="M46 56H154A24 24 0 0 1 154 104H46A24 24 0 0 1 46 56ZM34 80a12 12 0 1 0 24 0a12 12 0 1 0-24 0ZM70 80a12 12 0 1 0 24 0a12 12 0 1 0-24 0ZM106 80a12 12 0 1 0 24 0a12 12 0 1 0-24 0ZM142 80a12 12 0 1 0 24 0a12 12 0 1 0-24 0Z" fill="url(#wg-gold)" ${SW}/>
      ${[46, 82, 118, 154].map(x => `<circle cx="${x}" cy="80" r="12" fill="none" stroke="#3d2803" stroke-width="2" opacity=".7"/><path d="M${x - 10} 74a12 12 0 0 1 16-6" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.4"/>`).join('')}
      ${hl('M40 60Q100 54 160 60', .8, 1.2)}
      <path d="M50 104Q100 114 150 104L142 140Q100 158 58 140Z" fill="url(#wg-goldv)" ${SW}/>
      ${sh('M66 122Q100 132 134 122', .45, 1.2)}${sh('M70 134Q100 144 130 134', .35, 1)}${hl('M56 108Q100 117 144 108', .5, 1)}
      <circle cx="100" cy="124" r="6" fill="url(#wg-gemR)" ${SW}/><circle cx="98" cy="122" r="1.8" fill="#fff" opacity=".8"/></g>`,
    kunai: () => `<g filter="url(#wf-shadow)">
      <path d="M100 8L117 66L107 112H93L83 66Z" fill="url(#wg-steel)" ${SW}/>
      <path d="M100 8L100 112H93L83 66Z" fill="#000" opacity=".18"/>
      <path d="M100 18V104" stroke="#2a333a" stroke-width="1.6"/>${hl('M98 14L86 66L94 108', .8)}${hl('M102 14L114 66', .45, .7)}
      <rect x="94" y="112" width="12" height="7" rx="1.5" fill="url(#wg-iron)" ${SW}/>
      <rect x="95" y="119" width="10" height="50" rx="2" fill="url(#wg-black)" ${SW}/>
      ${[124, 132, 140, 148, 156, 164].map(y => `<path d="M95 ${y}L105 ${y + 5}M105 ${y}L95 ${y + 5}" stroke="#8a1a24" stroke-width="2.2"/>`).join('')}
      <circle cx="100" cy="182" r="12" fill="none" stroke="${K}" stroke-width="7"/><circle cx="100" cy="182" r="12" fill="none" stroke="url(#wg-iron)" stroke-width="5"/>${hl('M90 177a11 11 0 0 1 14-6', .7)}
      <path d="M100 194Q94 198 96 200M100 194Q108 198 106 200" stroke="#c4102e" stroke-width="2" fill="none" stroke-linecap="round"/></g>`,
    mace: () => `<g filter="url(#wf-shadow)">
      <rect x="95" y="84" width="10" height="104" rx="3" fill="url(#wg-woodd)" ${SW}/>
      <rect x="94" y="140" width="12" height="44" rx="3" fill="url(#wg-wrap)" ${SW}/>
      <path d="M93 184H107L104 194H96Z" fill="url(#wg-iron)" ${SW}/>
      <rect x="90" y="84" width="20" height="10" rx="3" fill="url(#wg-ironv)" ${SW}/>
      ${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<g transform="rotate(${a} 100 54)"><path d="M93 26L100 2L107 26Z" fill="url(#wg-steel)" ${SW}/><path d="M100 2L107 26H100Z" fill="#000" opacity=".25"/></g>`).join('')}
      <circle cx="100" cy="54" r="30" fill="url(#wg-ball)" ${SW}/>
      <path d="M72 54H128M100 26V82" stroke="#000" stroke-opacity=".35" stroke-width="1.2"/><circle cx="100" cy="54" r="30" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="5"/>
      ${stud(88, 44, 3)}${stud(112, 44, 3)}${stud(88, 66, 3)}${stud(112, 66, 3)}${stud(100, 54, 3.6)}
      <path d="M80 36a28 28 0 0 1 18-10" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/></g>`,
    rapier: () => `<g filter="url(#wf-shadow)">
      <path d="M98 4L102 4L103.4 128H96.6Z" fill="url(#wg-chrome)" ${SW}/>${hl('M99.2 8V124', .9, .7)}
      <path d="M100 128C68 128 62 150 70 168" fill="none" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M100 128C68 128 62 150 70 168" fill="none" stroke="url(#wg-chrome)" stroke-width="4" stroke-linecap="round"/>
      <path d="M100 128C132 128 138 150 130 168" fill="none" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M100 128C132 128 138 150 130 168" fill="none" stroke="url(#wg-chrome)" stroke-width="4" stroke-linecap="round"/>
      <path d="M104 130C126 140 122 168 104 186" fill="none" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M104 130C126 140 122 168 104 186" fill="none" stroke="url(#wg-chrome)" stroke-width="3" stroke-linecap="round"/>
      <path d="M78 124Q100 112 122 124Q118 136 100 136Q82 136 78 124Z" fill="url(#wg-chromev)" ${SW}/>${hl('M82 123Q100 114 118 123', .9)}
      <path d="M60 128H140" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M60 128H140" stroke="url(#wg-chromev)" stroke-width="4" stroke-linecap="round"/>
      <circle cx="60" cy="128" r="4" fill="url(#wg-ball)" ${SW}/><circle cx="140" cy="128" r="4" fill="url(#wg-ball)" ${SW}/>
      <rect x="94" y="136" width="12" height="46" rx="4" fill="url(#wg-wire)" ${SW}/>
      <circle cx="100" cy="189" r="8" fill="url(#wg-ball)" ${SW}/><circle cx="100" cy="189" r="3" fill="url(#wg-gemB)"/></g>`,
    trident: () => `<g filter="url(#wf-shadow)">
      <rect x="96" y="64" width="8" height="132" rx="3" fill="url(#wg-storm)" ${SW}/>
      ${[100, 118, 160, 176].map(y => `<rect x="94.5" y="${y}" width="11" height="4" rx="1.5" fill="url(#wg-goldv)" ${SW}/>`).join('')}
      <path d="M70 56Q100 80 130 56L132 66Q100 94 68 66Z" fill="url(#wg-goldv)" ${SW}/>
      <path d="M100 2L109 28L104 72H96L91 28Z" fill="url(#wg-frost)" ${SW}/>${hl('M99 8L93 28L97 70', .85)}
      <path d="M68 60C64 44 62 28 66 12L74 30L73 34C72 42 74 52 78 62Z" fill="url(#wg-frost)" ${SW}/>
      <path d="M132 60C136 44 138 28 134 12L126 30L127 34C128 42 126 52 122 62Z" fill="url(#wg-frost)" ${SW}/>
      <path d="M74 30L82 24M126 30L118 24" stroke="url(#wg-frost)" stroke-width="3" stroke-linecap="round"/>
      <g filter="url(#wf-glow)"><path d="M100 4L108 28M66 14L73 30M134 14L127 30" stroke="#bff4ff" stroke-width=".9" fill="none"/></g>
      <circle cx="100" cy="74" r="6" fill="url(#wg-orbB)" ${SW}/><circle cx="98" cy="72" r="1.8" fill="#fff" opacity=".85"/></g>`,
    chakram: () => `<g filter="url(#wf-shadow)">
      <g filter="url(#wf-blur)" opacity=".55"><circle cx="100" cy="100" r="74" fill="none" stroke="#ff7a1a" stroke-width="8"/></g>
      ${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<g transform="rotate(${a} 100 100)"><path d="M100 18C116 18 128 22 138 30L124 32C116 27 108 25 100 25Z" fill="url(#wg-ember)" ${SW}/></g>`).join('')}
      <path fill-rule="evenodd" d="M100 22a78 78 0 1 0 .01 0ZM100 50a50 50 0 1 1-.01 0Z" fill="url(#wg-ember)" ${SW}/>
      <circle cx="100" cy="100" r="64" fill="none" stroke="#3a1204" stroke-width="1.4" opacity=".7"/><circle cx="100" cy="100" r="70" fill="none" stroke="#ffe0a0" stroke-width=".8" opacity=".7"/>
      <g filter="url(#wf-glow)"><circle cx="100" cy="100" r="78" fill="none" stroke="#ffb020" stroke-width="1.4"/></g>
      <path d="M62 66A54 54 0 0 1 138 66" fill="none" stroke="${K}" stroke-width="14"/><path d="M62 66A54 54 0 0 1 138 66" fill="none" stroke="url(#wg-hwrap)" stroke-width="12"/>
      ${[[100, 22], [178, 100], [100, 178], [22, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="url(#wg-gemR)" ${SW}/>`).join('')}
      ${hl('M50 66A62 62 0 0 1 100 36', .55, 1.4)}</g>`,
    halberd: () => `<g filter="url(#wf-shadow)">
      <rect x="96" y="30" width="8" height="166" rx="3" fill="url(#wg-woodd)" ${SW}/>
      <rect x="95" y="150" width="10" height="34" rx="3" fill="url(#wg-wire)" ${SW}/>
      <path d="M100 2L108 24L104 42H96L92 24Z" fill="url(#wg-steel)" ${SW}/>${hl('M99 6L94 24L97 40', .85)}
      <path d="M104 44H122C142 40 154 30 160 20C172 52 168 84 152 104C146 96 136 92 122 92H104Z" fill="url(#wg-royal)" ${SW}/>
      <path d="M160 20C172 52 168 84 152 104" fill="none" stroke="#e6f3ff" stroke-width="1.6"/>${sh('M112 50H124C140 46 150 38 156 32', .4, 1)}
      <path d="M118 58Q132 68 118 80M132 54Q148 68 134 86" fill="none" stroke="#ffd84d" stroke-width="1.4" opacity=".9"/>
      <path d="M96 52L62 66L96 80Z" fill="url(#wg-royalv)" ${SW}/>${hl('M94 54L66 66', .45)}
      <rect x="93" y="42" width="14" height="54" rx="2" fill="url(#wg-goldv)" ${SW}/><circle cx="100" cy="69" r="4.6" fill="url(#wg-gemB)" ${SW}/>
      <rect x="94" y="110" width="12" height="5" rx="1.5" fill="url(#wg-goldv)" ${SW}/>
      <path d="M96 98Q86 110 90 126M104 98Q112 112 108 124" stroke="#2f6fd0" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M95.5 192H104.5L100 199Z" fill="url(#wg-goldv)" ${SW}/></g>`,
    flail: () => `<g filter="url(#wf-shadow)">
      <rect x="94" y="122" width="12" height="70" rx="4" fill="url(#wg-black)" ${SW}/>
      <rect x="93" y="140" width="14" height="42" rx="3" fill="url(#wg-wire)" ${SW}/>
      <rect x="91" y="116" width="18" height="9" rx="2.5" fill="url(#wg-ironv)" ${SW}/><circle cx="100" cy="194" r="6" fill="url(#wg-ball)" ${SW}/>
      ${[[100, 110, 90], [102, 100, 70], [106, 90, 60], [111, 81, 55], [116, 73, 50]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="6" transform="rotate(${a - 90} ${x} ${y})" fill="none" stroke="${K}" stroke-width="3.6"/><ellipse cx="${x}" cy="${y}" rx="3.4" ry="6" transform="rotate(${a - 90} ${x} ${y})" fill="none" stroke="url(#wg-iron)" stroke-width="2"/>`).join('')}
      ${[0, 40, 80, 120, 160, 200, 240, 280, 320].map(a => `<g transform="rotate(${a} 124 42)"><path d="M119 18L124 0L129 18Z" fill="url(#wg-storm)" ${SW}/></g>`).join('')}
      <circle cx="124" cy="42" r="25" fill="url(#wg-orbB)" ${SW}/>
      <g filter="url(#wf-glow)" class="wzap"><path d="M118 28L110 44H120L114 58L132 38H122L128 28Z" fill="#f2fdff" stroke="#29d3ff" stroke-width="1"/></g>
      <path d="M106 28a24 24 0 0 1 14-9" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2" stroke-linecap="round"/></g>`,
    bow: () => `<g filter="url(#wf-shadow)">
      <g filter="url(#wf-blur)" opacity=".55"><path d="M118 10C66 40 66 160 118 190" fill="none" stroke="#ff9f1a" stroke-width="7"/></g>
      <path d="M118 8L122 10L120 98" stroke="none"/>
      <path d="M120 10V190" stroke="#fff6c9" stroke-width="1.2"/>
      <path d="M118 8C62 40 62 160 118 192L124 188C74 156 74 44 124 12Z" fill="url(#wg-gold)" ${SW}/>
      <path d="M119 10C66 42 66 158 119 190" fill="none" stroke="#fff6c9" stroke-width="1" opacity=".8"/>
      <rect x="70" y="84" width="14" height="32" rx="5" fill="url(#wg-hwrap)" ${SW}/>
      <g filter="url(#wf-glow)"><path d="M118 8L130 2L124 12ZM118 192L130 198L124 188Z" fill="#ffb020" stroke="#ff6a1a" stroke-width=".8"/>
      <path d="M96 40c6-4 10-4 14-2M92 160c6 4 10 4 14 2" stroke="#ff6a1a" stroke-width="1.2" fill="none"/></g>
      <path d="M40 100H170" stroke="${K}" stroke-width="3.6"/><path d="M40 100H170" stroke="url(#wg-woodd)" stroke-width="2.2"/>
      <path d="M170 100L158 94V106Z" fill="url(#wg-steel)" ${SW}/>
      <path d="M40 100L30 92H44L50 100L44 108H30Z" fill="#ff5a2e" ${SW}/>
      <circle cx="77" cy="100" r="3.6" fill="url(#wg-gemR)" ${SW}/></g>`,
    claymore: () => `<g filter="url(#wf-shadow)">
      <path d="M100 4L114 22L113 130H87L86 22Z" fill="url(#wg-steel)" ${SW}/>
      <path d="M100 4L100 130H87L86 22Z" fill="#fff" opacity=".1"/>
      <path d="M96 26H104L103 122H97Z" fill="#56656f" ${SW}/>${hl('M99 28V120', .6, .7)}
      ${hl('M98 8L88 22L89 128', .85)}${sh('M102 8L112 22L111 128', .45)}
      <path d="M95 40q5 4 10 0M95 56q5 4 10 0M95 72q5 4 10 0" stroke="#ffd84d" stroke-width="1" fill="none" opacity=".85"/>
      <path d="M50 124Q100 116 150 124L148 136Q100 128 52 136Z" fill="url(#wg-goldv)" ${SW}/>
      <path d="M52 130L36 146M148 130L164 146" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M52 130L36 146M148 130L164 146" stroke="url(#wg-gold)" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="34" cy="148" r="6" fill="url(#wg-gold)" ${SW}/><circle cx="166" cy="148" r="6" fill="url(#wg-gold)" ${SW}/>
      <path d="M88 118H112L108 134H92Z" fill="url(#wg-gold)" ${SW}/><circle cx="100" cy="127" r="4.4" fill="url(#wg-gemR)" ${SW}/>
      <rect x="93" y="136" width="14" height="44" rx="4" fill="url(#wg-wrap)" ${SW}/>
      <path d="M88 186L92 180H108L112 186L106 196H94Z" fill="url(#wg-gold)" ${SW}/>
      <path d="M90 182L94 174L98 180L100 172L102 180L106 174L110 182" fill="url(#wg-goldv)" ${SW}/>
      <circle cx="100" cy="188" r="3.4" fill="url(#wg-gemB)"/></g>`,
    staff: () => `<g filter="url(#wf-shadow)">
      <g filter="url(#wf-blur)" opacity=".7"><circle cx="100" cy="44" r="24" fill="#ff2e4d"/></g>
      <rect x="95.5" y="70" width="9" height="126" rx="3" fill="url(#wg-black)" ${SW}/>
      ${[86, 120, 150, 182].map(y => `<rect x="93" y="${y}" width="14" height="6" rx="2" fill="url(#wg-goldv)" ${SW}/>`).join('')}
      <path d="M100 102Q92 118 100 134Q108 150 100 166" stroke="#c4102e" stroke-width="1.6" fill="none" opacity=".9"/>
      <path d="M62 20C54 44 66 72 92 78L100 70L108 78C134 72 146 44 138 20C138 46 122 64 100 64C78 64 62 46 62 20Z" fill="url(#wg-blood)" ${SW}/>
      ${hl('M66 30C66 50 80 62 96 66', .45, 1)}
      <path d="M62 20L56 8L68 16ZM138 20L144 8L132 16Z" fill="url(#wg-gold)" ${SW}/>
      <circle cx="100" cy="40" r="20" fill="url(#wg-orbR)" ${SW}/>
      <g filter="url(#wf-glow)"><circle cx="100" cy="40" r="20" fill="none" stroke="#ff8a9a" stroke-width="1"/><path d="M90 44a12 12 0 0 0 20-4a10 10 0 0 1-20 4Z" fill="#2a0006" opacity=".7"/></g>
      <circle cx="93" cy="33" r="4" fill="#fff" opacity=".75"/>
      <path d="M90 76L100 92L110 76Z" fill="url(#wg-gold)" ${SW}/><circle cx="100" cy="82" r="3" fill="url(#wg-gemR)"/>
      ${[[64, 70, 1.6], [138, 66, 1.4], [80, 14, 1.2], [126, 12, 1.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ff5a6e" opacity=".85"/>`).join('')}</g>`,
    club: () => `<g filter="url(#wf-shadow)">
      <path d="M86 150C79 112 77 62 79 32 81 14 119 14 121 32 123 62 121 112 114 150Z" fill="url(#wg-wood)" ${SW}/>
      ${sh('M90 140C86 110 85 70 86 40', .35, 1.4)}${sh('M108 146C112 116 114 80 113 44', .3, 1.2)}${sh('M98 120c-2-8 2-14 0-22', .4, .9)}${hl('M84 46C83 70 85 110 90 146', .35, 1.6)}
      <path d="M79 38Q100 45 121 38V48Q100 55 79 48Z" fill="url(#wg-iron)" ${SW}/>${hl('M80 40Q100 47 120 40', .6)}
      <path d="M80 92Q100 99 120 92V101Q100 108 80 101Z" fill="url(#wg-iron)" ${SW}/>${hl('M81 94Q100 101 119 94', .6)}
      ${[[88, 64], [112, 64], [100, 72], [86, 118], [114, 118], [100, 126]].map(([x, y]) => `<path d="M${x} ${y - 7}L${x + 5} ${y}L${x} ${y + 4}L${x - 5} ${y}Z" fill="url(#wg-iron)" ${SW}/><path d="M${x} ${y - 7}L${x - 5} ${y}L${x} ${y + 1}Z" fill="#fff" opacity=".55"/>`).join('')}
      ${stud(91, 43, 2.2)}${stud(109, 43, 2.2)}${stud(91, 97, 2.2)}${stud(109, 97, 2.2)}
      <rect x="87" y="148" width="26" height="38" rx="4" fill="url(#wg-wrap)" ${SW}/>${hl('M90 152V182', .25, 2)}
      <ellipse cx="100" cy="189" rx="15" ry="6" fill="url(#wg-iron)" ${SW}/></g>`,
    dagger: () => `<g filter="url(#wf-shadow)">
      <path d="M100 14L112 40L110 118H90L88 40Z" fill="url(#wg-steel)" ${SW}/>
      <path d="M100 14L100 118H90L88 40Z" fill="#fff" opacity=".12"/>
      <path d="M100 40V110" stroke="#56656f" stroke-width="3" stroke-linecap="round"/>${hl('M101.4 42V108', .8, .7)}
      ${hl('M99 18L90 40L91.6 116', .85)}${sh('M101 18L110 40L108.6 116', .5)}
      <path d="M62 116Q100 109 138 116L140 126Q100 120 60 126Z" fill="url(#wg-ironv)" ${SW}/>${hl('M66 117Q100 111 134 117', .7)}
      <circle cx="60" cy="121" r="6.5" fill="url(#wg-iron)" ${SW}/><circle cx="140" cy="121" r="6.5" fill="url(#wg-iron)" ${SW}/>
      <circle cx="100" cy="120" r="4" fill="url(#wg-gemR)" ${SW}/>
      <rect x="92" y="125" width="16" height="48" rx="3" fill="url(#wg-wrap)" ${SW}/>
      <path d="M90 173H110L106 179H94Z" fill="url(#wg-iron)" ${SW}/>
      <circle cx="100" cy="186" r="8" fill="url(#wg-iron)" ${SW}/><circle cx="100" cy="186" r="3.6" fill="url(#wg-gemR)"/><circle cx="97" cy="183" r="2" fill="#fff" opacity=".7"/></g>`,
    sabre: () => `<g filter="url(#wf-shadow)">
      <path d="M108 128C110 82 118 42 128 8C116 40 98 80 92 128Z" fill="url(#wg-steel)" ${SW}/>
      <path d="M104.5 120C107 84 113 50 121 24" fill="none" stroke="#56656f" stroke-width="2.4" stroke-linecap="round"/>${hl('M106 118C108.5 84 114.5 50 122.5 25', .75, .7)}
      ${hl('M93.5 124C99 84 114 44 126 12', .9)}
      <path d="M78 126H120L122 133H76Z" fill="url(#wg-goldv)" ${SW}/>
      <path d="M80 132C60 150 66 180 94 188" fill="none" stroke="${K}" stroke-width="7.5" stroke-linecap="round"/><path d="M80 132C60 150 66 180 94 188" fill="none" stroke="url(#wg-gold)" stroke-width="5" stroke-linecap="round"/>${hl('M77 138C64 152 68 176 90 184', .55, .8)}
      <rect x="93" y="133" width="14" height="48" rx="5" fill="url(#wg-wire)" ${SW}/>
      <path d="M92 180H108L106 190Q100 194 94 190Z" fill="url(#wg-goldv)" ${SW}/><circle cx="100" cy="129.5" r="2.6" fill="url(#wg-gemB)"/></g>`,
    xbow: () => `<g filter="url(#wf-shadow)">
      <path d="M93 46H107L109 150L115 168L112 192H88L85 168L91 150Z" fill="url(#wg-wood)" ${SW}/>
      ${sh('M100 50V140', .55, 2.2)}${hl('M95 52L96 148', .3, 1.4)}
      <path d="M86 150H114L112 158H88Z" fill="url(#wg-ironv)" ${SW}/>
      <path d="M96 158Q92 170 98 176" fill="none" stroke="url(#wg-iron)" stroke-width="3" stroke-linecap="round"/>
      <path d="M16 80Q42 50 74 58Q90 62 100 60Q110 62 126 58Q158 50 184 80L181 86Q156 62 126 66Q110 70 100 68Q90 70 74 66Q44 62 19 86Z" fill="url(#wg-ironv)" ${SW}/>
      ${hl('M20 79Q44 54 74 61Q90 64 100 62Q110 64 126 61Q156 54 180 79', .7, .8)}
      <rect x="88" y="54" width="24" height="18" rx="3" fill="url(#wg-iron)" ${SW}/>${stud(94, 63, 2)}${stud(106, 63, 2)}
      <path d="M19 84L100 116L181 84" fill="none" stroke="#e8e2cc" stroke-width="1.2"/>
      <path d="M100 26V116" stroke="${K}" stroke-width="3.6"/><path d="M100 26V116" stroke="#3a3a3a" stroke-width="2.2"/>
      <path d="M100 6L106 24L100 21L94 24Z" fill="url(#wg-steel)" ${SW}/>
      <path d="M100 100L93 112H100ZM100 100L107 112H100Z" fill="#3dffa2" ${SW}/></g>`,
    spear: () => `<g filter="url(#wf-shadow)">
      <path d="M100 4C118 24 120 46 109 66H91C80 46 82 24 100 4Z" fill="url(#wg-frost)" ${SW}/>
      <path d="M100 4C82 24 80 46 91 66H100Z" fill="#fff" opacity=".14"/>${hl('M100 8V62', .85, 1)}${sh('M101.6 10V62', .35, .9)}
      <g filter="url(#wf-glow)"><path d="M100 4C118 24 120 46 109 66" fill="none" stroke="#bff4ff" stroke-width=".9"/></g>
      <path d="M91 66H109L106 84H94Z" fill="url(#wg-chrome)" ${SW}/>
      <path d="M108 68L124 58L113 74ZM92 68L76 60L87 75ZM106 80L118 84L105 86Z" fill="#c9f6ff" opacity=".9" stroke="#1d5f8a" stroke-width=".6"/>
      <rect x="96" y="84" width="8" height="110" rx="3" fill="url(#wg-woodd)" ${SW}/>
      <rect x="95" y="90" width="10" height="5" rx="1.5" fill="url(#wg-chrome)" ${SW}/><rect x="95" y="98" width="10" height="3" rx="1" fill="url(#wg-chrome)" ${SW}/>
      <rect x="95" y="140" width="10" height="34" rx="2" fill="url(#wg-wrap)" ${SW}/>
      <path d="M95.5 192H104.5L100 199Z" fill="url(#wg-chrome)" ${SW}/></g>`,
    gun: () => `<g transform="rotate(-48 100 100)"><g filter="url(#wf-shadow)">
      <rect x="92" y="70" width="94" height="15" rx="2" fill="url(#wg-chromev)" ${SW}/>
      <rect x="92" y="65" width="94" height="6" rx="1.5" fill="url(#wg-chromev)" ${SW}/>${hl('M94 66.5H184', .9, .8)}
      <path d="M180 61L186 61L186 65L180 65Z" fill="url(#wg-iron)" ${SW}/>
      <rect x="108" y="85" width="66" height="7" rx="3.5" fill="url(#wg-chromev)" ${SW}/>
      <rect x="62" y="63" width="38" height="36" rx="7" fill="url(#wg-chromev)" ${SW}/>
      <rect x="66" y="68" width="30" height="5" rx="2.5" fill="#1d2126" opacity=".8"/><rect x="66" y="78" width="30" height="5" rx="2.5" fill="#1d2126" opacity=".8"/><rect x="66" y="88" width="30" height="5" rx="2.5" fill="#1d2126" opacity=".8"/>
      ${hl('M66 66H96', .9, .8)}
      <path d="M38 64H64V102L54 108L44 102Z" fill="url(#wg-chromev)" ${SW}/>
      <path d="M44 64L36 50L46 48L54 64Z" fill="url(#wg-iron)" ${SW}/>
      <path d="M44 72c6 4 10 2 14 6M46 86c4-3 8 1 12-2" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".8"/>
      <path d="M58 104Q68 130 88 103" fill="none" stroke="${K}" stroke-width="5"/><path d="M58 104Q68 130 88 103" fill="none" stroke="url(#wg-chrome)" stroke-width="3"/>
      <path d="M70 102Q73 112 68 120" fill="none" stroke="#1d2126" stroke-width="3" stroke-linecap="round"/>
      <path d="M40 98L62 102L58 114L48 160Q46 170 34 168L20 162Q15 158 18 148Z" fill="url(#wg-grip)" ${SW}/>
      ${hl('M26 150L40 104', .3, 2)}<circle cx="40" cy="132" r="5" fill="url(#wg-gold)" ${SW}/><circle cx="38.6" cy="130.6" r="1.6" fill="#fff" opacity=".8"/>
      </g></g>`,
    hammer: () => `<g filter="url(#wf-shadow)">
      <rect x="95" y="68" width="10" height="114" rx="3" fill="url(#wg-woodd)" ${SW}/>
      <rect x="94" y="140" width="12" height="42" rx="3" fill="url(#wg-wrap)" ${SW}/>
      <path d="M94 182H106L100 196Z" fill="url(#wg-iron)" ${SW}/>
      <path d="M40 20H160L167 29V65L160 74H40L33 65V29Z" fill="url(#wg-ironv)" ${SW}/>
      <path d="M40 20H160L167 29H33Z" fill="#fff" opacity=".28"/><path d="M33 65H167L160 74H40Z" fill="#000" opacity=".35"/>
      <path d="M58 27H142L146 31V63L142 67H58L54 63V31Z" fill="url(#wg-purple)" ${SW}/>
      <path d="M58 27H142L146 31H54Z" fill="#fff" opacity=".25"/>
      <g filter="url(#wf-glow)"><path d="M54 31V63M146 31V63" stroke="#c77dff" stroke-width="1.2"/></g>
      <rect x="25" y="26" width="10" height="42" rx="2" fill="url(#wg-ironv)" ${SW}/><rect x="165" y="26" width="10" height="42" rx="2" fill="url(#wg-ironv)" ${SW}/>
      ${stud(48, 30, 2.4)}${stud(152, 30, 2.4)}${stud(48, 64, 2.4)}${stud(152, 64, 2.4)}
      <path d="M62 35h10M62 59h10M128 35h10M128 59h10" stroke="#e9dcff" stroke-opacity=".5" stroke-width=".8"/>
      <g filter="url(#wf-glow)" class="wzap"><path d="M106 24L88 48H100L93 70L116 42H103L110 24Z" fill="#f6eaff" stroke="#c77dff" stroke-width="1"/>
      <path d="M33 40l-8 -6 -4 8 -8 -4M167 50l8 6 4 -8 8 4" fill="none" stroke="#e9d6ff" stroke-width="1.2" stroke-linecap="round"/></g>
      <rect x="92" y="74" width="16" height="9" rx="2" fill="url(#wg-ironv)" ${SW}/></g>`,
    scythe: () => `<g filter="url(#wf-shadow)">
      <path d="M97 12H104L106 194H95Z" fill="url(#wg-woodd)" ${SW}/>
      <path d="M103 20C72 4 30 16 6 62C34 38 70 30 101 40Z" fill="url(#wg-gold)" ${SW}/>
      <path d="M6 62C34 38 70 30 101 40" fill="none" stroke="#fff6c9" stroke-width="1.4"/>${sh('M100 23C72 10 38 20 16 48', .4, 1.2)}
      <path d="M90 30C70 24 50 28 34 38M78 32c-4 4-10 4-14 1M58 33c-3 3-8 3-11 1" fill="none" stroke="#5a3d06" stroke-width=".9" opacity=".75"/>
      <rect x="93" y="14" width="15" height="30" rx="3" fill="url(#wg-goldv)" ${SW}/><circle cx="100.5" cy="29" r="4.2" fill="url(#wg-gemR)" ${SW}/>
      <rect x="94" y="112" width="13" height="6" rx="2" fill="url(#wg-goldv)" ${SW}/>
      <path d="M106 108L126 102L128 110L107 116Z" fill="url(#wg-woodd)" ${SW}/><rect x="125" y="100" width="5" height="12" rx="1.5" fill="url(#wg-goldv)" ${SW}/>
      <rect x="94" y="184" width="13" height="10" rx="2" fill="url(#wg-goldv)" ${SW}/></g>`,
    axe: () => `<g filter="url(#wf-shadow)">
      <g filter="url(#wf-blur)" opacity=".65"><path d="M170 8C188 40 188 80 170 112" fill="none" stroke="#ff4a1a" stroke-width="8"/></g>
      <rect x="95" y="24" width="10" height="160" rx="3" fill="url(#wg-black)" ${SW}/>
      <rect x="94" y="148" width="12" height="36" rx="3" fill="url(#wg-hwrap)" ${SW}/>
      <path d="M94 184H106L100 198Z" fill="url(#wg-hell)" ${SW}/>
      <path d="M104 30H130C148 26 162 18 170 8C188 40 188 80 170 112C162 102 148 94 130 90H104Z" fill="url(#wg-hell)" ${SW}/>
      <path d="M104 30H130C148 26 162 18 170 8L172 12C160 26 146 34 130 37H104Z" fill="#ff6a3d" opacity=".22"/>
      <path d="M96 38L62 58L96 74Z" fill="url(#wg-hellv)" ${SW}/>${hl('M94 40L66 58', .25)}
      <g filter="url(#wf-glow)"><path d="M170 8C188 40 188 80 170 112" fill="none" stroke="#ffb020" stroke-width="2.2"/>
      <path d="M120 44L132 52L128 60L142 66L138 76M150 36L156 48L150 56L162 62" fill="none" stroke="#ff6a1a" stroke-width="1.3" stroke-linecap="round"/></g>
      ${stud(115, 42, 2.6)}${stud(115, 78, 2.6)}
      <rect x="93" y="28" width="14" height="66" rx="2" fill="url(#wg-black)" ${SW}/><circle cx="100" cy="60" r="4.5" fill="url(#wg-gemR)" ${SW}/></g>`,
    katana: () => `<g filter="url(#wf-shadow)">
      <g filter="url(#wf-blur)" opacity=".8"><path d="M106 140C108 92 112 46 117 12L114 1C107 30 97 90 91 140Z" fill="none" stroke="#c6f42d" stroke-width="6"/></g>
      <path d="M106 140C108 92 112 46 117 12L114 1C107 30 97 90 91 140Z" fill="url(#wg-void)" ${SW}/>
      <path d="M106 140C108 92 112 46 117 12" fill="none" stroke="#6a8a3a" stroke-width=".9"/>
      <path d="M104 136C106 92 110 50 114.5 16" fill="none" stroke="#000" stroke-width="2.4" opacity=".55"/>
      <g filter="url(#wf-glow)"><path d="M97 136Q99 128 97.5 120Q100 112 98.6 104Q101 96 99.6 88Q102 80 100.6 72Q103 64 101.8 56Q104.4 48 103 40Q106 32 104.9 24Q107 17 109 10" fill="none" stroke="#c6f42d" stroke-width="1.2"/>
      <path d="M91 140C96 90 106 30 114 1" fill="none" stroke="#f4ffd0" stroke-width="1"/></g>
      <path d="M102.5 132C104.5 92 108 52 111.6 18" fill="none" stroke="#c6f42d" stroke-width=".6" opacity=".35"/>
      <rect x="91.5" y="136" width="14" height="8" rx="1.5" fill="url(#wg-lime)" ${SW}/>
      <ellipse cx="98.5" cy="147" rx="23" ry="6" fill="#070707" stroke="#c6f42d" stroke-width="1.3"/><ellipse cx="98.5" cy="146.2" rx="16" ry="3.2" fill="none" stroke="#c6f42d" stroke-width=".7" opacity=".6"/>
      <rect x="92" y="151" width="13" height="38" rx="3" fill="url(#wg-ito)" ${SW}/>
      <ellipse cx="98.5" cy="166" rx="2.6" ry="5" fill="url(#wg-lime)" ${SW}/>
      <rect x="91.5" y="188" width="14" height="7" rx="2" fill="#070707" stroke="#c6f42d" stroke-width="1"/>
      ${[[120, 30, 2.4], [86, 70, 1.8], [118, 96, 1.6], [126, 58, 1.3], [84, 118, 1.6]].map(([x, y, r]) => `<rect x="${x}" y="${y}" width="${r * 2}" height="${r * 2}" fill="#c6f42d" opacity=".75" transform="rotate(45 ${x} ${y})"/>`).join('')}</g>`
  };
  function wpSvg(id, cls) { wDefs(); const w = WPID[id]; if (!w) return ''; const body = WART[w.t](), k = { hammer: .8, axe: .84, gun: .88, xbow: .9, knuckles: .9, chakram: .9, halberd: .86, mace: .88, flail: .88, bow: .86, staff: .9 }[w.t] || .92; return `<svg class="wsvg ${cls || ''}" viewBox="0 0 200 200" aria-hidden="true"><g transform="translate(100 100) scale(${k}) translate(-100 -100)">${w.t === 'gun' || w.t === 'knuckles' || w.t === 'chakram' ? body : `<g transform="rotate(45 100 100)">${body}</g>`}</g></svg>`; }
  /* ================= previews ================= */
  function gemSvg(p) {
    const g = p.g;
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 15 14 6h12l7 9-13 20z" fill="${g[0]}"/><path d="M7 15h26L20 35z" fill="${g[1]}"/><path d="M14 6l-2 9h16l-2-9z" fill="${g[2]}"/><path d="M12 15l8 20 8-20z" fill="${g[0]}"/><g fill="none" stroke="#101b16" stroke-width="2.2" stroke-linejoin="round"><path d="M7 15 14 6h12l7 9-13 20z"/><path d="M7 15h26M14 6l-2 9 8 20 8-20-2-9"/></g><path d="M15.5 8.5l-1.2 4" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  function mineSvg(p) {
    const m = p.m;
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3v7M20 30v7M3 20h7M30 20h7M8 8l5 5M27 27l5 5M8 32l5-5M27 13l5-5" stroke="#101b16" stroke-width="5.5" stroke-linecap="round"/><path d="M20 3v7M20 30v7M3 20h7M30 20h7M8 8l5 5M27 27l5 5M8 32l5-5M27 13l5-5" stroke="${m[0]}" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="20" r="11" fill="${m[0]}" stroke="#101b16" stroke-width="2.4"/><circle cx="16" cy="16" r="3.4" fill="${m[1]}"/></svg>`;
  }
  const RAINBOW = 'conic-gradient(#ff5e5e,#ffd84d,#3dffa2,#4db8ff,#c77dff,#ff5ec4,#ff5e5e)';
  function preview(g, id) {
    const p = id ? merge(DEF[g], BYID[id].p) : DEF[g];
    if (p.fire) return firePreview(g, p);
    if (g === 'plinko') {
      const bg = p.rainbow ? RAINBOW : p.golf ? 'radial-gradient(circle at 35% 30%,#fff,#e6e6dc 70%,#bdbdb0)' : `radial-gradient(circle at 35% 30%,${p.h},${p.b} 60%)`;
      return `<i class="pv ball${p.golf ? ' golf' : ''}" style="background:${bg};${p.glow ? `box-shadow:0 0 18px ${p.glow}` : ''}"></i>`;
    }
    if (g === 'crash') {
      const fill = p.rainbow ? 'url(#rbw)' : p.line;
      return `<svg class="pv" viewBox="0 0 80 60" aria-hidden="true"><defs><linearGradient id="rbw"><stop offset="0" stop-color="#ff5e5e"/><stop offset=".33" stop-color="#ffd84d"/><stop offset=".66" stop-color="#3dffa2"/><stop offset="1" stop-color="#4db8ff"/></linearGradient></defs><path d="M6 54 Q36 50 52 22" fill="none" stroke="${fill}" stroke-width="4" stroke-linecap="round"/><g transform="translate(55 18) rotate(-52)"><path d="M-14 -5 L-26 0 L-14 5Z" fill="${p.fl}"/><g stroke="#101b16" stroke-width="2" stroke-linejoin="round"><path d="M-11 -5 L-19 -13 L-4 -6Z M-11 5 L-19 13 L-4 6Z" fill="${p.fin}"/><ellipse rx="15" ry="7" fill="${p.body}"/><path d="M9 -5.6 Q21 0 9 5.6Z" fill="${p.fin}"/></g><circle cx="2" cy="-1" r="2.6" fill="${p.win}"/></g></svg>`;
    }
    if (g === 'mines') return `<i class="pv tile" style="background:${p.pat ? p.pat + ',' : ''}linear-gradient(${p.t1},${p.t2});box-shadow:inset 0 -5px 0 ${p.sh}${p.glow ? `,0 0 16px ${p.glow}` : ''}">${gemSvg(p)}</i>`;
    if (g === 'pool') {
      const c = p.rainbow ? null : p.cols;
      const ball = (col, n, stripe) => `<i class="pb" style="background:${p.rainbow ? RAINBOW : stripe ? `linear-gradient(${p.base} 24%,${col} 24% 76%,${p.base} 76%)` : p.metal ? `radial-gradient(circle at 35% 30%,#fff,${col} 55%,#555)` : col};${p.glow ? `box-shadow:0 0 10px ${p.rainbow ? '#c77dff' : col}` : ''}"><b>${n}</b></i>`;
      return `<span class="pv pool">${ball(c ? c[2] : 0, 3)}${ball(c ? c[7] : 0, 8)}${ball(c ? c[0] : 0, 9, 1)}</span>`;
    }
    if (g === 'wheel') {
      const ks = [0, 1.5, 0, 2, 0, 1.2, 0, 3, 0, 1.7, 0, 29.7], seg = 100 / ks.length;
      const bg = p.rainbow ? RAINBOW : `conic-gradient(${ks.map((k, i) => `${p.pal[k]} ${i * seg}% ${(i + 1) * seg}%`).join(',')})`;
      return `<i class="pv wheel" style="background:${bg};border-color:${p.rim[1]};box-shadow:0 0 0 3px ${p.rim[0]}"></i>`;
    }
    if (g === 'hockey') {
      const bg = p.rainbow ? RAINBOW : `radial-gradient(circle,${p.m[2]} 0 22%,${p.m[0]} 23% 58%,${p.m[1]} 59%)`;
      return `<span class="pv hk"><i style="background:${bg};${p.glow ? `box-shadow:0 0 14px ${p.glow}` : ''}"></i><u style="background:${p.pk};border-color:${p.pr}"></u></span>`;
    }
    if (g === 'chess') {
      const pawn = (q, cls) => `<svg viewBox="0 0 30 40" class="${cls}" aria-hidden="true"><path d="M7 38h16l-1.5-4h-13zM9.5 34c1-5 2-9 3-13h5c1 4 2 8 3 13zM9.5 21h11l-1.6-2.5h-7.8z" fill="${q.c}" stroke="#101b16" stroke-width="1.6" stroke-linejoin="round" ${q.o ? 'fill-opacity=".7"' : ''}/><circle cx="15" cy="13" r="5.6" fill="${q.c}" stroke="#101b16" stroke-width="1.6" ${q.o ? 'fill-opacity=".7"' : ''}/><circle cx="13.2" cy="11.2" r="1.6" fill="#fff" opacity="${q.m ? .9 : .5}"/></svg>`;
      return `<span class="pv chess">${pawn(p.w, 'a')}${pawn(p.b, 'b')}</span>`;
    }
    return '';
  }
  const MOLT = 'radial-gradient(circle at 36% 32%,#fff4c2,#ffb020 26%,#ff2e4d 60%,#6a0012)';
  function firePreview(g, p) {
    if (g === 'plinko') return `<span class="pv fire fball"><i class="fl"></i><i class="pv ball" style="background:${MOLT}"></i></span>`;
    if (g === 'crash') return `<svg class="pv fire" viewBox="0 0 80 60" aria-hidden="true"><defs><linearGradient id="ftr" x1="0" x2="1"><stop offset="0" stop-color="#5a0010"/><stop offset=".55" stop-color="#ff2e4d"/><stop offset="1" stop-color="#ffd27a"/></linearGradient><radialGradient id="ffl" cx=".85" cy=".5" r=".9"><stop offset="0" stop-color="#fffbe8"/><stop offset=".3" stop-color="#ffd27a"/><stop offset=".65" stop-color="#ff6a2e"/><stop offset="1" stop-color="#c4001f" stop-opacity="0"/></radialGradient></defs><path d="M6 54 Q36 50 52 22" fill="none" stroke="url(#ftr)" stroke-width="5" stroke-linecap="round"/><g fill="#ffb020"><circle cx="20" cy="50" r="1.3"/><circle cx="33" cy="44" r="1.1"/><circle cx="41" cy="38" r="1.5" fill="#ff6a2e"/><circle cx="27" cy="53" r="1"/></g><g transform="translate(55 18) rotate(-52)"><path class="fx" d="M-13 -7 Q-26 -6 -34 0 Q-26 6 -13 7Z" fill="url(#ffl)"/><g stroke="#101b16" stroke-width="2" stroke-linejoin="round"><path d="M-11 -5 L-19 -13 L-4 -6Z M-11 5 L-19 13 L-4 6Z" fill="#ff2e4d"/><ellipse rx="15" ry="7" fill="#1a0508"/><path d="M9 -5.6 Q21 0 9 5.6Z" fill="#ff2e4d"/></g><path d="M-11 -1 L-7 1.5 L-3 -2.5 L1 2 M-5 4 L-1 1 L4 4 M5 -4 L7 -1 L11 -2.5" fill="none" stroke="#ff8a3d" stroke-width="1.3" stroke-linecap="round"/><circle cx="2" cy="-1" r="2.6" fill="#ffd84d"/></g></svg>`;
    if (g === 'mines') return `<i class="pv tile fire" style="background:${(p.pat ? p.pat + ',' : '').replace(/"/g, '&quot;')}linear-gradient(${p.t1},${p.t2});box-shadow:inset 0 -5px 0 ${p.sh},inset 0 0 14px rgba(255,90,20,.6)">${gemSvg(p)}</i>`;
    if (g === 'pool') {
      const ball = (col, n) => `<i class="pb" style="background:radial-gradient(circle at 35% 30%,#ffe9a8,${col} 45%,#2a0005);box-shadow:0 0 10px #ff3a1a"><b>${n}</b></i>`;
      return `<span class="pv pool fire"><i class="pb" style="background:radial-gradient(circle at 36% 32%,#fffbe8,#ffe08a 28%,#ff8a3d 62%,#c4280f);box-shadow:0 0 12px #ffb020"></i>${ball(p.cols[2], 3)}${ball(p.cols[0], 9)}</span>`;
    }
    if (g === 'wheel') {
      const ks = [0, 1.5, 0, 2, 0, 1.2, 0, 3, 0, 1.7, 0, 29.7], seg = 100 / ks.length;
      return `<span class="pv fire fwheel"><i class="pv wheel" style="background:radial-gradient(circle,rgba(20,0,4,.55),transparent 55%),conic-gradient(${ks.map((k, i) => `${p.pal[k]} ${i * seg}% ${(i + 1) * seg}%`).join(',')});border-color:${p.rim[1]}"></i></span>`;
    }
    if (g === 'hockey') return `<span class="pv hk fire"><i style="background:radial-gradient(circle,#fff4c2 0 8%,#ffb020 16%,#ff2e4d 30%,#6a0012 42%,#8a0018 58%,#ff2e4d 59%,#5c0010)"></i><u style="background:#120203;border-color:#ff6a2e"></u></span>`;
    if (g === 'chess') {
      const pawn = (q, cls, veins) => `<svg viewBox="0 0 30 40" class="${cls}" aria-hidden="true"><path d="M7 38h16l-1.5-4h-13zM9.5 34c1-5 2-9 3-13h5c1 4 2 8 3 13zM9.5 21h11l-1.6-2.5h-7.8z" fill="${q}" stroke="#101b16" stroke-width="1.6" stroke-linejoin="round"/><circle cx="15" cy="13" r="5.6" fill="${q}" stroke="#101b16" stroke-width="1.6"/>${veins ? '<path d="M12 15l3-2 2 3M11 30l3-4 2 2 2-5M10 36l4-2 3 2" fill="none" stroke="#ff8a3d" stroke-width="1.1" stroke-linecap="round"/>' : '<circle cx="13.2" cy="11.2" r="1.6" fill="#fff" opacity=".7"/>'}</svg>`;
      return `<span class="pv chess fire">${pawn('#b0002a', 'a')}${pawn('#0a0304', 'b', 1)}</span>`;
    }
    return '';
  }
  function itemHTML(it, big) {
    const rc = RAR[it.r].c;
    if (it.kind === 'charm') {
      const k = CHARM[it.r];
      return `<div class="ritem r${it.r}${big ? ' big' : ''}" style="--rc:${rc}"><div class="rart charm">${ART.clv}<small>${GNAME[it.g]}</small></div><b>${GNAME[it.g]} charm</b><span>+${Math.round(k.up * 100)}% wins · ${Math.round(k.cut * 100)}% back</span><i>${RAR[it.r].n}</i></div>`;
    }
    if (it.kind === 'weapon') { const w = WPID[it.id]; return `<div class="ritem wpi r${it.r}${big ? ' big' : ''}" style="--rc:${rc};--wc:${w.c}"><div class="rart wart">${wpSvg(w.id)}<small>Weapon</small></div><b>${w.n}</b><span>${w.s}</span><i>${RAR[w.r].n}</i></div>`; }
    const s = BYID[it.id];
    return `<div class="ritem r${it.r}${big ? ' big' : ''}" style="--rc:${rc}"><div class="rart">${preview(s.g, s.id)}<small>${GNAME[s.g]}</small></div><b>${s.n}</b><i>${RAR[s.r].n}</i></div>`;
  }

  /* ================= buying (shop) ================= */
  let noteTxt = '', noteK = '', noteT = 0;
  function note(t, k) { noteTxt = t; noteK = k || ''; document.querySelectorAll('.shmsg').forEach(n => { n.innerHTML = t; n.className = 'msg shmsg ' + noteK; }); clearTimeout(noteT); noteT = setTimeout(() => { noteTxt = ''; document.querySelectorAll('.shmsg').forEach(n => { n.textContent = ''; }); }, 7000); }
  function spend(cost) { const d = D(); d.S.bal = Math.round((d.S.bal - cost) * 100) / 100; d.S.spent = (Number(d.S.spent) || 0) + cost; }
  /* each crate is priced off your chips at the moment you buy it, so a bulk buy
     costs exactly what that many single buys in a row would */
  const qty = { skin: 1, charm: 1, weapon: 1 };
  function bulk(kind, n) {
    const d = D(); if (!d) return { n: 0, total: 0 };
    let bal = d.S.bal, total = 0, k = 0;
    while (k < n) { const c = unitPrice(kind, bal); if (c > bal) break; bal = Math.round((bal - c) * 100) / 100; total += c; k++; }
    return { n: k, total };
  }
  const maxBuy = kind => bulk(kind, Math.max(0, 9999 - inv().cr[kind])).n;
  function buyCrate(kind, n) {
    const d = D(); if (!d) return; d.wake();
    const want = Math.max(1, Math.floor(Number(n) || 1)), cost = cratePrice(kind);
    if (cost > d.S.bal) { note(`You need ${d.fmt(cost)} chips for that crate.`, 'l'); return; }
    const v = inv(), r = bulk(kind, Math.min(want, 9999 - v.cr[kind]));
    if (!r.n) { note('Your inventory is full of those crates. Open some first.', 'l'); return; }
    spend(r.total); v.cr[kind] += r.n;
    d.save(); d.balUI('down'); d.tone(660, .08, 'triangle', .05); setTimeout(() => d.tone(880, .1, 'triangle', .05), 80);
    const nm = CNAME[kind];
    note(`${r.n === 1 ? nm : `${r.n.toLocaleString()} ${nm}s`} added to your inventory for ${d.fmt(r.total)} chips. <a href="#inventory">Open ${r.n === 1 ? 'it' : 'them'} →</a>`, 'w');
    qty[kind] = 1; refresh();
  }
  function qtyUI(kind, q, from) {
    const box = document.querySelector(`#storeV .bulk[data-kind="${kind}"]`); if (!box) return;
    const mx = Number(box.dataset.max) || 1; q = Math.max(1, Math.min(mx, Math.floor(Number(q) || 1))); qty[kind] = q;
    const r = box.querySelector('[data-qr]'), nb = box.querySelector('[data-qn]');
    if (from !== 'r') r.value = q; if (from !== 'n') nb.value = q;
    r.style.setProperty('--p', mx > 1 ? ((q - 1) / (mx - 1) * 100) + '%' : '100%');
    const t = bulk(kind, q); box.querySelector('[data-buy]').innerHTML = `Buy ${q.toLocaleString()} for ${D().fmt(t.total)} chips`;
  }
  document.addEventListener('input', e => {
    const t = e.target; if (!t.closest || !t.closest('#storeV .bulk')) return;
    const kind = t.closest('.bulk').dataset.kind;
    if (t.matches('[data-qr]')) qtyUI(kind, t.value, 'r');
    else if (t.matches('[data-qn]') && t.value !== '') qtyUI(kind, t.value, 'n');
  });
  document.addEventListener('change', e => { const t = e.target; if (t.matches && t.matches('#storeV .bulk [data-qn]')) qtyUI(t.closest('.bulk').dataset.kind, t.value); });
  document.addEventListener('keydown', e => { const t = e.target; if (e.key === 'Enter' && t.matches && t.matches('#storeV .bulk [data-qn]')) { e.preventDefault(); const k = t.closest('.bulk').dataset.kind; qtyUI(k, t.value); buyCrate(k, qty[k]); } });
  function buyPot(lv) {
    const d = D(); if (!d) return; d.wake();
    const P = POTS[lv - 1], cost = price(P.pct);
    if (d.S.bal < 1 || cost > d.S.bal) { note('Not enough chips for that potion.', 'l'); return; }
    const v = inv(); spend(cost); v.pt[lv]++;
    d.save(); d.balUI('down'); d.tone(520, .1, 'sine', .05);
    note(`${P.n} added to your inventory. <a href="#inventory">Drink it there →</a>`, 'w'); refresh();
  }

  /* ================= using (inventory) ================= */
  /* one luck potion at a time: the next can only be drunk once the active one runs out */
  function drink(lv) {
    const d = D(), v = inv(), P = POTS[lv - 1]; if (!v.pt[lv]) return;
    if (v.pot) { note(`Your ${POTS[v.pot.lv - 1].n} is still active (${v.pot.left} openings left). Only one potion can be active at a time.`, 'l'); return; }
    v.pt[lv]--; v.pot = { lv, left: potRolls() };
    d.save(); d.winSound();
    note(`${P.n} active: +${P.boost * 100}% luck on your next ${potRolls()} crate openings.`, 'w'); refresh();
  }
  function buyPass(id) {
    const d = D(), v = inv(), g = GPS.find(x => x.id === id); if (!d || !g || v.gp[id]) return; d.wake();
    if (g.cost > d.S.bal) { note(`You need ${d.fmt(g.cost)} chips for ${g.n}.`, 'l'); return; }
    spend(g.cost); v.gp[id] = 1; v.opt[id] = 1; d.save(); d.balUI('down'); d.winSound();
    note(`${g.n} unlocked and switched on. Flip it off any time in the shop or your inventory.`, 'w'); refresh();
  }
  function togglePass(id) { const d = D(), v = inv(); if (!v.gp[id]) return; if (v.opt[id]) delete v.opt[id]; else v.opt[id] = 1; d.save(); d.tone(v.opt[id] ? 760 : 420, .06, 'triangle', .05); refresh(); }
  const autoSkip = () => !!inv().opt.skip;
  function buyStyle(id) {
    const d = D(), v = inv(), x = PSID[id]; if (!d || !x || v.ps.includes(id)) return; d.wake();
    if (x.cost > d.S.bal) { note(`You need ${d.fmt(x.cost)} chips for the ${x.n} style.`, 'l'); return; }
    spend(x.cost); v.ps.push(id); v.pf.st = id; d.save(); d.balUI('down'); d.winSound();
    note(`${x.n} profile style unlocked and equipped. <a href="#profile">See your profile →</a>`, 'w'); refresh();
  }
  function equip(id) {
    const d = D(), v = inv(), s = BYID[id];
    if (id === 'wp-none') { v.we = ''; d.save(); note('Weapon put away.', 'w'); refresh(); return; }
    if (WPID[id]) { if (!v.wp.includes(id)) return; v.we = id; d.save(); d.tone(880, .07, 'triangle', .05); note(`${WPID[id].n} equipped. ${WPID[id].d}.`, 'w'); refresh(); return; }
    if (id.startsWith('def-')) { const g = id.slice(4); delete v.eq[g]; d.save(); afterEquip(g); note(`Classic look back on for ${GNAME[g]}.`, 'w'); return; }
    if (!s || !v.sk.includes(id)) return;
    v.eq[s.g] = id; d.save(); afterEquip(s.g); note(`${s.n} equipped for ${GNAME[s.g]}.`, 'w');
  }
  function afterEquip(g) { if (g === 'chess' && window.CH && CH.skin) CH.skin(); if (g === 'mines' && window.SHOPHOOK) SHOPHOOK.mines(); refresh(); }

  /* ================= opening: full-screen roll (1 or 5 reels) ================= */
  let modal = null, busy = false, skipFn = null, lastKind = 'skin', cut = null;
  function modalEl() {
    if (modal) return modal;
    modal = document.createElement('div'); modal.id = 'crModal'; modal.className = 'crm'; modal.hidden = true;
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'crTitle');
    modal.innerHTML = '<div class="crbox"><h2 id="crTitle"></h2><p class="crsub" id="crSub"></p><div class="reels" id="reels"></div><div class="rres" id="rRes"></div><div class="crbtns" id="crBtns"></div></div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', e => {
      const t = e.target.closest('[data-m]'); if (!t) return;
      const a = t.dataset.m;
      if (a === 'skip') skipFn && skipFn();
      else if (a === 'close') closeModal();
      else if (a === 'again') openCrate(lastKind, Number(t.dataset.n) || 1);
      else if (a === 'auto') { togglePass('skip'); t.setAttribute('aria-pressed', String(autoSkip())); t.querySelector('b').textContent = autoSkip() ? 'On' : 'Off'; }
      else if (a === 'eq') { equip(t.dataset.id); t.textContent = 'Equipped'; t.disabled = true; }
    });
    return modal;
  }
  function closeModal() { if (busy || cut) return; const m = modalEl(); m.hidden = true; document.body.classList.remove('crlock'); refresh(); }
  addEventListener('keydown', e => {
    if (cut) { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); cut.end(); } return; }
    if (e.key === 'Escape' && viewer && !viewer.hidden) { closeView(); return; }
    if (!modal || modal.hidden) return;
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { if (busy) { e.preventDefault(); skipFn && skipFn(); } else if (e.key === 'Escape') closeModal(); }
  });
  const rollItem = (kind, r) => kind === 'skin' ? { kind: 'skin', r, id: pickSkin(r).id } : kind === 'weapon' ? { kind: 'weapon', r, id: pickWpn(r).id } : pickCharm(r);
  function openCrate(kind, n) {
    const d = D(); if (!d || busy || cut) return; d.wake();
    const v = inv(); if (!v.cr[kind]) { note('No crates of that kind left. Buy more in the Casino Shop.', 'l'); return; }
    n = Math.max(1, Math.min(5, Math.floor(n) || 1, v.cr[kind]));
    const P = v.pot ? POTS[v.pot.lv - 1] : null, L0 = luck(), wins = [], W = myWp();
    let kept = 0; const fr = wb('free');
    for (let i = 0; i < n; i++) {
      const L = luck(); v.cr[kind]--; v.st[kind]++;
      if (fr && Math.random() < fr) { v.cr[kind]++; kept++; }
      if (v.pot) { v.pot.left--; if (v.pot.left <= 0) v.pot = null; }
      const w = rollItem(kind, rollRar(L, kind)); wins.push(w); if (w.r > v.st.best) v.st.best = w.r;
    }
    d.save(); busy = true; lastKind = kind;
    if (kept && d.ctoast) setTimeout(() => d.ctoast(`${W ? W.n : 'Weapon'}: ${kept === 1 ? 'that crate was' : kept + ' crates were'} free`, W ? W.c : '#29d3ff', '🔱'), 400);
    const m = modalEl(), box = $('reels'), res = $('rRes'), multi = n > 1;
    const what = CNAME[kind];
    $('crTitle').textContent = multi ? `Opening ${n} ${what}s` : `Opening a ${what}`;
    $('crSub').textContent = [P ? `${P.n} active: +${P.boost * 100}% luck${v.pot ? '' : ' (it ran out during this opening)'}` : '', W && W.b.luck ? `${W.n}: +${W.b.luck * 100}% luck` : ''].filter(Boolean).join(' · ');
    m.classList.toggle('charm', kind === 'charm'); m.classList.toggle('wpn', kind === 'weapon'); m.classList.remove('hit'); delete m.dataset.r; m.hidden = false; document.body.classList.add('crlock');
    res.innerHTML = ''; res.className = 'rres';
    $('crBtns').innerHTML = '<button class="vsb ghost crskip" data-m="skip">Skip animation</button>';
    const N = multi ? 46 : 56, at = multi ? 38 : 48;
    box.className = 'reels' + (multi ? ' multi' : '');
    box.innerHTML = wins.map(() => '<div class="reel"><div class="rstrip"></div><i class="rmark"></i></div>').join('');
    const strips = [...box.querySelectorAll('.rstrip')];
    strips.forEach((st, i) => { const list = []; for (let k = 0; k < N; k++) list.push(k === at ? wins[i] : rollItem(kind, rollRar(L0, kind))); st.innerHTML = list.map(it => itemHTML(it)).join(''); st.style.transform = 'translate3d(0,0,0)'; });
    requestAnimationFrame(() => {
      /* offset sizes ignore the box's pop-in scale, so the stop lands on the prize */
      const view = box.querySelector('.reel').clientWidth, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const R = strips.map((st, i) => { const prize = st.children[at], cw = st.children[1].offsetLeft - st.children[0].offsetLeft;
        return { st, cw, last: -1, target: prize.offsetLeft + prize.offsetWidth / 2 - view / 2 + (Math.random() - .5) * prize.offsetWidth * .7, dur: calm ? 600 : (multi ? 4200 + i * 380 : 5600) }; });
      const t0 = performance.now(); let done = false;
      const finish = () => {
        if (done) return; done = true; skipFn = null;
        R.forEach(r => { r.st.style.transform = `translate3d(${-r.target}px,0,0)`; r.st.children[at].classList.add('won'); });
        award(wins);
      };
      skipFn = finish;
      if (autoSkip()) { finish(); return; }
      const step = now => {
        if (done) return; let all = true;
        R.forEach((r, i) => {
          const t = Math.min(1, (now - t0) / r.dur), x = r.target * (1 - Math.pow(1 - t, 4.2)); if (t < 1) all = false;
          r.st.style.transform = `translate3d(${-x}px,0,0)`;
          const idx = Math.floor((x + view / 2) / r.cw);
          if (idx !== r.last) { r.last = idx; if (t < 1 && (i === 0 || !multi || i === R.length - 1)) d.tone(900 + Math.random() * 200 + i * 40, .025, 'square', .018); }
          if (t >= 1 && !r.landed) { r.landed = 1; r.st.children[at].classList.add('won'); if (multi) d.tone(600 + wins[i].r * 120, .08, 'triangle', .04); }
        });
        if (!all) requestAnimationFrame(step); else finish();
      };
      requestAnimationFrame(step);
    });
  }
  /* hands out one prize; returns what happened to it */
  function grant(win) {
    const d = D(), v = inv();
    if (win.r === SECRET && (win.kind === 'skin' || win.kind === 'weapon')) setTimeout(() => title(win.kind === 'skin' ? 'chosen' : 'void'), 0);
    if (win.kind === 'skin') {
      const s = BYID[win.id];
      if (v.sk.includes(s.id)) { const back = dupeAmt(); d.S.bal += back; return { dup: back }; }
      v.sk.push(s.id); return { fresh: 1 };
    }
    if (win.kind === 'weapon') {
      if (v.wp.includes(win.id)) { const back = dupeAmt('weapon'); d.S.bal += back; return { dup: back }; }
      v.wp.push(win.id); if (!v.we) v.we = win.id; return { fresh: 1, auto: v.we === win.id };
    }
    const l = v.ch[win.g] || (v.ch[win.g] = []);
    l.push({ r: win.r, left: charmPlays() }); l.sort((a, b) => b.r - a.r || a.left - b.left);
    return {};
  }
  function award(wins) {
    const d = D(), v = inv(), res = $('rRes'), out = wins.map(grant), best = wins.reduce((a, w) => w.r > a.r ? w : a, wins[0]), rc = RAR[best.r].c;
    let eqBtn = '';
    if (wins.length === 1) {
      const win = wins[0], o = out[0]; let msg;
      if (win.kind === 'skin') {
        const s = BYID[win.id];
        if (o.dup) msg = `<b style="color:${rc}">${RAR[s.r].n}</b> ${GNAME[s.g]} skin: <b>${s.n}</b>.<br>You already own it, so you get <b>${d.fmt(o.dup)}</b> chips instead.`;
        else { msg = `<b style="color:${rc}">${RAR[s.r].n}!</b> New ${GNAME[s.g]} skin: <b>${s.n}</b>`; eqBtn = `<button class="vsb ok" data-m="eq" data-id="${s.id}">Equip it</button>`; }
      } else if (win.kind === 'weapon') {
        const w = WPID[win.id];
        if (o.dup) msg = `<b style="color:${rc}">${RAR[w.r].n}</b> weapon: <b>${w.n}</b>.<br>You already own it, so you get <b>${d.fmt(o.dup)}</b> chips instead.`;
        else { msg = `<b style="color:${rc}">${RAR[w.r].n}!</b> New weapon: <b>${w.n}</b><br>${w.d}.${o.auto ? ' Equipped.' : ''}`; if (!o.auto) eqBtn = `<button class="vsb ok" data-m="eq" data-id="${w.id}">Equip it</button>`; }
      } else { const k = CHARM[win.r]; msg = `<b style="color:${rc}">${RAR[win.r].n}</b> ${GNAME[win.g]} charm<br><b>+${Math.round(k.up * 100)}%</b> on wins and <b>${Math.round(k.cut * 100)}%</b> of losses back for your next ${charmPlays()} ${GNAME[win.g]} bets.`; }
      res.innerHTML = msg; res.className = 'rres on';
    } else {
      const chips = out.reduce((a, o) => a + (o.dup || 0), 0), fresh = out.filter(o => o.fresh).length;
      const cells = wins.map((w, i) => { const o = out[i], tag = w.kind === 'charm' ? `<em class="mt">+${charmPlays()} plays</em>` : o.dup ? `<em class="mt dup">Dupe · +${d.fmt(o.dup)}</em>` : `<em class="mt new">New!</em>`;
        return `<div class="mcell">${itemHTML(w)}${tag}${o.fresh ? `<button class="vsb ok sm" data-m="eq" data-id="${w.id}">Equip</button>` : ''}</div>`; }).join('');
      const noun = wins[0].kind === 'weapon' ? 'weapon' : 'skin';
      const sum = wins[0].kind !== 'charm' ? `${fresh} new ${noun}${fresh === 1 ? '' : 's'}${chips ? ` · ${d.fmt(chips)} chips back for duplicates` : ''}` : `${wins.length} charms added to your boosts`;
      $('reels').classList.add('fin'); res.innerHTML = `<div class="mres">${cells}</div><p class="msum">Best pull: <b style="color:${rc}">${RAR[best.r].n}</b> · ${sum}</p>`; res.className = 'rres on multi';
    }
    res.style.setProperty('--rc', rc);
    d.save(); d.balUI(); busy = false;
    const left = v.cr[wins[0].kind];
    const autoBtn = v.gp.skip ? `<button class="vsb ghost autob" data-m="auto" aria-pressed="${autoSkip()}">Auto Skip <b>${autoSkip() ? 'On' : 'Off'}</b></button>` : '';
    $('crBtns').innerHTML = eqBtn + (left >= 2 ? `<button class="vsb" data-m="again" data-n="5">Open ${Math.min(5, left)} more</button>` : '') + (left ? `<button class="vsb" data-m="again" data-n="1">Open another (${left} left)</button>` : '') + autoBtn + '<button class="vsb ghost" data-m="close">Close</button>';
    const m = modalEl(); m.classList.toggle('hit', best.r >= MYTHIC); m.dataset.r = best.r;
    const party = () => {
      const r = best.r;
      if (r >= 3) { d.winSound(); const b = $('reels').getBoundingClientRect(); d.burst(b.left + b.width / 2, b.top + b.height / 2, r >= MYTHIC ? 260 : r === 4 ? 120 : 60, r === SECRET ? ['#c6f42d', '#3dffa2', '#ffffff', '#0b0b0b', '#18b46c'] : r === MYTHIC ? ['#ff2e4d', '#ffb020', '#ff6a2e', '#ffd27a', '#1a0204'] : [rc, '#ffffff', '#3dffa2'], 'confetti', 420); if (r >= MYTHIC) setTimeout(() => d.winSound(), 350); }
      else if (r >= 1) d.winSound(); else d.tone(520, .12, 'triangle', .05);
    };
    if (best.r >= MYTHIC) cutscene(best, party); else party();
    pill(); refresh();
  }

  /* ================= the Mythic (and Secret) cutscene ================= */
  /* the Secret pull: a vault door unlocks, code rain, a glitching word and a decoded name */
  function secretScene(win, after) {
    const d = D(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sk = win.kind === 'skin' ? BYID[win.id] : null, wp = win.kind === 'weapon' ? WPID[win.id] : null, name = sk ? sk.n : wp ? wp.n : `${GNAME[win.g]} charm`, game = sk ? GNAME[sk.g] : wp ? 'Weapon' : 'Charm';
    const el = document.createElement('div'); el.className = 'scut';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `Secret pull: ${name}`);
    const bolts = Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45})"><rect class="sc-bolt" x="-8" y="-160" width="16" height="34" rx="5"/></g>`).join('');
    const notch = Array.from({ length: 48 }, (_, i) => `<rect x="-1.6" y="-174" width="3.2" height="${i % 4 ? 7 : 14}" transform="rotate(${i * 7.5})"/>`).join('');
    const orbit = Array.from({ length: 16 }, (_, i) => `<i style="--a:${(i * 22.5).toFixed(1)}deg;--z:${1 + (i % 3) * .5}"></i>`).join('');
    el.innerHTML = `<canvas class="sc-rain"></canvas><div class="sc-vig"></div>
      <div class="sc-door"><svg viewBox="-180 -180 360 360" aria-hidden="true"><circle r="176" class="sc-ring"/><g class="sc-notch">${notch}</g><circle r="152" class="sc-face"/><g class="sc-bolts">${bolts}</g><circle r="118" class="sc-inner"/>
        <g class="sc-wheel"><circle r="78" class="sc-wr"/>${[0, 60, 120].map(a => `<rect x="-7" y="-100" width="14" height="200" rx="7" transform="rotate(${a})"/>`).join('')}<circle r="30" class="sc-hub"/><text y="8" text-anchor="middle">DF</text></g></svg>
        <p class="sc-lbl">Dead Fresh Vault</p></div>
      <div class="sc-flash"></div><div class="sc-wave"></div><div class="sc-wave b"></div>
      <div class="sc-stage"><p class="sc-pre"></p><h2 class="sc-word" data-t="SECRET">${'SECRET'.split('').map((c, i) => `<span style="--i:${i}">${c}</span>`).join('')}</h2>
        <div class="sc-cardw"><div class="sc-orbit">${orbit}</div><div class="sc-card">${itemHTML(win)}</div></div>
        <p class="sc-name">&nbsp;</p><p class="sc-odds">${game} · ${wp ? '0.002% · 1 in 50,000' : '0.01% · 1 in 10,000'}</p><p class="sc-tap">Tap anywhere to continue</p></div><div class="sc-scan"></div>`;
    document.body.appendChild(el); document.body.classList.add('crlock');
    // code rain
    const cv = el.querySelector('.sc-rain'), g = cv.getContext('2d'), dpr = Math.min(1.5, devicePixelRatio || 1);
    const fit = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
    fit(); addEventListener('resize', fit);
    const FS = 18 * dpr, GL = 'DEADFRESHCARLTON0123456789$◆', cols = Array.from({ length: Math.ceil(cv.width / FS) }, () => ({ y: -Math.random() * 40, v: .35 + Math.random() * .6 }));
    let raf = 0, rain = false;
    const tick = () => {
      g.fillStyle = 'rgba(1,6,3,.16)'; g.fillRect(0, 0, cv.width, cv.height); g.font = `700 ${FS}px Rubik,monospace`;
      cols.forEach((c, i) => { const ch = GL[Math.floor(Math.random() * GL.length)], y = c.y * FS;
        g.fillStyle = '#eaffd0'; g.fillText(ch, i * FS, y); g.fillStyle = Math.random() < .5 ? 'rgba(61,255,162,.75)' : 'rgba(198,244,45,.7)'; g.fillText(GL[Math.floor(Math.random() * GL.length)], i * FS, y - FS);
        c.y += c.v; if (y > cv.height && Math.random() > .97) c.y = -Math.random() * 10; });
      raf = requestAnimationFrame(tick);
    };
    // decode: random glyphs settle into the real text
    const decode = (node, text, ms) => { const t0 = performance.now(), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&';
      const step = now => { const k = Math.min(1, (now - t0) / ms), n = Math.floor(text.length * k);
        node.textContent = text.slice(0, n) + text.slice(n).replace(/\S/g, () => A[Math.floor(Math.random() * A.length)]); if (k < 1 && node.isConnected) requestAnimationFrame(step); else node.textContent = text; };
      requestAnimationFrame(step); };
    const T = []; let stage = 0, ended = false, tickI = 0;
    const FX = {
      1: () => { tickI = setInterval(() => d.tone(1700 + Math.random() * 300, .015, 'square', .018), 85); },
      2: () => { clearInterval(tickI); d.tone(55, .5, 'sine', .16); d.tone(95, .18, 'square', .04); },
      3: () => { d.tone(120, .7, 'sawtooth', .03); d.tone(240, .5, 'triangle', .05); if (!rain) { rain = true; tick(); } },
      4: () => { decode(el.querySelector('.sc-pre'), 'Access granted', 600); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => d.tone(f, .5, 'triangle', .05), i * 70)); },
      5: () => { d.tone(1568, .25, 'sine', .04); setTimeout(() => d.tone(2093, .3, 'sine', .035), 90); },
      6: () => { decode(el.querySelector('.sc-name'), name, 900); },
      7: () => {}
    };
    const go = k => { for (let j = stage + 1; j <= k; j++) { el.classList.add('s' + j); FX[j](); } stage = Math.max(stage, k); };
    const at = (ms, k) => T.push(setTimeout(() => go(k), ms));
    if (calm) { el.classList.add('fast'); go(7); clearInterval(tickI); }
    else { requestAnimationFrame(() => go(1)); at(1250, 2); at(1650, 3); at(1950, 4); at(2550, 5); at(2900, 6); at(3500, 7); }
    const end = () => {
      if (ended) return;
      if (stage < 7) { T.forEach(clearTimeout); el.classList.add('fast'); go(7); clearInterval(tickI); el.querySelector('.sc-name').textContent = name; el.querySelector('.sc-pre').textContent = 'Access granted'; return; }
      ended = true; T.forEach(clearTimeout); clearInterval(tickI); el.classList.add('out'); cut = null;
      setTimeout(() => { cancelAnimationFrame(raf); removeEventListener('resize', fit); el.remove(); if (modal && !modal.hidden) document.body.classList.add('crlock'); after && after(); }, 380);
    };
    cut = { end };
    el.addEventListener('click', end);
  }
  function cutscene(win, after) {
    if (win.r === SECRET) return secretScene(win, after);
    const d = D(), sec = win.r === SECRET, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.createElement('div'); el.className = 'mcut' + (sec ? ' sec' : '') + (calm ? ' calm' : '');
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `${RAR[win.r].n} pull`);
    const name = win.kind === 'skin' ? `${BYID[win.id].n} · ${GNAME[BYID[win.id].g]}` : win.kind === 'weapon' ? `${WPID[win.id].n} · Weapon` : `${GNAME[win.g]} charm`;
    const embers = Array.from({ length: 34 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;--d:${(1.6 + Math.random() * 2.4).toFixed(2)}s;--w:${(-.4 - Math.random() * 3).toFixed(2)}s;--x:${((Math.random() - .5) * 120).toFixed(0)}px;--s:${(2 + Math.random() * 4).toFixed(1)}px"></i>`).join('');
    el.innerHTML = `<div class="mc-rays"></div><div class="mc-glow"></div><div class="mc-emb">${embers}</div>
      <div class="mc-half a"></div><div class="mc-half b"></div>
      <svg class="mc-slash" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M-5 82 L105 18"/></svg>
      <div class="mc-flash"></div>
      <div class="mc-stage"><p class="mc-pre">${sec ? 'You found it' : 'Unbelievable pull'}</p><h2 class="mc-word" data-t="${RAR[win.r].n.toUpperCase()}">${RAR[win.r].n.toUpperCase()}</h2>
        <div class="mc-card">${itemHTML(win)}</div><p class="mc-name">${d.esc ? d.esc(name) : name}</p><p class="mc-odds">${RAR[win.r].w}% chance</p><p class="mc-tap">Tap anywhere to continue</p></div>`;
    document.body.appendChild(el); document.body.classList.add('crlock');
    // sound: a low hit, a rising sweep, then the reveal
    d.tone(70, .5, 'sine', .12); d.tone(110, .35, 'sawtooth', .03);
    const T = [];
    T.push(setTimeout(() => { d.tone(sec ? 180 : 140, .5, 'sawtooth', .025); d.tone(sec ? 360 : 280, .6, 'triangle', .04); }, 420));
    T.push(setTimeout(() => { d.tone(sec ? 990 : 880, .18, 'triangle', .06); d.tone(sec ? 1320 : 1175, .3, 'triangle', .05); }, 1050));
    let ended = false, ready = false;
    T.push(setTimeout(() => { ready = true; }, calm ? 200 : 1300));
    const end = () => {
      if (ended) return; if (!ready) { el.classList.add('fast', 'done'); ready = true; return; }
      ended = true; T.forEach(clearTimeout); el.classList.add('out'); cut = null;
      setTimeout(() => { el.remove(); if (modal && !modal.hidden) document.body.classList.add('crlock'); after && after(); }, 380);
    };
    cut = { end };
    el.addEventListener('click', end);
    T.push(setTimeout(() => { if (!ended) el.classList.add('done'); }, 1600));
    requestAnimationFrame(() => el.classList.add('wgo'));
  }

  /* ================= crate contents viewer (Secret stays hidden) ================= */
  let viewer = null, viewBack = null;
  const MYSTERY = sub => `<div class="ritem r${SECRET} mys" style="--rc:${RAR[SECRET].c}"><div class="rart"><span class="qm">?</span></div><b>???</b><span>${sub}</span><i>${RAR[SECRET].n}</i></div>`;
  function viewCrate(kind) {
    const d = D(); if (!d) return;
    const v = inv(), L = luck(), o = odds(L, kind);
    if (!viewer) {
      viewer = document.createElement('div'); viewer.id = 'crView'; viewer.className = 'crm cview'; viewer.hidden = true;
      viewer.setAttribute('role', 'dialog'); viewer.setAttribute('aria-modal', 'true'); viewer.setAttribute('aria-labelledby', 'cvTitle');
      document.body.appendChild(viewer);
      viewer.addEventListener('click', e => { if (e.target === viewer || e.target.closest('[data-vclose]')) closeView(); else { const sw = e.target.closest('[data-vkind]'); if (sw) viewCrate(sw.dataset.vkind); } });
    }
    const pct = k => pctS(o[k]) + '%';
    const tiers = RAR.map((r, k) => {
      let cards;
      if (k === SECRET) cards = kind !== 'charm' ? MYSTERY('Hidden until pulled') : MYSTERY('+???% wins · ???% back');
      else if (kind === 'weapon') cards = WPN.filter(w => w.r === k).map(w => itemHTML({ kind: 'weapon', r: k, id: w.id }).replace('<div class="ritem', `<div class="ritem${v.wp.includes(w.id) ? ' owned' : ''}`)).join('');
      else if (kind === 'skin') cards = SK.filter(s => s.r === k).map(s => itemHTML({ kind: 'skin', r: k, id: s.id }).replace('<div class="ritem', `<div class="ritem${v.sk.includes(s.id) ? ' owned' : ''}`)).join('');
      else cards = `<div class="ritem r${k}" style="--rc:${r.c}"><div class="rart charm">${ART.clv}<small>Any game</small></div><b>${r.n} charm</b><span>+${Math.round(CHARM[k].up * 100)}% wins · ${Math.round(CHARM[k].cut * 100)}% back</span><i>${r.n}</i></div>`;
      const pool = kind === 'weapon' ? WPN : SK, nk = pool.filter(s => s.r === k).length;
      const each = kind !== 'charm' && k !== SECRET && nk > 1 ? ` · ${(o[k] * 100 / nk).toFixed(o[k] < .1 ? 3 : 2)}% each` : '';
      return `<section class="cvt r${k}" style="--rc:${r.c}"><h3><i></i>${r.n}<b>${pct(k)}</b><small>${each}</small></h3><div class="cvgrid">${cards}</div></section>`;
    }).join('');
    const charmRow = kind !== 'charm' ? '' : RAR.map((r, k) => `<div class="cvcol r${k}" style="--rc:${r.c}"><h3><i></i>${r.n}<b>${pct(k)}</b></h3>${k === SECRET ? MYSTERY('+???% wins · ???% back') : `<div class="ritem r${k}" style="--rc:${r.c}"><div class="rart charm">${ART.clv}<small>Any game</small></div><b>${r.n} charm</b><span>+${Math.round(CHARM[k].up * 100)}% wins · ${Math.round(CHARM[k].cut * 100)}% back</span><i>${r.n}</i></div>`}</div>`).join('');
    const owned = SK.filter(s => s.r !== SECRET && v.sk.includes(s.id)).length, shown = SK.filter(s => s.r !== SECRET).length;
    viewer.classList.toggle('charm', kind === 'charm'); viewer.classList.toggle('wpn', kind === 'weapon');
    viewer.innerHTML = `<div class="crbox cvbox">
      <button class="cvx" data-vclose aria-label="Close">×</button>
      <h2 id="cvTitle">${CNAME[kind]}: what's inside</h2>
      <div class="cvsw">${['skin', 'charm', 'weapon'].map(k => `<button data-vkind="${k}" aria-pressed="${kind === k}">${CNAME[k]}</button>`).join('')}</div>
      <p class="crsub">${kind === 'weapon' ? `One weapon per crate. Equip one at a time: it gives a passive boost across the casino and plays its finisher when you win a party game. Duplicates pay ${d.fmt(dupeAmt('weapon'))} chips.` : kind === 'skin' ? `One skin per crate, for any of the 7 tables. You own ${owned} of the ${shown} you can see. Duplicates pay ${d.fmt(dupeAmt())} chips.` : `One charm per crate. Its game is picked at random from: ${CGAMES.map(g => GNAME[g]).join(', ')}. It lasts ${charmPlays()} bets there.`}<br>${L ? `Odds include +${Math.round(L * 100)}% luck${v.pot ? ` from your ${POTS[v.pot.lv - 1].n}` : ''}${wb('luck') ? `${v.pot ? ' and' : ' from'} your ${myWp().n}` : ''}.` : 'Odds without a luck potion. A potion raises the rarer tiers.'}</p>
      <div class="cvbody">${kind === 'charm' ? `<div class="cvrow">${charmRow}</div>` : tiers}</div>
      <div class="crbtns"><button class="vsb ghost" data-vclose>Close</button></div></div>`;
    if (viewer.hidden) { viewBack = document.activeElement; viewer.hidden = false; document.body.classList.add('crlock'); }
    const x = viewer.querySelector('.cvx'); x && x.focus();
  }
  function closeView() { if (!viewer) return; viewer.hidden = true; if (!modal || modal.hidden) document.body.classList.remove('crlock'); if (viewBack && viewBack.isConnected) viewBack.focus(); }

  /* ================= pages ================= */
  let page = '', tab = 'all', stab = 'crates', itab = 'crates';
  try { const x = localStorage.getItem('dfc-itab'); if (['crates', 'boosts', 'weapons', 'skins', 'titles'].includes(x)) itab = x; } catch (e) {}
  try { const x = localStorage.getItem('dfc-stab'); if (['crates', 'potions', 'passes', 'styles'].includes(x)) stab = x; } catch (e) {}
  const STABS = [
    ['crates', 'Crates', '<path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5z"/><path d="M3 8.5 12 13l9-4.5M12 13v7"/>'],
    ['potions', 'Potions', '<path d="M9.5 3h5M10 3v5.2L5.6 16.4A3 3 0 0 0 8.2 21h7.6a3 3 0 0 0 2.6-4.6L14 8.2V3"/><path d="M7.5 14h9"/>'],
    ['passes', 'Game passes', '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M15 6v12" stroke-dasharray="2 2"/><path d="M7 10.5h4M7 13.5h3"/>'],
    ['styles', 'Profile styles', '<circle cx="12" cy="9" r="3.5"/><path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5"/><path d="M18.5 3.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7L16 6l1.7-.8z"/>']
  ];
  const ITABS = [
    ['crates', 'Crates', '<path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5z"/><path d="M3 8.5 12 13l9-4.5M12 13v7"/>'],
    ['boosts', 'Potions & boosts', '<path d="M9.5 3h5M10 3v5.2L5.6 16.4A3 3 0 0 0 8.2 21h7.6a3 3 0 0 0 2.6-4.6L14 8.2V3"/><path d="M7.5 14h9"/>'],
    ['weapons', 'Weapons', '<path d="M14.5 4.5 20 3l-1.5 5.5-9 9-3-3z"/><path d="m6.5 14.5-2 2 3 3 2-2M4.5 16.5 3 21l4.5-1.5"/>'],
    ['skins', 'Skins', '<path d="M8 3.5 4 6l1.6 4 1.9-.8V20.5h9V9.2l1.9.8L20 6l-4-2.5c-.6 1.5-2 2.5-4 2.5S8.6 5 8 3.5z"/>'],
    ['titles', 'Titles', '<path d="M7 4h10v4.5a5 5 0 0 1-10 0z"/><path d="M12 13.5V17M8.5 20.5h7l-.7-3.5H9.2z"/>']
  ];
  /* painted item art: 3/4 angles, bevels, halftone shading, thin outlines. Shared gradients live in one hidden <svg id=artdefs>. */
  const ART = {"DEFS": "<svg id=\"artdefs\" width=\"0\" height=\"0\" style=\"position:absolute;width:0;height:0;overflow:hidden\" aria-hidden=\"true\" focusable=\"false\"><defs><filter id=\"a-ol\" x=\"-15%\" y=\"-15%\" width=\"130%\" height=\"130%\"><feMorphology in=\"SourceAlpha\" operator=\"dilate\" radius=\"2.2\" result=\"d\"/><feFlood flood-color=\"#120a05\"/><feComposite in2=\"d\" operator=\"in\" result=\"o\"/><feMerge><feMergeNode in=\"o\"/><feMergeNode in=\"SourceGraphic\"/></feMerge></filter><filter id=\"a-gw\" x=\"-60%\" y=\"-60%\" width=\"220%\" height=\"220%\"><feGaussianBlur stdDeviation=\"3\" result=\"b\"/><feMerge><feMergeNode in=\"b\"/><feMergeNode in=\"SourceGraphic\"/></feMerge></filter><filter id=\"a-sb\" x=\"-50%\" y=\"-50%\" width=\"200%\" height=\"200%\"><feGaussianBlur stdDeviation=\"2.4\"/></filter><pattern id=\"a-ht\" width=\"3.6\" height=\"3.6\" patternUnits=\"userSpaceOnUse\" patternTransform=\"rotate(30)\"><circle cx=\"1.8\" cy=\"1.8\" r=\".95\" fill=\"#000\" opacity=\".5\"/></pattern><pattern id=\"a-hl\" width=\"3.6\" height=\"3.6\" patternUnits=\"userSpaceOnUse\" patternTransform=\"rotate(30)\"><circle cx=\"1.8\" cy=\"1.8\" r=\".8\" fill=\"#fff\" opacity=\".55\"/></pattern><linearGradient id=\"a-gold\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#fff6c4\"/><stop offset=\"0.3\" stop-color=\"#ffd84d\"/><stop offset=\"0.62\" stop-color=\"#d89a1a\"/><stop offset=\"1\" stop-color=\"#7a4a08\"/></linearGradient><linearGradient id=\"a-goldv\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#fff6c4\"/><stop offset=\"0.35\" stop-color=\"#f6c23a\"/><stop offset=\"1\" stop-color=\"#8a560a\"/></linearGradient><linearGradient id=\"a-goldd\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#d89a1a\"/><stop offset=\"1\" stop-color=\"#5a3605\"/></linearGradient><linearGradient id=\"a-silv\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ffffff\"/><stop offset=\"0.3\" stop-color=\"#d4dbe3\"/><stop offset=\"0.65\" stop-color=\"#8a95a3\"/><stop offset=\"1\" stop-color=\"#3a414b\"/></linearGradient><linearGradient id=\"a-silvv\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ffffff\"/><stop offset=\"0.35\" stop-color=\"#c3ccd6\"/><stop offset=\"1\" stop-color=\"#4a525d\"/></linearGradient><linearGradient id=\"a-silvd\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8a95a3\"/><stop offset=\"1\" stop-color=\"#22272e\"/></linearGradient><clipPath id=\"a-ccs\"><polygon points=\"134.0,116.0 172.0,102.0 172.0,156.0 134.0,172.0\"/><polygon points=\"134.0,116.0 172.0,102.0 172.0,76.0 134.0,88.0\"/></clipPath><clipPath id=\"a-ccf\"><polygon points=\"32.0,104.0 134.0,116.0 134.0,172.0 32.0,160.0\"/></clipPath><clipPath id=\"a-cct\"><polygon points=\"32.0,78.0 134.0,88.0 172.0,76.0 74.0,66.0\"/></clipPath><linearGradient id=\"a-skinf\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#1a9a60\"/><stop offset=\"0.55\" stop-color=\"#0c5a37\"/><stop offset=\"1\" stop-color=\"#05301d\"/></linearGradient><linearGradient id=\"a-skins\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#0b5535\"/><stop offset=\"1\" stop-color=\"#021a0e\"/></linearGradient><linearGradient id=\"a-skint\" x1=\"0\" y1=\"1\" x2=\"0.4\" y2=\"0\"><stop offset=\"0\" stop-color=\"#1b8f58\"/><stop offset=\"1\" stop-color=\"#5fe6a3\"/></linearGradient><linearGradient id=\"a-skinl\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#23a86a\"/><stop offset=\"1\" stop-color=\"#0b5132\"/></linearGradient><radialGradient id=\"a-skina\" cx=\"0.5\" cy=\"0.5\" r=\"0.5\"><stop offset=\"0\" stop-color=\"#c6f42d\" stop-opacity=\"0.55\"/><stop offset=\"1\" stop-color=\"#c6f42d\" stop-opacity=\"0\"/></radialGradient><linearGradient id=\"a-charmf\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#9a5cf0\"/><stop offset=\"0.55\" stop-color=\"#55299c\"/><stop offset=\"1\" stop-color=\"#260f52\"/></linearGradient><linearGradient id=\"a-charms\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#4b2a8c\"/><stop offset=\"1\" stop-color=\"#14062e\"/></linearGradient><linearGradient id=\"a-charmt\" x1=\"0\" y1=\"1\" x2=\"0.4\" y2=\"0\"><stop offset=\"0\" stop-color=\"#6a3fc0\"/><stop offset=\"1\" stop-color=\"#d2b3ff\"/></linearGradient><linearGradient id=\"a-charml\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#8450e0\"/><stop offset=\"1\" stop-color=\"#3a1a73\"/></linearGradient><radialGradient id=\"a-charma\" cx=\"0.5\" cy=\"0.5\" r=\"0.5\"><stop offset=\"0\" stop-color=\"#c77dff\" stop-opacity=\"0.55\"/><stop offset=\"1\" stop-color=\"#c77dff\" stop-opacity=\"0\"/></radialGradient><linearGradient id=\"a-weaponf\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#59616e\"/><stop offset=\"0.55\" stop-color=\"#2a2f37\"/><stop offset=\"1\" stop-color=\"#101318\"/></linearGradient><linearGradient id=\"a-weapons\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#2e333b\"/><stop offset=\"1\" stop-color=\"#07090b\"/></linearGradient><linearGradient id=\"a-weapont\" x1=\"0\" y1=\"1\" x2=\"0.4\" y2=\"0\"><stop offset=\"0\" stop-color=\"#3a424b\"/><stop offset=\"1\" stop-color=\"#a9b4c2\"/></linearGradient><linearGradient id=\"a-weaponl\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#525a66\"/><stop offset=\"1\" stop-color=\"#1d2229\"/></linearGradient><radialGradient id=\"a-weapona\" cx=\"0.5\" cy=\"0.5\" r=\"0.5\"><stop offset=\"0\" stop-color=\"#ff3b2e\" stop-opacity=\"0.55\"/><stop offset=\"1\" stop-color=\"#ff3b2e\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"a-gemg\" cx=\"0.35\" cy=\"0.3\" r=\"0.8\"><stop offset=\"0\" stop-color=\"#f4ffc2\"/><stop offset=\"0.4\" stop-color=\"#c6f42d\"/><stop offset=\"0.75\" stop-color=\"#3dbb5a\"/><stop offset=\"1\" stop-color=\"#0b5a37\"/></radialGradient><radialGradient id=\"a-gemr\" cx=\"0.35\" cy=\"0.3\" r=\"0.8\"><stop offset=\"0\" stop-color=\"#ffd0c0\"/><stop offset=\"0.4\" stop-color=\"#ff3b2e\"/><stop offset=\"0.75\" stop-color=\"#b3001b\"/><stop offset=\"1\" stop-color=\"#4a0008\"/></radialGradient><radialGradient id=\"a-pl1\" cx=\"0.45\" cy=\"0.55\" r=\"0.65\"><stop offset=\"0\" stop-color=\"#f2ffe0\"/><stop offset=\"0.3\" stop-color=\"#8dffb8\"/><stop offset=\"0.7\" stop-color=\"#1fb86a\"/><stop offset=\"1\" stop-color=\"#04401f\"/></radialGradient><radialGradient id=\"a-pl2\" cx=\"0.45\" cy=\"0.55\" r=\"0.65\"><stop offset=\"0\" stop-color=\"#ffe6ff\"/><stop offset=\"0.3\" stop-color=\"#e07aff\"/><stop offset=\"0.7\" stop-color=\"#8a2be2\"/><stop offset=\"1\" stop-color=\"#2e0758\"/></radialGradient><linearGradient id=\"a-pl3\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ff3df0\"/><stop offset=\".18\" stop-color=\"#ff4d4d\"/><stop offset=\".34\" stop-color=\"#ffd84d\"/><stop offset=\".5\" stop-color=\"#3dff7a\"/><stop offset=\".66\" stop-color=\"#2de2ff\"/><stop offset=\".82\" stop-color=\"#6a5cff\"/><stop offset=\"1\" stop-color=\"#ff3df0\"/><animateTransform attributeName=\"gradientTransform\" type=\"rotate\" from=\"0 .5 .5\" to=\"360 .5 .5\" dur=\"5s\" repeatCount=\"indefinite\"/></linearGradient><radialGradient id=\"a-pgl\" cx=\"0.5\" cy=\"0.45\" r=\"0.55\"><stop offset=\"0.6\" stop-color=\"#ffffff\" stop-opacity=\"0.04\"/><stop offset=\"1\" stop-color=\"#e9f2ff\" stop-opacity=\"0.45\"/></radialGradient><linearGradient id=\"a-pn\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#fff\" stop-opacity=\".55\"/><stop offset=\"0.4\" stop-color=\"#fff\"/><stop offset=\"1\" stop-color=\"#e9f2ff\" stop-opacity=\".35\"/></linearGradient><linearGradient id=\"a-ck\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#e8b07a\"/><stop offset=\"0.5\" stop-color=\"#b9763c\"/><stop offset=\"1\" stop-color=\"#6b3a12\"/></linearGradient><radialGradient id=\"a-wx\" cx=\"0.35\" cy=\"0.3\" r=\"0.8\"><stop offset=\"0\" stop-color=\"#f4ffc2\"/><stop offset=\"0.45\" stop-color=\"#9be000\"/><stop offset=\"1\" stop-color=\"#2f6b05\"/></radialGradient><radialGradient id=\"a-wxg\" cx=\"0.35\" cy=\"0.3\" r=\"0.8\"><stop offset=\"0\" stop-color=\"#fff6c4\"/><stop offset=\"0.45\" stop-color=\"#ffd84d\"/><stop offset=\"1\" stop-color=\"#8a560a\"/></radialGradient><clipPath id=\"a-pc\"><circle cx=\"100\" cy=\"132\" r=\"47\"/></clipPath><linearGradient id=\"a-hs\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#fff6c4\"/><stop offset=\"0.35\" stop-color=\"#ffd84d\"/><stop offset=\"0.7\" stop-color=\"#c8861a\"/><stop offset=\"1\" stop-color=\"#6b4006\"/></linearGradient><radialGradient id=\"a-chf\" cx=\"0.38\" cy=\"0.32\" r=\"0.8\"><stop offset=\"0\" stop-color=\"#7dffbf\"/><stop offset=\"0.55\" stop-color=\"#14a35e\"/><stop offset=\"1\" stop-color=\"#05502b\"/></radialGradient><linearGradient id=\"a-chs\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#05502b\"/><stop offset=\"0.3\" stop-color=\"#1fd17f\"/><stop offset=\"0.6\" stop-color=\"#0c7a44\"/><stop offset=\"1\" stop-color=\"#032a16\"/></linearGradient></defs></svg>", "skin": "<svg class=\"acr\" viewBox=\"18 30 168 156\" aria-hidden=\"true\"><ellipse cx=\"100\" cy=\"112\" rx=\"88\" ry=\"66\" fill=\"url(#a-skina)\"/><ellipse cx=\"104\" cy=\"170\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".45\" filter=\"url(#a-sb)\"/><g filter=\"url(#a-ol)\"><polygon points=\"134.0,116.0 172.0,102.0 172.0,156.0 134.0,172.0\" fill=\"url(#a-skins)\"/><polygon points=\"32.0,104.0 134.0,116.0 134.0,172.0 32.0,160.0\" fill=\"url(#a-skinf)\"/><polygon points=\"134.0,116.0 172.0,102.0 172.0,76.0 134.0,88.0\" fill=\"url(#a-skins)\"/><polygon points=\"32.0,104.0 134.0,116.0 134.0,88.0 32.0,78.0\" fill=\"url(#a-skinl)\"/><polygon points=\"32.0,78.0 134.0,88.0 172.0,76.0 74.0,66.0\" fill=\"url(#a-skint)\"/><path d=\"M32 122.7L134 134.7L172 120.0\" stroke=\"#03241a\" stroke-width=\"1.6\" fill=\"none\" opacity=\".75\"/><path d=\"M32 124.2L134 136.2\" stroke=\"#3fd18a\" stroke-width=\".7\" fill=\"none\" opacity=\".35\"/><path d=\"M32 141.3L134 153.3L172 138.0\" stroke=\"#03241a\" stroke-width=\"1.6\" fill=\"none\" opacity=\".75\"/><path d=\"M32 142.8L134 154.8\" stroke=\"#3fd18a\" stroke-width=\".7\" fill=\"none\" opacity=\".35\"/><g clip-path=\"url(#a-ccs)\"><rect width=\"200\" height=\"200\" fill=\"url(#a-ht)\" opacity=\".8\"/></g><g clip-path=\"url(#a-ccf)\"><rect x=\"0\" y=\"140\" width=\"200\" height=\"60\" fill=\"url(#a-ht)\" opacity=\".55\"/></g><g clip-path=\"url(#a-cct)\"><ellipse cx=\"96\" cy=\"74\" rx=\"34\" ry=\"6\" transform=\"rotate(-14 96 74)\" fill=\"#fff\" opacity=\".45\" filter=\"url(#a-sb)\"/><rect width=\"200\" height=\"200\" fill=\"url(#a-hl)\" opacity=\".35\"/></g><polygon points=\"50.0,79.8 61.0,80.8 61.0,107.4 50.0,106.1\" fill=\"url(#a-gold)\"/><polygon points=\"50.0,79.8 61.0,80.8 103.0,68.8 92.0,67.8\" fill=\"url(#a-goldv)\"/><polygon points=\"50.0,106.1 61.0,107.4 61.0,163.4 50.0,162.1\" fill=\"url(#a-gold)\"/><circle cx=\"55.5\" cy=\"88.4\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"55.5\" cy=\"120.7\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"55.5\" cy=\"150.7\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><path d=\"M51.5 80.8V161.1\" stroke=\"#fff8e6\" stroke-width=\"1.2\" opacity=\".8\"/><polygon points=\"106.0,85.3 117.0,86.3 117.0,114.0 106.0,112.7\" fill=\"url(#a-gold)\"/><polygon points=\"106.0,85.3 117.0,86.3 159.0,74.3 148.0,73.3\" fill=\"url(#a-goldv)\"/><polygon points=\"106.0,112.7 117.0,114.0 117.0,170.0 106.0,168.7\" fill=\"url(#a-gold)\"/><circle cx=\"111.5\" cy=\"93.9\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"111.5\" cy=\"127.3\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"111.5\" cy=\"157.3\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><path d=\"M107.5 86.3V167.7\" stroke=\"#fff8e6\" stroke-width=\"1.2\" opacity=\".8\"/><polygon points=\"32.0,78.0 134.0,88.0 134.0,94.0 32.0,84.0\" fill=\"url(#a-goldv)\"/><polygon points=\"134.0,88.0 172.0,76.0 172.0,82.0 134.0,94.0\" fill=\"url(#a-goldd)\"/><polygon points=\"28.0,100.0 136.0,112.5 136.0,120.0 28.0,107.5\" fill=\"url(#a-goldv)\"/><polygon points=\"136.0,112.5 175.0,98.5 175.0,106.0 136.0,120.0\" fill=\"url(#a-goldd)\"/><polygon points=\"32.0,152.0 134.0,164.0 134.0,172.0 32.0,160.0\" fill=\"url(#a-gold)\"/><polygon points=\"134.0,164.0 172.0,150.0 172.0,156.0 134.0,172.0\" fill=\"url(#a-goldd)\"/><polygon points=\"28.0,98.0 40.0,99.4 40.0,163.0 28.0,161.6\" fill=\"url(#a-gold)\"/><polygon points=\"129.0,114.5 138.0,115.6 138.0,174.0 129.0,172.9\" fill=\"url(#a-gold)\"/><polygon points=\"165.0,104.0 174.0,100.8 174.0,157.0 165.0,160.2\" fill=\"url(#a-goldd)\"/><polygon points=\"28.0,161.6 52.0,164.4 40.0,170.0 28.0,169.0\" fill=\"url(#a-goldd)\"/><polygon points=\"138.0,174.0 114.0,171.2 126.0,178.0 138.0,178.0\" fill=\"url(#a-goldd)\"/><polygon points=\"68.0,94.0 98.0,97.5 103.0,116.0 93.0,140.0 83.0,149.0 73.0,138.0 63.0,113.0\" fill=\"url(#a-gold)\"/><polygon points=\"71.0,98.0 95.0,100.8 99.0,115.5 90.0,136.0 83.0,142.5 76.0,135.0 67.0,113.0\" fill=\"url(#a-goldd)\" opacity=\".55\"/><path d=\"M83 133l-3 9h6z M83 129a3.4 3.4 0 1 0 .01 0\" fill=\"#1a0d05\"/></g><g filter=\"url(#a-gw)\"><circle cx=\"86.54\" cy=\"119.54\" r=\"5.4\" fill=\"url(#a-gemg)\" stroke=\"#063a24\" stroke-width=\"1\"/><circle cx=\"79.46\" cy=\"119.54\" r=\"5.4\" fill=\"url(#a-gemg)\" stroke=\"#063a24\" stroke-width=\"1\"/><circle cx=\"79.46\" cy=\"112.46\" r=\"5.4\" fill=\"url(#a-gemg)\" stroke=\"#063a24\" stroke-width=\"1\"/><circle cx=\"86.54\" cy=\"112.46\" r=\"5.4\" fill=\"url(#a-gemg)\" stroke=\"#063a24\" stroke-width=\"1\"/><circle cx=\"83\" cy=\"116\" r=\"3\" fill=\"#fff8c2\"/></g><ellipse cx=\"78.5\" cy=\"110.5\" rx=\"2.4\" ry=\"1.6\" fill=\"#fff\"/><path d=\"M74 66L32 78L134 88L172 76\" stroke=\"#d9ffe9\" stroke-width=\"1.4\" fill=\"none\" opacity=\".75\"/><path d=\"M28 100L136 112.5L175 98.5\" stroke=\"#fff8e6\" stroke-width=\"1.3\" fill=\"none\" opacity=\".9\"/><path d=\"M30 116v40\" stroke=\"#fff8e6\" stroke-width=\"1.6\" opacity=\".8\" stroke-linecap=\"round\"/><path d=\"M160 43L162.52 49.48L169 52L162.52 54.52L160 61L157.48 54.52L151 52L157.48 49.48z\" fill=\"#fff\" opacity=\"1\"/><path d=\"M36 50L37.68 54.32L42 56L37.68 57.68L36 62L34.32 57.68L30 56L34.32 54.32z\" fill=\"#ffffff\" opacity=\"0.85\"/><path d=\"M176 123L177.4 126.6L181 128L177.4 129.4L176 133L174.6 129.4L171 128L174.6 126.6z\" fill=\"#fff\" opacity=\"0.8\"/><g fill=\"#c6f42d\" filter=\"url(#a-gw)\"><circle cx=\"118\" cy=\"56\" r=\"2.2\"/><circle cx=\"54\" cy=\"44\" r=\"1.6\"/><circle cx=\"146\" cy=\"40\" r=\"1.4\"/></g></svg>", "charm": "<svg class=\"acr\" viewBox=\"18 30 168 156\" aria-hidden=\"true\"><ellipse cx=\"100\" cy=\"112\" rx=\"88\" ry=\"66\" fill=\"url(#a-charma)\"/><ellipse cx=\"104\" cy=\"170\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".45\" filter=\"url(#a-sb)\"/><g filter=\"url(#a-ol)\"><polygon points=\"134.0,116.0 172.0,102.0 172.0,156.0 134.0,172.0\" fill=\"url(#a-charms)\"/><polygon points=\"32.0,104.0 134.0,116.0 134.0,172.0 32.0,160.0\" fill=\"url(#a-charmf)\"/><polygon points=\"134.0,116.0 172.0,102.0 172.0,76.0 134.0,88.0\" fill=\"url(#a-charms)\"/><polygon points=\"32.0,104.0 134.0,116.0 134.0,88.0 32.0,78.0\" fill=\"url(#a-charml)\"/><polygon points=\"32.0,78.0 134.0,88.0 172.0,76.0 74.0,66.0\" fill=\"url(#a-charmt)\"/><path d=\"M32 122.7L134 134.7L172 120.0\" stroke=\"#1a0838\" stroke-width=\"1.6\" fill=\"none\" opacity=\".75\"/><path d=\"M32 124.2L134 136.2\" stroke=\"#c9a6ff\" stroke-width=\".7\" fill=\"none\" opacity=\".35\"/><path d=\"M32 141.3L134 153.3L172 138.0\" stroke=\"#1a0838\" stroke-width=\"1.6\" fill=\"none\" opacity=\".75\"/><path d=\"M32 142.8L134 154.8\" stroke=\"#c9a6ff\" stroke-width=\".7\" fill=\"none\" opacity=\".35\"/><g clip-path=\"url(#a-ccs)\"><rect width=\"200\" height=\"200\" fill=\"url(#a-ht)\" opacity=\".8\"/></g><g clip-path=\"url(#a-ccf)\"><rect x=\"0\" y=\"140\" width=\"200\" height=\"60\" fill=\"url(#a-ht)\" opacity=\".55\"/></g><g clip-path=\"url(#a-cct)\"><ellipse cx=\"96\" cy=\"74\" rx=\"34\" ry=\"6\" transform=\"rotate(-14 96 74)\" fill=\"#fff\" opacity=\".45\" filter=\"url(#a-sb)\"/><rect width=\"200\" height=\"200\" fill=\"url(#a-hl)\" opacity=\".35\"/></g><polygon points=\"50.0,79.8 61.0,80.8 61.0,107.4 50.0,106.1\" fill=\"url(#a-gold)\"/><polygon points=\"50.0,79.8 61.0,80.8 103.0,68.8 92.0,67.8\" fill=\"url(#a-goldv)\"/><polygon points=\"50.0,106.1 61.0,107.4 61.0,163.4 50.0,162.1\" fill=\"url(#a-gold)\"/><circle cx=\"55.5\" cy=\"88.4\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"55.5\" cy=\"120.7\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"55.5\" cy=\"150.7\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><path d=\"M51.5 80.8V161.1\" stroke=\"#fff8e6\" stroke-width=\"1.2\" opacity=\".8\"/><polygon points=\"106.0,85.3 117.0,86.3 117.0,114.0 106.0,112.7\" fill=\"url(#a-gold)\"/><polygon points=\"106.0,85.3 117.0,86.3 159.0,74.3 148.0,73.3\" fill=\"url(#a-goldv)\"/><polygon points=\"106.0,112.7 117.0,114.0 117.0,170.0 106.0,168.7\" fill=\"url(#a-gold)\"/><circle cx=\"111.5\" cy=\"93.9\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"111.5\" cy=\"127.3\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"111.5\" cy=\"157.3\" r=\"2.4\" fill=\"#fff3b0\" stroke=\"#3a2405\" stroke-width=\".8\"/><path d=\"M107.5 86.3V167.7\" stroke=\"#fff8e6\" stroke-width=\"1.2\" opacity=\".8\"/><polygon points=\"32.0,78.0 134.0,88.0 134.0,94.0 32.0,84.0\" fill=\"url(#a-goldv)\"/><polygon points=\"134.0,88.0 172.0,76.0 172.0,82.0 134.0,94.0\" fill=\"url(#a-goldd)\"/><polygon points=\"28.0,100.0 136.0,112.5 136.0,120.0 28.0,107.5\" fill=\"url(#a-goldv)\"/><polygon points=\"136.0,112.5 175.0,98.5 175.0,106.0 136.0,120.0\" fill=\"url(#a-goldd)\"/><polygon points=\"32.0,152.0 134.0,164.0 134.0,172.0 32.0,160.0\" fill=\"url(#a-gold)\"/><polygon points=\"134.0,164.0 172.0,150.0 172.0,156.0 134.0,172.0\" fill=\"url(#a-goldd)\"/><polygon points=\"28.0,98.0 40.0,99.4 40.0,163.0 28.0,161.6\" fill=\"url(#a-gold)\"/><polygon points=\"129.0,114.5 138.0,115.6 138.0,174.0 129.0,172.9\" fill=\"url(#a-gold)\"/><polygon points=\"165.0,104.0 174.0,100.8 174.0,157.0 165.0,160.2\" fill=\"url(#a-goldd)\"/><polygon points=\"28.0,161.6 52.0,164.4 40.0,170.0 28.0,169.0\" fill=\"url(#a-goldd)\"/><polygon points=\"138.0,174.0 114.0,171.2 126.0,178.0 138.0,178.0\" fill=\"url(#a-goldd)\"/><polygon points=\"68.0,94.0 98.0,97.5 103.0,116.0 93.0,140.0 83.0,149.0 73.0,138.0 63.0,113.0\" fill=\"url(#a-gold)\"/><polygon points=\"71.0,98.0 95.0,100.8 99.0,115.5 90.0,136.0 83.0,142.5 76.0,135.0 67.0,113.0\" fill=\"url(#a-goldd)\" opacity=\".55\"/><path d=\"M83 133l-3 9h6z M83 129a3.4 3.4 0 1 0 .01 0\" fill=\"#1a0d05\"/></g><g filter=\"url(#a-gw)\"><path d=\"M73 108a10 10 0 1 0 20 0\" fill=\"none\" stroke=\"#3a2405\" stroke-width=\"8\" stroke-linecap=\"square\"/><path d=\"M73 108a10 10 0 1 0 20 0\" fill=\"none\" stroke=\"url(#a-gold)\" stroke-width=\"5\" stroke-linecap=\"square\"/><circle cx=\"85.26\" cy=\"117.26\" r=\"3.4\" fill=\"url(#a-gemg)\"/><circle cx=\"80.74\" cy=\"117.26\" r=\"3.4\" fill=\"url(#a-gemg)\"/><circle cx=\"80.74\" cy=\"112.74\" r=\"3.4\" fill=\"url(#a-gemg)\"/><circle cx=\"85.26\" cy=\"112.74\" r=\"3.4\" fill=\"url(#a-gemg)\"/></g><ellipse cx=\"80\" cy=\"112\" rx=\"1.6\" ry=\"1.1\" fill=\"#fff\"/><path d=\"M74 66L32 78L134 88L172 76\" stroke=\"#efe2ff\" stroke-width=\"1.4\" fill=\"none\" opacity=\".75\"/><path d=\"M28 100L136 112.5L175 98.5\" stroke=\"#fff8e6\" stroke-width=\"1.3\" fill=\"none\" opacity=\".9\"/><path d=\"M30 116v40\" stroke=\"#fff8e6\" stroke-width=\"1.6\" opacity=\".8\" stroke-linecap=\"round\"/><path d=\"M160 43L162.52 49.48L169 52L162.52 54.52L160 61L157.48 54.52L151 52L157.48 49.48z\" fill=\"#fff\" opacity=\"1\"/><path d=\"M36 50L37.68 54.32L42 56L37.68 57.68L36 62L34.32 57.68L30 56L34.32 54.32z\" fill=\"#ffffff\" opacity=\"0.85\"/><path d=\"M176 123L177.4 126.6L181 128L177.4 129.4L176 133L174.6 129.4L171 128L174.6 126.6z\" fill=\"#fff\" opacity=\"0.8\"/><g fill=\"#c77dff\" filter=\"url(#a-gw)\"><circle cx=\"118\" cy=\"56\" r=\"2.2\"/><circle cx=\"54\" cy=\"44\" r=\"1.6\"/><circle cx=\"146\" cy=\"40\" r=\"1.4\"/></g></svg>", "weapon": "<svg class=\"acr\" viewBox=\"18 30 168 156\" aria-hidden=\"true\"><ellipse cx=\"100\" cy=\"112\" rx=\"88\" ry=\"66\" fill=\"url(#a-weapona)\"/><ellipse cx=\"104\" cy=\"170\" rx=\"74\" ry=\"9\" fill=\"#000\" opacity=\".45\" filter=\"url(#a-sb)\"/><g filter=\"url(#a-ol)\"><polygon points=\"134.0,116.0 172.0,102.0 172.0,156.0 134.0,172.0\" fill=\"url(#a-weapons)\"/><polygon points=\"32.0,104.0 134.0,116.0 134.0,172.0 32.0,160.0\" fill=\"url(#a-weaponf)\"/><polygon points=\"134.0,116.0 172.0,102.0 172.0,76.0 134.0,88.0\" fill=\"url(#a-weapons)\"/><polygon points=\"32.0,104.0 134.0,116.0 134.0,88.0 32.0,78.0\" fill=\"url(#a-weaponl)\"/><polygon points=\"32.0,78.0 134.0,88.0 172.0,76.0 74.0,66.0\" fill=\"url(#a-weapont)\"/><path d=\"M32 122.7L134 134.7L172 120.0\" stroke=\"#06080a\" stroke-width=\"1.6\" fill=\"none\" opacity=\".75\"/><path d=\"M32 124.2L134 136.2\" stroke=\"#8a95a3\" stroke-width=\".7\" fill=\"none\" opacity=\".35\"/><path d=\"M32 141.3L134 153.3L172 138.0\" stroke=\"#06080a\" stroke-width=\"1.6\" fill=\"none\" opacity=\".75\"/><path d=\"M32 142.8L134 154.8\" stroke=\"#8a95a3\" stroke-width=\".7\" fill=\"none\" opacity=\".35\"/><g clip-path=\"url(#a-ccs)\"><rect width=\"200\" height=\"200\" fill=\"url(#a-ht)\" opacity=\".8\"/></g><g clip-path=\"url(#a-ccf)\"><rect x=\"0\" y=\"140\" width=\"200\" height=\"60\" fill=\"url(#a-ht)\" opacity=\".55\"/></g><g clip-path=\"url(#a-cct)\"><ellipse cx=\"96\" cy=\"74\" rx=\"34\" ry=\"6\" transform=\"rotate(-14 96 74)\" fill=\"#fff\" opacity=\".45\" filter=\"url(#a-sb)\"/><rect width=\"200\" height=\"200\" fill=\"url(#a-hl)\" opacity=\".35\"/></g><polygon points=\"50.0,79.8 61.0,80.8 61.0,107.4 50.0,106.1\" fill=\"url(#a-silv)\"/><polygon points=\"50.0,79.8 61.0,80.8 103.0,68.8 92.0,67.8\" fill=\"url(#a-silvv)\"/><polygon points=\"50.0,106.1 61.0,107.4 61.0,163.4 50.0,162.1\" fill=\"url(#a-silv)\"/><circle cx=\"55.5\" cy=\"88.4\" r=\"2.4\" fill=\"#eef2f6\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"55.5\" cy=\"120.7\" r=\"2.4\" fill=\"#eef2f6\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"55.5\" cy=\"150.7\" r=\"2.4\" fill=\"#eef2f6\" stroke=\"#3a2405\" stroke-width=\".8\"/><path d=\"M51.5 80.8V161.1\" stroke=\"#fff8e6\" stroke-width=\"1.2\" opacity=\".8\"/><polygon points=\"106.0,85.3 117.0,86.3 117.0,114.0 106.0,112.7\" fill=\"url(#a-silv)\"/><polygon points=\"106.0,85.3 117.0,86.3 159.0,74.3 148.0,73.3\" fill=\"url(#a-silvv)\"/><polygon points=\"106.0,112.7 117.0,114.0 117.0,170.0 106.0,168.7\" fill=\"url(#a-silv)\"/><circle cx=\"111.5\" cy=\"93.9\" r=\"2.4\" fill=\"#eef2f6\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"111.5\" cy=\"127.3\" r=\"2.4\" fill=\"#eef2f6\" stroke=\"#3a2405\" stroke-width=\".8\"/><circle cx=\"111.5\" cy=\"157.3\" r=\"2.4\" fill=\"#eef2f6\" stroke=\"#3a2405\" stroke-width=\".8\"/><path d=\"M107.5 86.3V167.7\" stroke=\"#fff8e6\" stroke-width=\"1.2\" opacity=\".8\"/><polygon points=\"32.0,78.0 134.0,88.0 134.0,94.0 32.0,84.0\" fill=\"url(#a-silvv)\"/><polygon points=\"134.0,88.0 172.0,76.0 172.0,82.0 134.0,94.0\" fill=\"url(#a-silvd)\"/><polygon points=\"28.0,100.0 136.0,112.5 136.0,120.0 28.0,107.5\" fill=\"url(#a-silvv)\"/><polygon points=\"136.0,112.5 175.0,98.5 175.0,106.0 136.0,120.0\" fill=\"url(#a-silvd)\"/><polygon points=\"32.0,152.0 134.0,164.0 134.0,172.0 32.0,160.0\" fill=\"url(#a-silv)\"/><polygon points=\"134.0,164.0 172.0,150.0 172.0,156.0 134.0,172.0\" fill=\"url(#a-silvd)\"/><polygon points=\"28.0,98.0 40.0,99.4 40.0,163.0 28.0,161.6\" fill=\"url(#a-silv)\"/><polygon points=\"129.0,114.5 138.0,115.6 138.0,174.0 129.0,172.9\" fill=\"url(#a-silv)\"/><polygon points=\"165.0,104.0 174.0,100.8 174.0,157.0 165.0,160.2\" fill=\"url(#a-silvd)\"/><polygon points=\"28.0,161.6 52.0,164.4 40.0,170.0 28.0,169.0\" fill=\"url(#a-silvd)\"/><polygon points=\"138.0,174.0 114.0,171.2 126.0,178.0 138.0,178.0\" fill=\"url(#a-silvd)\"/><polygon points=\"68.0,94.0 98.0,97.5 103.0,116.0 93.0,140.0 83.0,149.0 73.0,138.0 63.0,113.0\" fill=\"url(#a-silv)\"/><polygon points=\"71.0,98.0 95.0,100.8 99.0,115.5 90.0,136.0 83.0,142.5 76.0,135.0 67.0,113.0\" fill=\"url(#a-silvd)\" opacity=\".55\"/><path d=\"M83 133l-3 9h6z M83 129a3.4 3.4 0 1 0 .01 0\" fill=\"#1a0d05\"/></g><path d=\"M28 108.5L136 121L175 106.5\" stroke=\"#ff3b2e\" stroke-width=\"2.4\" fill=\"none\" filter=\"url(#a-gw)\"/><g transform=\"translate(83 118) rotate(-35)\"><path d=\"M-3.4 10V-20L0-26 3.4-20V10z\" fill=\"url(#a-silv)\" stroke=\"#06080a\" stroke-width=\"1\"/><rect x=\"-8\" y=\"10\" width=\"16\" height=\"4\" rx=\"1.5\" fill=\"url(#a-gold)\" stroke=\"#06080a\" stroke-width=\".8\"/><rect x=\"-2\" y=\"14\" width=\"4\" height=\"8\" fill=\"#3a1a10\" stroke=\"#06080a\" stroke-width=\".8\"/></g><g transform=\"translate(83 118) rotate(35)\"><path d=\"M-3.4 10V-20L0-26 3.4-20V10z\" fill=\"url(#a-silv)\" stroke=\"#06080a\" stroke-width=\"1\"/><rect x=\"-8\" y=\"10\" width=\"16\" height=\"4\" rx=\"1.5\" fill=\"url(#a-gold)\" stroke=\"#06080a\" stroke-width=\".8\"/><rect x=\"-2\" y=\"14\" width=\"4\" height=\"8\" fill=\"#3a1a10\" stroke=\"#06080a\" stroke-width=\".8\"/></g><g filter=\"url(#a-gw)\"><circle cx=\"83\" cy=\"114\" r=\"6\" fill=\"url(#a-gemr)\"/></g><ellipse cx=\"81\" cy=\"112\" rx=\"1.8\" ry=\"1.2\" fill=\"#fff\"/><path d=\"M74 66L32 78L134 88L172 76\" stroke=\"#e6edf5\" stroke-width=\"1.4\" fill=\"none\" opacity=\".75\"/><path d=\"M28 100L136 112.5L175 98.5\" stroke=\"#fff8e6\" stroke-width=\"1.3\" fill=\"none\" opacity=\".9\"/><path d=\"M30 116v40\" stroke=\"#fff8e6\" stroke-width=\"1.6\" opacity=\".8\" stroke-linecap=\"round\"/><path d=\"M160 43L162.52 49.48L169 52L162.52 54.52L160 61L157.48 54.52L151 52L157.48 49.48z\" fill=\"#fff\" opacity=\"1\"/><path d=\"M36 50L37.68 54.32L42 56L37.68 57.68L36 62L34.32 57.68L30 56L34.32 54.32z\" fill=\"#ffffff\" opacity=\"0.85\"/><path d=\"M176 123L177.4 126.6L181 128L177.4 129.4L176 133L174.6 129.4L171 128L174.6 126.6z\" fill=\"#fff\" opacity=\"0.8\"/><g fill=\"#ff3b2e\" filter=\"url(#a-gw)\"><circle cx=\"118\" cy=\"56\" r=\"2.2\"/><circle cx=\"54\" cy=\"44\" r=\"1.6\"/><circle cx=\"146\" cy=\"40\" r=\"1.4\"/></g></svg>", "p1": "<svg class=\"apo\" viewBox=\"36 4 128 186\" aria-hidden=\"true\"><circle cx=\"100\" cy=\"124\" r=\"80\" fill=\"#3dffa2\" opacity=\".22\" filter=\"url(#a-sb)\"/><ellipse cx=\"100\" cy=\"182\" rx=\"40\" ry=\"6\" fill=\"#000\" opacity=\".45\" filter=\"url(#a-sb)\"/><g transform=\"rotate(-9 100 120)\"><g clip-path=\"url(#a-pc)\"><rect x=\"40\" y=\"114\" width=\"120\" height=\"80\" fill=\"url(#a-pl1)\"/><ellipse cx=\"100\" cy=\"114\" rx=\"47\" ry=\"8\" fill=\"#d9ffe9\" opacity=\".9\"/><ellipse cx=\"100\" cy=\"114\" rx=\"47\" ry=\"8\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.5\" opacity=\".8\"/><path d=\"M118 120a40 40 0 0 1 -8 52a52 52 0 0 0 34 -40z\" fill=\"url(#a-ht)\"/><ellipse cx=\"96\" cy=\"172\" rx=\"22\" ry=\"6\" fill=\"#fff\" opacity=\".45\" filter=\"url(#a-sb)\"/><circle cx=\"78\" cy=\"150\" r=\"4\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"92\" cy=\"136\" r=\"2.6\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"118\" cy=\"152\" r=\"3.4\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"108\" cy=\"128\" r=\"2\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"86\" cy=\"164\" r=\"2.2\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"124\" cy=\"138\" r=\"1.8\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><g filter=\"url(#a-gw)\"><circle cx=\"102.97\" cy=\"144.97\" r=\"4.4\" fill=\"#fff6c4\"/><circle cx=\"97.03\" cy=\"144.97\" r=\"4.4\" fill=\"#fff6c4\"/><circle cx=\"97.03\" cy=\"139.03\" r=\"4.4\" fill=\"#fff6c4\"/><circle cx=\"102.97\" cy=\"139.03\" r=\"4.4\" fill=\"#fff6c4\"/><path d=\"M100 146q2 8 -3 12\" stroke=\"#fff6c4\" stroke-width=\"2\" fill=\"none\"/></g></g><g filter=\"url(#a-ol)\"><circle cx=\"100\" cy=\"132\" r=\"48\" fill=\"url(#a-pgl)\"/><path d=\"M89 56h22v32H89z\" fill=\"url(#a-pn)\"/><path d=\"M84 50h32l-2 8H86z\" fill=\"url(#a-gold)\"/><path d=\"M86 84h28l6 7H80z\" fill=\"url(#a-gold)\"/><path d=\"M91 26h18l-1.5 26h-15z\" fill=\"url(#a-ck)\"/><path d=\"M88 22c4-6 20-6 24 0c2 4-2 6 -2 10c0 4 3 6 0 8c-3 2-4-3-6-3s-2 6-6 6s-2-6-5-6s-3 4-5 2s1-6 0-9s-2-5 0-8z\" fill=\"url(#a-wx)\"/><path d=\"M116 58c8 6 10 14 6 22\" stroke=\"#d9c39a\" stroke-width=\"1.6\" fill=\"none\"/><g transform=\"translate(122 82)\"><circle r=\"7\" fill=\"url(#a-gold)\"/><path d=\"M0 -4c-3-3-6 0-4 2-3 1-2 5 1 4-1 3 3 4 3 1 0 3 4 2 3-1 3 1 4-3 1-4 2-2-1-5-4-2z\" fill=\"#2f6b05\"/></g></g><circle cx=\"100\" cy=\"91\" r=\"3.2\" fill=\"#3dffa2\" filter=\"url(#a-gw)\"/><path d=\"M62 116a42 42 0 0 1 22-28\" stroke=\"#fff\" stroke-width=\"7\" stroke-linecap=\"round\" fill=\"none\" opacity=\".9\"/><path d=\"M60 132a44 44 0 0 0 6 22\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\" fill=\"none\" opacity=\".55\"/><path d=\"M140 120a42 42 0 0 1 -6 34\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\" opacity=\".6\"/><circle cx=\"76\" cy=\"104\" r=\"2.6\" fill=\"#fff\"/><path d=\"M93 60v24\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\" opacity=\".7\"/><path d=\"M95 28l-1 20\" stroke=\"#f3cfa4\" stroke-width=\"1\" opacity=\".7\"/><ellipse cx=\"94\" cy=\"26\" rx=\"4\" ry=\"2\" fill=\"#fff\" opacity=\".8\"/></g><path d=\"M150 53L152.52 59.48L159 62L152.52 64.52L150 71L147.48 64.52L141 62L147.48 59.48z\" fill=\"#ffffff\" opacity=\"1\"/><path d=\"M48 74L49.68 78.32L54 80L49.68 81.68L48 86L46.32 81.68L42 80L46.32 78.32z\" fill=\"#fff\" opacity=\"0.9\"/><path d=\"M158 145L159.4 148.6L163 150L159.4 151.4L158 155L156.6 151.4L153 150L156.6 148.6z\" fill=\"#3dffa2\" opacity=\"1\"/></svg>", "p2": "<svg class=\"apo\" viewBox=\"36 4 128 186\" aria-hidden=\"true\"><circle cx=\"100\" cy=\"124\" r=\"80\" fill=\"#c77dff\" opacity=\".22\" filter=\"url(#a-sb)\"/><ellipse cx=\"100\" cy=\"182\" rx=\"40\" ry=\"6\" fill=\"#000\" opacity=\".45\" filter=\"url(#a-sb)\"/><g transform=\"rotate(-9 100 120)\"><g clip-path=\"url(#a-pc)\"><rect x=\"40\" y=\"114\" width=\"120\" height=\"80\" fill=\"url(#a-pl2)\"/><ellipse cx=\"100\" cy=\"114\" rx=\"47\" ry=\"8\" fill=\"#f3b8ff\" opacity=\".9\"/><ellipse cx=\"100\" cy=\"114\" rx=\"47\" ry=\"8\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.5\" opacity=\".8\"/><path d=\"M118 120a40 40 0 0 1 -8 52a52 52 0 0 0 34 -40z\" fill=\"url(#a-ht)\"/><ellipse cx=\"96\" cy=\"172\" rx=\"22\" ry=\"6\" fill=\"#fff\" opacity=\".45\" filter=\"url(#a-sb)\"/><circle cx=\"78\" cy=\"150\" r=\"4\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"92\" cy=\"136\" r=\"2.6\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"118\" cy=\"152\" r=\"3.4\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"108\" cy=\"128\" r=\"2\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"86\" cy=\"164\" r=\"2.2\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"124\" cy=\"138\" r=\"1.8\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><g filter=\"url(#a-gw)\"><circle cx=\"102.97\" cy=\"144.97\" r=\"4.4\" fill=\"#c6f42d\"/><circle cx=\"97.03\" cy=\"144.97\" r=\"4.4\" fill=\"#c6f42d\"/><circle cx=\"97.03\" cy=\"139.03\" r=\"4.4\" fill=\"#c6f42d\"/><circle cx=\"102.97\" cy=\"139.03\" r=\"4.4\" fill=\"#c6f42d\"/><path d=\"M100 146q2 8 -3 12\" stroke=\"#c6f42d\" stroke-width=\"2\" fill=\"none\"/></g></g><g filter=\"url(#a-ol)\"><circle cx=\"100\" cy=\"132\" r=\"48\" fill=\"url(#a-pgl)\"/><path d=\"M89 56h22v32H89z\" fill=\"url(#a-pn)\"/><path d=\"M84 50h32l-2 8H86z\" fill=\"url(#a-gold)\"/><path d=\"M86 84h28l6 7H80z\" fill=\"url(#a-gold)\"/><path d=\"M91 26h18l-1.5 26h-15z\" fill=\"url(#a-ck)\"/><path d=\"M88 22c4-6 20-6 24 0c2 4-2 6 -2 10c0 4 3 6 0 8c-3 2-4-3-6-3s-2 6-6 6s-2-6-5-6s-3 4-5 2s1-6 0-9s-2-5 0-8z\" fill=\"url(#a-wx)\"/><path d=\"M116 58c8 6 10 14 6 22\" stroke=\"#d9c39a\" stroke-width=\"1.6\" fill=\"none\"/><g transform=\"translate(122 82)\"><circle r=\"7\" fill=\"url(#a-gold)\"/><path d=\"M0 -4c-3-3-6 0-4 2-3 1-2 5 1 4-1 3 3 4 3 1 0 3 4 2 3-1 3 1 4-3 1-4 2-2-1-5-4-2z\" fill=\"#2f6b05\"/></g></g><circle cx=\"100\" cy=\"91\" r=\"3.2\" fill=\"#c77dff\" filter=\"url(#a-gw)\"/><path d=\"M62 116a42 42 0 0 1 22-28\" stroke=\"#fff\" stroke-width=\"7\" stroke-linecap=\"round\" fill=\"none\" opacity=\".9\"/><path d=\"M60 132a44 44 0 0 0 6 22\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\" fill=\"none\" opacity=\".55\"/><path d=\"M140 120a42 42 0 0 1 -6 34\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\" opacity=\".6\"/><circle cx=\"76\" cy=\"104\" r=\"2.6\" fill=\"#fff\"/><path d=\"M93 60v24\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\" opacity=\".7\"/><path d=\"M95 28l-1 20\" stroke=\"#f3cfa4\" stroke-width=\"1\" opacity=\".7\"/><ellipse cx=\"94\" cy=\"26\" rx=\"4\" ry=\"2\" fill=\"#fff\" opacity=\".8\"/></g><path d=\"M150 53L152.52 59.48L159 62L152.52 64.52L150 71L147.48 64.52L141 62L147.48 59.48z\" fill=\"#ffffff\" opacity=\"1\"/><path d=\"M48 74L49.68 78.32L54 80L49.68 81.68L48 86L46.32 81.68L42 80L46.32 78.32z\" fill=\"#fff\" opacity=\"0.9\"/><path d=\"M158 145L159.4 148.6L163 150L159.4 151.4L158 155L156.6 151.4L153 150L156.6 148.6z\" fill=\"#c77dff\" opacity=\"1\"/></svg>", "p3": "<svg class=\"apo rb\" viewBox=\"36 4 128 186\" aria-hidden=\"true\"><circle cx=\"100\" cy=\"124\" r=\"70\" fill=\"url(#a-pl3)\" opacity=\".35\" filter=\"url(#a-sb)\"/><ellipse cx=\"100\" cy=\"182\" rx=\"40\" ry=\"6\" fill=\"#000\" opacity=\".45\" filter=\"url(#a-sb)\"/><g transform=\"rotate(-9 100 120)\"><g clip-path=\"url(#a-pc)\"><rect x=\"40\" y=\"114\" width=\"120\" height=\"80\" fill=\"url(#a-pl3)\"/><ellipse cx=\"100\" cy=\"114\" rx=\"47\" ry=\"8\" fill=\"#ffffff\" opacity=\".9\"/><ellipse cx=\"100\" cy=\"114\" rx=\"47\" ry=\"8\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.5\" opacity=\".8\"/><path d=\"M118 120a40 40 0 0 1 -8 52a52 52 0 0 0 34 -40z\" fill=\"url(#a-ht)\"/><ellipse cx=\"96\" cy=\"172\" rx=\"22\" ry=\"6\" fill=\"#fff\" opacity=\".45\" filter=\"url(#a-sb)\"/><circle cx=\"78\" cy=\"150\" r=\"4\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"92\" cy=\"136\" r=\"2.6\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"118\" cy=\"152\" r=\"3.4\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"108\" cy=\"128\" r=\"2\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"86\" cy=\"164\" r=\"2.2\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><circle cx=\"124\" cy=\"138\" r=\"1.8\" fill=\"#fff\" fill-opacity=\".18\" stroke=\"#fff\" stroke-opacity=\".8\" stroke-width=\"1\"/><g filter=\"url(#a-gw)\"><circle cx=\"102.97\" cy=\"144.97\" r=\"4.4\" fill=\"#ffffff\"/><circle cx=\"97.03\" cy=\"144.97\" r=\"4.4\" fill=\"#ffffff\"/><circle cx=\"97.03\" cy=\"139.03\" r=\"4.4\" fill=\"#ffffff\"/><circle cx=\"102.97\" cy=\"139.03\" r=\"4.4\" fill=\"#ffffff\"/><path d=\"M100 146q2 8 -3 12\" stroke=\"#ffffff\" stroke-width=\"2\" fill=\"none\"/></g></g><g filter=\"url(#a-ol)\"><circle cx=\"100\" cy=\"132\" r=\"48\" fill=\"url(#a-pgl)\"/><path d=\"M89 56h22v32H89z\" fill=\"url(#a-pn)\"/><path d=\"M84 50h32l-2 8H86z\" fill=\"url(#a-gold)\"/><path d=\"M86 84h28l6 7H80z\" fill=\"url(#a-gold)\"/><path d=\"M91 26h18l-1.5 26h-15z\" fill=\"url(#a-ck)\"/><path d=\"M88 22c4-6 20-6 24 0c2 4-2 6 -2 10c0 4 3 6 0 8c-3 2-4-3-6-3s-2 6-6 6s-2-6-5-6s-3 4-5 2s1-6 0-9s-2-5 0-8z\" fill=\"url(#a-wxg)\"/><path d=\"M116 58c8 6 10 14 6 22\" stroke=\"#d9c39a\" stroke-width=\"1.6\" fill=\"none\"/><g transform=\"translate(122 82)\"><circle r=\"7\" fill=\"url(#a-gold)\"/><path d=\"M0 -4c-3-3-6 0-4 2-3 1-2 5 1 4-1 3 3 4 3 1 0 3 4 2 3-1 3 1 4-3 1-4 2-2-1-5-4-2z\" fill=\"#2f6b05\"/></g></g><circle cx=\"100\" cy=\"91\" r=\"3.2\" fill=\"#ff4dd8\" filter=\"url(#a-gw)\"/><path d=\"M62 116a42 42 0 0 1 22-28\" stroke=\"#fff\" stroke-width=\"7\" stroke-linecap=\"round\" fill=\"none\" opacity=\".9\"/><path d=\"M60 132a44 44 0 0 0 6 22\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\" fill=\"none\" opacity=\".55\"/><path d=\"M140 120a42 42 0 0 1 -6 34\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\" opacity=\".6\"/><circle cx=\"76\" cy=\"104\" r=\"2.6\" fill=\"#fff\"/><path d=\"M93 60v24\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\" opacity=\".7\"/><path d=\"M95 28l-1 20\" stroke=\"#f3cfa4\" stroke-width=\"1\" opacity=\".7\"/><ellipse cx=\"94\" cy=\"26\" rx=\"4\" ry=\"2\" fill=\"#fff\" opacity=\".8\"/></g><path d=\"M150 53L152.52 59.48L159 62L152.52 64.52L150 71L147.48 64.52L141 62L147.48 59.48z\" fill=\"#ffffff\" opacity=\"1\"/><path d=\"M48 74L49.68 78.32L54 80L49.68 81.68L48 86L46.32 81.68L42 80L46.32 78.32z\" fill=\"#fff\" opacity=\"0.9\"/><path d=\"M158 145L159.4 148.6L163 150L159.4 151.4L158 155L156.6 151.4L153 150L156.6 148.6z\" fill=\"#ff4dd8\" opacity=\"1\"/><path d=\"M42 144L43.68 148.32L48 150L43.68 151.68L42 156L40.32 151.68L36 150L40.32 148.32z\" fill=\"#2de2ff\" opacity=\"1\"/><path d=\"M160 96L161.12 98.88L164 100L161.12 101.12L160 104L158.88 101.12L156 100L158.88 98.88z\" fill=\"#ffd84d\" opacity=\"1\"/><path d=\"M64 36L65.12 38.88L68 40L65.12 41.12L64 44L62.88 41.12L60 40L62.88 38.88z\" fill=\"#3dff7a\" opacity=\"1\"/></svg>", "clv": "<svg class=\"clv\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><path d=\"M10 20a22 22 0 1 0 44 0\" fill=\"none\" stroke=\"#1a0f05\" stroke-width=\"15\" stroke-linecap=\"butt\"/><path d=\"M10 20a22 22 0 1 0 44 0\" fill=\"none\" stroke=\"url(#a-hs)\" stroke-width=\"10.5\"/><rect x=\"3.5\" y=\"10\" width=\"13\" height=\"10\" rx=\"2\" fill=\"url(#a-hs)\" stroke=\"#1a0f05\" stroke-width=\"2.2\"/><rect x=\"47.5\" y=\"10\" width=\"13\" height=\"10\" rx=\"2\" fill=\"url(#a-hs)\" stroke=\"#1a0f05\" stroke-width=\"2.2\"/><circle cx=\"53.5\" cy=\"26.6\" r=\"1.5\" fill=\"#4a2a05\"/><circle cx=\"48.9\" cy=\"36.1\" r=\"1.5\" fill=\"#4a2a05\"/><circle cx=\"40.2\" cy=\"42.4\" r=\"1.5\" fill=\"#4a2a05\"/><circle cx=\"23.8\" cy=\"42.4\" r=\"1.5\" fill=\"#4a2a05\"/><circle cx=\"15.1\" cy=\"36.1\" r=\"1.5\" fill=\"#4a2a05\"/><circle cx=\"10.5\" cy=\"26.6\" r=\"1.5\" fill=\"#4a2a05\"/><path d=\"M13.5 26a19 19 0 0 0 8 16\" stroke=\"#fff8d6\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\" opacity=\".9\"/><g filter=\"url(#a-gw)\"><circle cx=\"35.68\" cy=\"33.68\" r=\"5.8\" style=\"fill:var(--rc,#3dffa2)\" stroke=\"#0b0f0c\" stroke-width=\"1.3\"/><circle cx=\"28.32\" cy=\"33.68\" r=\"5.8\" style=\"fill:var(--rc,#3dffa2)\" stroke=\"#0b0f0c\" stroke-width=\"1.3\"/><circle cx=\"28.32\" cy=\"26.32\" r=\"5.8\" style=\"fill:var(--rc,#3dffa2)\" stroke=\"#0b0f0c\" stroke-width=\"1.3\"/><circle cx=\"35.68\" cy=\"26.32\" r=\"5.8\" style=\"fill:var(--rc,#3dffa2)\" stroke=\"#0b0f0c\" stroke-width=\"1.3\"/></g><circle cx=\"32\" cy=\"30\" r=\"2.6\" fill=\"#fff\" opacity=\".9\"/><path d=\"M32 36q1.5 7 -2.5 11\" stroke=\"#0b0f0c\" stroke-width=\"3.4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M32 36q1.5 7 -2.5 11\" style=\"stroke:var(--rc,#3dffa2)\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/><ellipse cx=\"26.5\" cy=\"24.5\" rx=\"2.2\" ry=\"1.4\" fill=\"#fff\"/><path d=\"M54 35.5L55.26 38.74L58.5 40L55.26 41.26L54 44.5L52.74 41.26L49.5 40L52.74 38.74z\" fill=\"#fff\" opacity=\"1\"/></svg>", "chip": "<svg class=\"achip\" width=\"24\" height=\"24\" viewBox=\"2 1 36 38\" aria-hidden=\"true\"><g filter=\"url(#a-ol)\"><path d=\"M4 17v4a16 13 0 0 0 32 0v-4z\" fill=\"url(#a-chs)\"/><polygon points=\"33.8,22.5 35.2,22.5 35.2,26.5 33.8,26.5\" fill=\"#f8f3e6\"/><polygon points=\"25.3,28.8 28.2,28.8 28.2,32.8 25.3,32.8\" fill=\"#f8f3e6\"/><polygon points=\"11.8,28.8 14.7,28.8 14.7,32.8 11.8,32.8\" fill=\"#f8f3e6\"/><polygon points=\"4.8,22.5 6.2,22.5 6.2,26.5 4.8,26.5\" fill=\"#f8f3e6\"/><ellipse cx=\"20\" cy=\"17\" rx=\"16\" ry=\"13\" fill=\"url(#a-chf)\"/><ellipse cx=\"20\" cy=\"17\" rx=\"13\" ry=\"10.6\" fill=\"none\" stroke=\"#f8f3e6\" stroke-width=\"3\" stroke-dasharray=\"4.4 3.6\"/><ellipse cx=\"20\" cy=\"17\" rx=\"9.2\" ry=\"7.5\" fill=\"#0a4a29\" stroke=\"url(#a-gold)\" stroke-width=\"1.8\"/><path d=\"M20 12.2l1.4 3.4 3.4 1.4-3.4 1.4L20 21.8l-1.4-3.4-3.4-1.4 3.4-1.4z\" fill=\"url(#a-gold)\"/></g><path d=\"M8 13a14 11 0 0 1 9-6\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\" opacity=\".75\"/></svg>"};
  (function artDefs() { if (!document.getElementById('artdefs')) document.body.insertAdjacentHTML('afterbegin', ART.DEFS); })();
  const LUCKY = () => ART.skin, CHARMC = () => ART.charm, WEAPC = () => ART.weapon;
  const POT_SVG = lv => ART['p' + lv] || ART.p1;
  const pctS = p => { const x = p * 100; return x >= 10 ? x.toFixed(1) : String(+x.toFixed(x >= .1 ? 2 : 3)); };
  const oddsRow = (L, kind) => odds(L, kind).map((p, k) => `<li class="r${k}" style="--rc:${RAR[k].c}"><i></i>${RAR[k].n}<b>${pctS(p)}%</b></li>`).join('');
  const potLine = v => v.pot ? `+${POTS[v.pot.lv - 1].boost * 100}% · ${v.pot.left} left` : 'None';
  function shopHTML(d, v) {
    const L = luck(), cp = cratePrice('skin'), hp = cratePrice('charm'), wpp = cratePrice('weapon'), have = v.cr.skin + v.cr.charm + v.cr.weapon;
    const buyBtn = (kind, cost) => {
      if (cost > d.S.bal) return `<button class="go" disabled>Need ${d.fmt(cost)} chips</button>`;
      const mx = maxBuy(kind); if (!mx) return `<button class="go" disabled>Inventory full</button>`;
      const q = Math.max(1, Math.min(mx, qty[kind])), t = bulk(kind, q);
      return `<div class="bulk" data-kind="${kind}" data-max="${mx}"><div class="bqrow"><span class="bqlab">How many?<small>up to ${mx.toLocaleString()} with your chips</small></span><input type="number" min="1" max="${mx}" step="1" value="${q}" data-qn inputmode="numeric" aria-label="Type a number of crates"><button class="vsb ghost sm" data-qmax="${kind}" type="button">Max</button></div>
        <input class="bqr" type="range" min="1" max="${mx}" step="1" value="${q}" data-qr aria-label="Number of crates" style="--p:${mx > 1 ? (q - 1) / (mx - 1) * 100 : 100}%">
        <button class="go" data-buy="${kind}">Buy ${q.toLocaleString()} for ${d.fmt(t.total)} chips</button></div>`;
    };
    return `
      <div class="shtop">
        <div><h1>Casino <em class="neon-t">Shop</em></h1><p>Everything you buy goes straight into your inventory, ready whenever you are.</p></div>
        <div class="shstat"><span><small>Your chips</small><b>${d.fmt(d.S.bal)}</b></span><a class="invlink" href="#inventory"><small>Inventory</small><b>${have ? `${have} crate${have === 1 ? '' : 's'} to open` : 'Open'} →</b></a></div>
      </div>
      <p class="msg shmsg ${noteK}" aria-live="polite">${noteTxt}</p>
      <div class="shtabs" role="tablist" aria-label="Shop sections">${STABS.map(([k, n, ic]) => `<button role="tab" data-stab="${k}" aria-selected="${stab === k}" class="${stab === k ? 'on' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>${n}</button>`).join('')}</div>
      ${stab !== 'crates' ? '' : `<div class="crates">
        <article class="crate">${LUCKY()}
          <div><h2>Lucky Crate</h2><p>One random skin for Chess, Plinko, Crash, Mines, Pool, Wheel or Table Hockey. Already own it? You get ${d.fmt(dupeAmt())} chips instead.</p>
          <ul class="odds">${oddsRow(L, 'skin')}</ul>${buyBtn('skin', cp)}<button class="vsb ghost cview-b" data-view="skin">See what's inside</button>${v.cr.skin ? `<p class="own">You have ${v.cr.skin} unopened</p>` : ''}</div>
        </article>
        <article class="crate ch">${CHARMC()}
          <div><h2>Charm Crate</h2><p>A charm for one game. For your next ${charmPlays()} bets there it adds 10–100% to your winnings and hands back 5–20% of what you lose. Head-to-head matches don't count.</p>
          <ul class="odds">${oddsRow(L, 'charm')}</ul>${buyBtn('charm', hp)}<button class="vsb ghost cview-b" data-view="charm">See what's inside</button>${v.cr.charm ? `<p class="own">You have ${v.cr.charm} unopened</p>` : ''}</div>
        </article>
        <article class="crate wp">${WEAPC()}
          <div><h2>Weapon Crate</h2><p>One of ${WPN.length} weapons to flex on your profile. Equip one for a passive boost across the casino (cheaper crates, more luck, bigger refills) and a finisher that plays when you win a party game.</p>
          <ul class="odds">${oddsRow(L, 'weapon')}</ul>${buyBtn('weapon', wpp)}<button class="vsb ghost cview-b" data-view="weapon">See what's inside</button>${v.cr.weapon ? `<p class="own">You have ${v.cr.weapon} unopened</p>` : ''}</div>
        </article>
      </div>
      <p class="note" style="margin-top:10px">A Lucky Crate costs 1% of your chips, a Weapon Crate 3% (at least ${d.fmt(WPN_MIN)}) and a Charm Crate 5%, never less than ${d.fmt(CRATE_MIN)}. Buying several at once prices each one off what you have left. Odds shown ${L ? `include +${Math.round(L * 100)}% luck` : 'without a luck potion'}; luck counts when you open a crate, not when you buy it.</p>`}
      ${stab !== 'potions' ? '' : `<h2 class="shh">Luck potions</h2>
      <p class="note">Drink one from your inventory and it lasts ${potRolls()} crate openings (any crate), raising the odds of the rarer tiers. Only one potion can be active at a time.</p>
      <div class="pots">${POTS.map(P => { const c = price(P.pct); return `<article class="pot${P.rb ? ' rb' : ''}" style="--rc:${P.c}">${POT_SVG(P.lv)}<div><h3>${P.n}</h3><p><b>+${P.boost * 100}%</b> luck · ${P.pct * 100}% of your chips</p><button class="vsb" data-buypot="${P.lv}" ${d.S.bal < 1 || c > d.S.bal ? 'disabled' : ''}>Buy · ${d.fmt(c)}</button>${v.pt[P.lv] ? `<small class="own">${v.pt[P.lv]} in your inventory</small>` : ''}</div></article>`; }).join('')}</div>
`}
      ${stab !== 'passes' ? '' : `<h2 class="shh">Game passes</h2>
      <p class="note">Bought once, yours forever. Switch them on or off whenever you like.</p>
      <div class="gps">${GPS.map(g => { const own = v.gp[g.id], on = v.opt[g.id]; return `<article class="gp ${own ? 'own' : ''}">${GP_SVG}<div><h3>${g.n}${own ? '<small>Owned</small>' : ''}</h3><p>${g.d}</p>${own ? passSwitch(g.id, on) : `<button class="go" data-buypass="${g.id}" ${g.cost > d.S.bal ? 'disabled' : ''}>${g.cost > d.S.bal ? `Need ${d.fmt(g.cost)} chips` : `Buy for ${d.fmt(g.cost)} chips`}</button>`}</div></article>`; }).join('')}</div>
`}
      ${stab !== 'styles' ? '' : `<h2 class="shh">Profile styles</h2>
      <p class="note">Change how your profile looks to everyone who opens it from the leaderboard. Buy once, swap any time from your profile.</p>
      <div class="pstys">${PSTY.map(x => { const own = v.ps.includes(x.id), on = v.pf.st === x.id; return `<article class="psty psty-${x.id}" style="--rc:${x.c}">${styleMini(x.id)}<div><h3>${x.n}${own ? '<small>Owned</small>' : ''}</h3><p>${x.d}</p>${own ? `<button class="vsb ${on ? 'ok' : 'ghost'}" data-pst="${x.id}" ${on ? 'disabled' : ''}>${on ? 'Equipped' : 'Equip'}</button>` : `<button class="vsb" data-buyst="${x.id}" ${x.cost > d.S.bal ? 'disabled' : ''}>Buy · ${d.fmt(x.cost)}</button>`}</div></article>`; }).join('')}</div>
`}
      <p class="note" style="margin-top:22px">Everything here is bought with play chips. There's no real money anywhere in the casino.</p>`;
  }
  const GP_SVG = '<svg class="gpi" viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="10" width="40" height="28" rx="7" fill="#c6f42d" stroke="#101b16" stroke-width="2.5"/><path d="M4 19h40" stroke="#101b16" stroke-width="2.5"/><path d="M14 25l6 4.5-6 4.5zM23 25l6 4.5-6 4.5z" fill="#101b16"/><path d="M33 25v9" stroke="#101b16" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="11" r="6" fill="#ffd84d" stroke="#101b16" stroke-width="2"/><path d="M35.5 11l1.8 1.8 3.4-3.6" fill="none" stroke="#101b16" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const passSwitch = (id, on) => `<button class="tgl" role="switch" aria-checked="${!!on}" data-tgl="${id}"><i></i><span>${on ? 'On' : 'Off'}</span></button>`;
  /* a tiny profile card in a style, for the shop and the style picker */
  function styleMini(id) { return `<div class="pmini ps-${id || 'def'}"><i class="pmc"></i><i class="pma"></i><i class="pmn"></i><i class="pmb"></i></div>`; }
  function invHTML(d, v) {
    const L = luck(), owned = SK.filter(s => v.sk.includes(s.id));
    const byR = RAR.map((r, k) => `<li class="r${k}" style="--rc:${r.c}"><i></i>${r.n}<b>${owned.filter(s => s.r === k).length}/${SK.filter(s => s.r === k).length}</b></li>`).join('');
    const crateCard = (kind, art, name) => `<article class="icrate ${kind === 'charm' ? 'ch' : kind === 'weapon' ? 'wp' : ''}">${art}<div><h3>${name}</h3><p class="cnt"><b>${v.cr[kind]}</b> unopened</p><div class="icbtns">${v.cr[kind] ? `<button class="go" data-open="${kind}" data-n="1">Open</button>${v.cr[kind] >= 2 ? `<button class="go g5" data-open="${kind}" data-n="5">Open ${Math.min(5, v.cr[kind])}</button>` : ''}` : `<a class="vsb ghost" href="#store">Buy in the shop</a>`}<button class="vsb ghost" data-view="${kind}">What's inside</button></div></div></article>`;
    const potCards = POTS.map(P => `<article class="pot${P.rb ? ' rb' : ''} ${v.pt[P.lv] ? '' : 'none'}" style="--rc:${P.c}">${POT_SVG(P.lv)}<div><h3>${P.n}</h3><p><b>+${P.boost * 100}%</b> luck · ${potRolls()} openings</p><p class="cnt"><b>${v.pt[P.lv]}</b> in stock</p>${v.pt[P.lv] ? (v.pot ? `<button class="vsb" disabled>${v.pot.lv === P.lv ? 'Active now' : 'One potion at a time'}</button>` : `<button class="vsb ok" data-drink="${P.lv}">Drink</button>`) : `<a class="vsb ghost" href="#store">Buy in the shop</a>`}</div></article>`).join('');
    const charms = CGAMES.filter(g => v.ch[g]).map(g => v.ch[g].map((c, i) => `<li style="--rc:${RAR[c.r].c}">${ART.clv}<span><b>${GNAME[g]}</b> ${RAR[c.r].n} · +${Math.round(CHARM[c.r].up * 100)}% wins · ${Math.round(CHARM[c.r].cut * 100)}% back</span><em>${i ? 'Queued · ' : 'Active · '}${c.left}/${Math.max(c.left, charmPlays())} plays<u style="width:${Math.min(100, c.left / charmPlays() * 100)}%"></u></em></li>`).join('')).join('');
    const potBox = v.pot ? (() => { const P = POTS[v.pot.lv - 1]; return `<div class="boost${P.rb ? ' rb' : ''}" style="--rc:${P.c}">${POT_SVG(P.lv)}<span><b>${P.n}</b> +${P.boost * 100}% luck on crate openings</span><em>${v.pot.left} openings left<u style="width:${Math.min(100, v.pot.left / POT_ROLLS * 100)}%"></u></em></div>`; })() : '';
    const list = tab === 'all' ? owned.slice().sort((a, b) => b.r - a.r) : SK.filter(s => s.g === tab);
    const card = s => { const has = v.sk.includes(s.id), isEq = v.eq[s.g] === s.id; if (!has && s.r === SECRET) return `<div class="lk lock r6" style="--rc:${RAR[s.r].c}"><div class="rart"><span class="qm">?</span></div><b>???</b><i>Secret</i><span class="lkd">${RAR[SECRET].w}% from a Lucky Crate</span></div>`; return `<div class="lk r${s.r} ${has ? '' : 'lock'} ${isEq ? 'eq' : ''}" style="--rc:${RAR[s.r].c}"><div class="rart">${preview(s.g, s.id)}${tab === 'all' ? `<small>${GNAME[s.g]}</small>` : ''}</div><b>${s.n}</b><i>${RAR[s.r].n}</i>${has ? `<button class="vsb ${isEq ? 'ok' : 'ghost'}" data-eq="${s.id}" ${isEq ? 'disabled' : ''}>${isEq ? 'Equipped' : 'Equip'}</button>` : '<span class="lkd">From the Lucky Crate</span>'}</div>`; };
    const classic = tab === 'all' ? '' : (() => { const eq = v.eq[tab]; return `<div class="lk ${!eq ? 'eq' : ''}" style="--rc:#8fb3a2"><div class="rart">${preview(tab)}</div><b>Classic</b><i>Default</i><button class="vsb ${!eq ? 'ok' : 'ghost'}" data-eq="def-${tab}" ${!eq ? 'disabled' : ''}>${!eq ? 'Equipped' : 'Equip'}</button></div>`; })();
    return `
      <div class="shtop">
        <div><h1><em class="neon-t">Inventory</em></h1><p>Your crates, potions, boosts and skins. Open crates here, drink potions, and pick the look for every table.</p></div>
        <div class="shstat"><span><small>Skins</small><b>${owned.length}/${SK.length}</b></span><span><small>Crates opened</small><b>${v.st.skin + v.st.charm + v.st.weapon}</b></span><span><small>Best pull</small><b style="color:${v.st.best >= 0 ? RAR[v.st.best].c : 'inherit'}">${v.st.best >= 0 ? RAR[v.st.best].n : '–'}</b></span></div>
      </div>
      <p class="msg shmsg ${noteK}" aria-live="polite">${noteTxt}</p>
      <div class="shtabs itabs" role="tablist" aria-label="Inventory sections">${ITABS.map(([k, n, ic]) => `<button role="tab" data-itab="${k}" aria-selected="${itab === k}" class="${itab === k ? 'on' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg>${n}${itCount(k, v, owned)}</button>`).join('')}</div>
      ${itab !== 'crates' ? '' : `<h2 class="shh">Crates</h2>
      <div class="icrates">${crateCard('skin', LUCKY(), 'Lucky Crate')}${crateCard('weapon', WEAPC(), 'Weapon Crate')}${crateCard('charm', CHARMC(), 'Charm Crate')}</div>
      <div class="autorow">${v.gp.skip ? `<span><b>Auto Skip</b> game pass · crates open instantly</span>${passSwitch('skip', v.opt.skip)}` : `<span><b>Auto Skip</b> · skip the reel every time. Get the game pass in the shop.</span><a class="vsb ghost" href="#store">Game passes →</a>`}</div>
      <p class="note" style="margin-top:8px">Odds right now: </p><ul class="odds">${oddsRow(L)}</ul>`}
      ${itab !== 'boosts' ? '' : `<h2 class="shh">Active boosts</h2>
      ${potBox || charms ? `${potBox}${charms ? `<ul class="chlist">${charms}</ul>` : ''}` : '<p class="note">Nothing active. Drink a potion below, or open a Charm Crate.</p>'}
      <h2 class="shh">Potions</h2>${v.pot ? `<p class="note">Only one luck potion can be active at a time. Your ${POTS[v.pot.lv - 1].n} has ${v.pot.left} openings left.</p>` : ''}
      <div class="pots">${potCards}</div>`}
      ${itab !== 'titles' ? '' : ttSection(v)}
      ${itab !== 'weapons' ? '' : `<h2 class="shh">Weapons <small>${v.wp.length} of ${WPN.length}</small></h2>
      ${wpLocker(d, v)}`}
      ${itab !== 'skins' ? '' : `<h2 class="shh">Skins <small>${owned.length} of ${SK.length}</small></h2>
      <ul class="odds rcount">${byR}</ul>
      <div class="ltabs"><button data-tab="all" aria-pressed="${tab === 'all'}">All owned <small>${owned.length}</small></button>${GAMES.map(g => `<button data-tab="${g}" aria-pressed="${g === tab}">${GNAME[g]} <small>${SK.filter(s => s.g === g && v.sk.includes(s.id)).length}/${SK.filter(s => s.g === g).length}</small></button>`).join('')}</div>
      <div class="locker">${classic}${list.map(card).join('') || (tab === 'all' ? '<p class="note">No skins yet. Open a Lucky Crate to get your first one.</p>' : '')}</div>`}`;
  }
  function itCount(k, v, owned) { const n = k === 'crates' ? v.cr.skin + v.cr.charm + v.cr.weapon : k === 'boosts' ? POTS.reduce((a, P) => a + (v.pt[P.lv] || 0), 0) : 0; return n ? `<small class="itn">${n}</small>` : ''; }
  function title(id) {
    const t = TTID[id], d = D(); if (!t || !d) return; const v = inv(); if (v.tt.includes(id)) return;
    v.tt = TT.map(x => x.id).filter(x => x === id || v.tt.includes(x)); if (!v.te) v.te = id; d.save(); refresh();
    ttQ.push(id); setTimeout(ttNext, 700);
  }
  const ttQ = []; let ttBusy = false;
  function ttNext() { // one unlock card at a time, never on top of a crate opening
    if (ttBusy || !ttQ.length) return;
    if (document.body.classList.contains('crlock') || (modal && !modal.hidden)) return setTimeout(ttNext, 1200);
    const d = D(), t = TTID[ttQ.shift()]; ttBusy = true;
    if (d.popCard) d.popCard('🏆 Title unlocked', t.n, `<li class="ttpop">${ttBadge(t.id, true)}</li><li>${t.d}</li>`, t.c, 4600);
    [660, 880, 1320].forEach((f, i) => setTimeout(() => d.tone(f, .16, 'triangle', .05), i * 110));
    setTimeout(() => { ttBusy = false; ttNext(); }, ttQ.length ? 4000 : 4800);
  }
  function tcount(k) { const t = TTID[k]; if (!t || !t.need) return; const v = inv(); if (v.tt.includes(k)) return; v.tc[k] = (v.tc[k] || 0) + 1; D().save(); if (v.tc[k] >= t.need) title(k); }
  function ttStats() { const d = D(); if (!d) return; const S = d.S, g = S.g || {};
    const prof = ['crash', 'plinko', 'mines', 'wheel'].reduce((a, k) => a + (g[k] ? (Number(g[k].won) || 0) - (Number(g[k].wag) || 0) : 0), 0);
    if (prof >= 1e8) title('goat'); if ((Number(S.lost) || 0) >= 1e8) title('loser'); }
  function ttCheck() { const v = inv(); if (v.sk.some(id => BYID[id] && BYID[id].r === SECRET)) title('chosen'); if (v.wp.some(id => WPID[id] && WPID[id].r === SECRET)) title('void'); ttStats(); }
  function ttPay(b, m, g, w) { if (g === 'crash' && w > 0 && m >= 50) title('rocket'); ttStats(); }
  function ttSection(v) {
    const own = v.tt.length;
    const cards = TT.map(t => { const has = v.tt.includes(t.id), on = v.te === t.id, n = t.need ? Math.min(t.need, v.tc[t.id] || 0) : 0;
      return `<div class="ttc${has ? '' : ' lock'}${on ? ' eq' : ''}" style="--rc:${t.c}"><span class="ttw">${ttBadge(t.id)}${has ? '' : '<span class="ttlk" aria-label="Locked"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></span>'}</span><p>${t.d}</p>${!has && t.need ? `<div class="ttpr"><u style="width:${n / t.need * 100}%"></u></div><small class="ttn">${n} / ${t.need}</small>` : ''}${has ? `<button class="vsb ${on ? 'ok' : 'ghost'} sm" data-tteq="${on ? 'none' : t.id}">${on ? 'On your profile · Hide' : 'Show on profile'}</button>` : '<span class="lkd">Locked</span>'}</div>`; }).join('');
    return `<h2 class="shh">Titles <small>${own} of ${TT.length}</small></h2><div class="ttgrid">${cards}</div>`;
  }
  // admin tools: find a weapon by name, add weapons to the inventory
  function wpFind(q) { q = String(q || '').toLowerCase().replace(/[^a-z0-9]/g, ''); if (!q) return null; const n = w => w.n.toLowerCase().replace(/[^a-z0-9]/g, '');
    return WPN.find(w => w.id === q || n(w) === q) || WPN.find(w => n(w).includes(q) || w.id.includes(q)) || null; }
  function wpSpawn(ids) { const v = inv(), got = []; for (const id of ids) if (WPID[id] && !v.wp.includes(id)) { v.wp.push(id); got.push(id); }
    if (got.length) { v.wp = WPN.map(w => w.id).filter(id => v.wp.includes(id)); if (!v.we) v.we = got[0]; D().save(); refresh(); ttCheck(); } return got; }
  function wpLocker(d, v) {
    const W = myWp();
    const cur = W ? `<div class="wpcur" style="--rc:${RAR[W.r].c};--wc:${W.c}">${wpSvg(W.id)}<div><small>Equipped</small><b>${W.n}</b><span>${W.d}</span><button class="vsb ghost sm" data-eq="wp-none">Put away</button>${d.ADMIN ? `<button class="vsb ghost sm" data-wpplay="${W.id}">▶ Play animation</button>` : ''}</div></div>`
      : `<p class="note">${v.wp.length ? 'No weapon equipped. Pick one below.' : 'No weapons yet. Open a Weapon Crate to get your first one.'}</p>`;
    const cards = WPN.filter(w => v.wp.includes(w.id)).map(w => { const has = true, on = v.we === w.id, rc = RAR[w.r].c;
      if (!has && w.r === SECRET) return `<div class="lk wlk lock r6" style="--rc:${rc}"><div class="rart"><span class="qm">?</span></div><b>???</b><i>Secret</i><span class="lkd">0.002% from a Weapon Crate</span></div>`;
      return `<div class="lk wlk r${w.r} ${has ? '' : 'lock'} ${on ? 'eq' : ''}" style="--rc:${rc};--wc:${w.c}"><div class="rart wart">${wpSvg(w.id)}</div><b>${w.n}</b><i>${RAR[w.r].n}</i><span class="wpd">${w.d}</span>${has ? `<button class="vsb ${on ? 'ok' : 'ghost'}" data-eq="${w.id}" ${on ? 'disabled' : ''}>${on ? 'Equipped' : 'Equip'}</button>` : '<span class="lkd">From the Weapon Crate</span>'}${d.ADMIN ? `<button class="vsb ghost sm wpplay" data-wpplay="${w.id}">▶ Animation</button>` : ''}</div>`; }).join('');
    return cards ? `${cur}<div class="locker wlocker">${cards}</div>` : cur;
  }
  /* ================= the party finisher: plays when the winner has a weapon ================= */
  let finEl = null;
  function finisher(id, who, o) {
    const w = WPID[id], d = D(); if (!w || !d) return; o = o || {};
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (finEl) { if (finEl._cleanup) finEl._cleanup(); finEl.remove(); finEl = null; }
    if (w.r >= MYTHIC) return bigFinish(w, who, o, d);
    const cine = false;
    const el = finEl = document.createElement('div'); const f = w.f, dur = o.short ? 1700 : 2700;
    el.className = `wfin f-${f} wr${w.r}${o.short ? ' wshort' : ''}${o.mine ? ' wmine' : ''}`; el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('--wc', w.c); el.style.setProperty('--rc', RAR[w.r].c); el.style.setProperty('--dur', dur + 'ms');
    const cut = '<svg class="wf-cut" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice"><path class="c2" d="M-20 92L180 8" pathLength="1"/><path d="M-20 92L180 8" pathLength="1"/></svg>';
    const fx = f === 'slash' ? cut : f === 'void' ? `<div class="wf-half a"></div><div class="wf-half b"></div>${cut}` : f === 'smash' ? '<i class="wf-ring"></i><i class="wf-ring r2"></i><svg class="wf-crack" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><path d="M50 52L38 40L30 42L18 30M50 52L62 38L74 40L84 26M50 52L46 66L34 74L28 90M50 52L60 64L72 66L80 84M50 52L70 52L82 58" pathLength="1"/></svg>' : '<i class="wf-trail"></i><i class="wf-ring hitr"></i>';
    const hitAt = f === 'smash' ? 380 : f === 'shot' ? 300 : 420; 
    el.innerHTML = `<i class="wf-dim"></i>${fx}<div class="wf-wpn">${wpSvg(w.id)}</div><i class="wf-flash"></i><div class="wf-cap"><small>${o.mine ? 'You win' : 'Winner'}</small><b>${d.esc(who || '')}</b><span>${w.n}</span></div>`;
    document.body.appendChild(el);
    if (f === 'shot') d.tone(1400, .05, 'square', .04);
    else d.tone(f === 'smash' ? 180 : 900, .18, f === 'smash' ? 'sawtooth' : 'triangle', .04);
    setTimeout(() => { if (!el.isConnected) return; d.tone(f === 'smash' ? 70 : f === 'void' ? 110 : 200, .45, 'sawtooth', .07); d.tone(f === 'void' ? 1320 : 990, .22, 'triangle', .05);
      if (f === 'smash' || f === 'void') { const a = document.querySelector('.app'); if (a) { a.classList.remove('wshk'); void a.offsetWidth; a.classList.add('wshk'); } }
      if (o.mine) d.burst(innerWidth / 2, innerHeight / 2, 70, [w.c, '#ffffff', RAR[w.r].c], 'spark', 380); }, hitAt);
    requestAnimationFrame(() => el.classList.add('wgo'));
    setTimeout(() => { el.classList.add('wout'); setTimeout(() => { el.remove(); if (finEl === el) finEl = null; }, 400); }, dur);
  }

  /* ================= Mythic and Secret finishers: a full-screen attack, then "NAME WINS" ================= */
  const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  function bigFinish(w, who, o, d) {
    const kind = w.f === 'void' ? 'rip' : w.f === 'smash' ? 'shatter' : 'spell';
    const el = finEl = document.createElement('div'), dur = o.short ? 4000 : 5400, name = d.esc(who || 'Someone');
    el.className = `wbig b-${kind}${o.short ? ' wshort' : ''}`; el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('--wc', w.c); el.style.setProperty('--rc', RAR[w.r].c);
    el.innerHTML = `<i class="wb-dim"></i><canvas class="wb-cv"></canvas><div class="wb-stage"></div><i class="wb-flash"></i><div class="wb-win"><b data-t="${name}">${name}</b><em>WINS</em><span>${RAR[w.r].n} · ${w.n}</span></div>`;
    document.body.appendChild(el);
    const W = innerWidth, H = innerHeight, dpr = Math.min(1.5, devicePixelRatio || 1), cv = el.querySelector('.wb-cv');
    cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const at = (ms, f) => setTimeout(() => { if (el.isConnected) f(); }, ms);
    const shake = () => { el.classList.remove('bshk'); void el.offsetWidth; el.classList.add('bshk'); const a = document.querySelector('.app'); if (a) { a.classList.remove('wshk'); void a.offsetWidth; a.classList.add('wshk'); } };
    const flash = () => { el.classList.remove('bfl'); void el.offsetWidth; el.classList.add('bfl'); };
    const parts = []; let draw = null; const t0 = performance.now();
    const spark = (x, y, n, cols, sp, extra) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (sp || 8) * (.25 + Math.random()); parts.push(Object.assign({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1 + Math.random() * 2.4, life: 40 + Math.random() * 60, age: 0, c: cols[i % cols.length] }, extra || {})); } };
    const loop = now => {
      if (!el.isConnected) return; c.clearRect(0, 0, W, H); if (draw) draw(now - t0);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age++;
        if (p.to) { p.vx = p.vx * .9 + (p.to[0] - p.x) * .012; p.vy = p.vy * .9 + (p.to[1] - p.y) * .012; } else { p.vx *= p.dr || .965; p.vy = p.vy * (p.dr || .965) + (p.g || 0); }
        p.x += p.vx; p.y += p.vy; const k = 1 - p.age / p.life; if (k <= 0 || (p.to && Math.hypot(p.to[0] - p.x, p.to[1] - p.y) < 6)) { parts.splice(i, 1); continue; }
        const a = Math.min(1, k * 1.6), rr = p.r * (.5 + k * .5); c.fillStyle = p.c; c.globalAlpha = a * .22; c.beginPath(); c.arc(p.x, p.y, rr * 3, 0, 7); c.fill(); c.globalAlpha = a; c.beginPath(); c.arc(p.x, p.y, rr, 0, 7); c.fill(); }
      c.restore(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    let done = false; el._cleanup = () => {};
    const x = { el, st: el.querySelector('.wb-stage'), c, W, H, d, w, o, at, shake, flash, spark, parts, setDraw: f => { draw = f; } };
    const textAt = SCN[kind](x);
    at(textAt, () => { el.classList.add('wn'); shake(); d.tone(55, .7, 'sawtooth', .07); d.tone(110, .5, 'square', .03);
      if (o.mine) d.burst(W / 2, H / 2, 140, [w.c, '#ffffff', RAR[w.r].c], 'spark', 440); });
    requestAnimationFrame(() => el.classList.add('bgo'));
    const end = () => { if (done) return; done = true; try { el._cleanup(); } catch (e) {} el.remove(); if (finEl === el) finEl = null; };
    at(dur, () => { el.classList.add('bout'); setTimeout(end, 600); });
    setTimeout(() => { if (!done) { try { el._cleanup(); } catch (e) {} } }, dur + 2000); // the page always comes back
  }
  const SCN = {
    /* Hellfire Axe: thrown end over end at the camera, cracks the glass, then smashes through it */
    shatter(x) {
      const { st, c, W, H, d, at, shake, flash, spark, parts } = x, ix = W * .5, iy = H * .44, T = 720, B = T + 560, S = Math.min(W, H) / 800;
      st.innerHTML = `<div class="wb-throw">${wpSvg(x.w.id)}</div>`;
      for (let i = 0; i < 6; i++) at(i * 115, () => d.tone(160 + i * 70, .09, 'sawtooth', .02 + i * .004));
      const N = 14, R = Math.hypot(W, H), rays = [];
      for (let i = 0; i < N; i++) { const a = i / N * 6.283 + (Math.random() - .5) * .3, pts = [[ix, iy]]; let r = 0;
        while (r < R) { r += (24 + Math.random() * 70) * Math.max(.7, S); const aa = a + (Math.random() - .5) * .14; pts.push([ix + Math.cos(aa) * r, iy + Math.sin(aa) * r]); } rays.push(pts); }
      const atR = (p, r) => { for (let k = 1; k < p.length; k++) { const d0 = Math.hypot(p[k - 1][0] - ix, p[k - 1][1] - iy), d1 = Math.hypot(p[k][0] - ix, p[k][1] - iy); if (d1 >= r) { const f = (r - d0) / ((d1 - d0) || 1); return [p[k - 1][0] + (p[k][0] - p[k - 1][0]) * f, p[k - 1][1] + (p[k][1] - p[k - 1][1]) * f]; } } return p[p.length - 1]; };
      const rings = [45, 110, 200, 330, 520].map(v => v * S), radii = [0, ...rings, R], shards = [];
      for (let i = 0; i < N; i++) for (let j = 0; j < radii.length - 1; j++) {
        const A = rays[i], Bq = rays[(i + 1) % N], q = [atR(A, radii[j]), atR(A, radii[j + 1]), atR(Bq, radii[j + 1]), atR(Bq, radii[j])];
        const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4, dx = cx - ix, dy = cy - iy, dl = Math.hypot(dx, dy) || 1, sp = (3 + Math.random() * 7) * (1.2 - j * .12);
        shards.push({ q: q.map(p => [p[0] - cx, p[1] - cy]), x: cx, y: cy, vx: dx / dl * sp, vy: dy / dl * sp - 3 - Math.random() * 3, a: 0, va: (Math.random() - .5) * .14, j, z: 1 });
      }
      const shG = c.createLinearGradient(-60, -60, 60, 60); shG.addColorStop(0, 'rgba(40,46,54,.82)'); shG.addColorStop(.45, 'rgba(150,170,190,.35)'); shG.addColorStop(.55, 'rgba(30,34,40,.8)'); shG.addColorStop(1, 'rgba(60,70,84,.7)');
      const ring = (r, k) => { c.beginPath(); rays.forEach((p, i) => { const pt = atR(p, r * (.92 + (i * 37 % 9) / 50)); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }); c.closePath(); c.globalAlpha = .55 * k; c.stroke(); c.globalAlpha = 1; };
      x.setDraw(t => {
        if (t < T) return;
        if (t < B) { const k = Math.min(1, (t - T) / 160);
          c.save(); c.strokeStyle = '#fff';
          for (const lw of [5, 1.4]) { c.lineWidth = lw; c.globalAlpha = lw > 2 ? .18 : 1; c.beginPath(); for (const p of rays) { const n = Math.max(2, Math.ceil(p.length * k)); c.moveTo(p[0][0], p[0][1]); for (let q = 1; q < n; q++) c.lineTo(p[q][0], p[q][1]); } c.stroke(); }
          c.globalAlpha = 1; c.lineWidth = 1.2; rings.forEach((r, i) => { if (k > i / rings.length) ring(r, k); });
          const g = c.createRadialGradient(ix, iy, 0, ix, iy, 110 * S + 40); g.addColorStop(0, 'rgba(255,220,180,.65)'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
          const sh = c.createLinearGradient(0, 0, W, H); sh.addColorStop(.3, 'rgba(255,255,255,0)'); sh.addColorStop(.42, 'rgba(255,255,255,.07)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); c.fillStyle = sh; c.fillRect(0, 0, W, H);
          c.restore(); return; }
        const dt = t - B; c.fillStyle = shG; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.3;
        for (const s of shards) { if (dt > s.j * 35) { s.vy += .5; s.x += s.vx; s.y += s.vy; s.a += s.va; s.z += .004; }
          if (s.y > H + 400) continue;
          c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.scale(s.z, s.z); c.beginPath(); s.q.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
          c.fill(); c.stroke(); c.restore(); }
      });
      at(T, () => { x.el.classList.add('hit'); shake(); flash(); d.tone(85, .5, 'sawtooth', .08); for (let i = 0; i < 9; i++) setTimeout(() => d.tone(2400 + Math.random() * 2600, .05, 'triangle', .022), i * 22);
        spark(ix, iy, 70, ['#ffffff', '#ffd27a', '#ff6a1a'], 11); });
      at(B, () => { x.el.classList.add('brk'); shake(); d.tone(60, .8, 'sine', .12); for (let i = 0; i < 16; i++) setTimeout(() => d.tone(1800 + Math.random() * 3200, .06, 'triangle', .025), i * 30);
        spark(ix, iy, 160, ['#fff6c9', '#ffb020', '#ff6a1a', '#ff3b2e'], 16);
        const em = setInterval(() => { if (!x.el.isConnected) return clearInterval(em); for (let i = 0; i < 4; i++) parts.push({ x: Math.random() * W, y: H + 10, vx: (Math.random() - .5) * 1.2, vy: -2 - Math.random() * 3.5, g: -.015, dr: .995, r: 1 + Math.random() * 2.2, life: 150, age: 0, c: ['#ffb020', '#ff6a1a', '#ff3b2e', '#fff6c9'][i] }); }, 40); });
      return B + 320;
    },
    /* Bloodmoon Scepter: the scepter rises, a rune circle draws itself, power gathers, then the spell blasts the screen */
    spell(x) {
      const { st, W, H, d, at, shake, flash, spark, parts } = x, vm = Math.min(W, H) / 100;
      const ring = (r, n, off, sz) => Array.from({ length: n }, (_, i) => { const a = i / n * 360 + off; return `<text x="0" y="${-r}" transform="rotate(${a})" font-size="${sz}" text-anchor="middle" dominant-baseline="middle">${RUNES[(i * 7 + off) % RUNES.length]}</text>`; }).join('');
      const star = (r, k) => { const p = []; for (let i = 0; i < k; i++) { const a = (i * 2 / k * 2 - .5) * Math.PI; p.push(`${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`); } return p.join(' '); };
      const tri = (r, rot) => [0, 1, 2].map(i => { const a = (i / 3 * 2 - .5) * Math.PI + rot; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`; }).join(' ');
      st.innerHTML = `<div class="wb-circle"><svg viewBox="-100 -100 200 200">
        <g class="r1"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="10s" repeatCount="indefinite"/><circle class="ln" r="96" pathLength="1"/><circle class="ln" r="80" pathLength="1"/>${ring(88, 28, 0, 9)}</g>
        <g class="r2"><animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="7s" repeatCount="indefinite"/><polygon class="ln" points="${tri(76, 0)}" pathLength="1"/><polygon class="ln" points="${tri(76, Math.PI)}" pathLength="1"/><circle class="ln" r="44" pathLength="1"/>${ring(52, 14, 5, 8)}</g>
        <g class="r1"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="12s" repeatCount="indefinite"/><polygon class="ln" points="${star(36, 5)}" pathLength="1"/><circle class="ln" r="14" pathLength="1"/></g></svg></div>
        <i class="wb-beam"></i><i class="wb-blast"></i><div class="wb-caster"><div>${wpSvg(x.w.id)}</div></div>`;
      const cy = H * .36, oy = H + 2 * vm - 50 * vm + .23 * 50 * vm, ox = W / 2;
      const beam = st.querySelector('.wb-beam'); beam.style.top = cy + 'px'; beam.style.height = Math.max(0, oy - cy) + 'px';
      [110, 131, 147, 165, 196, 220].forEach((f, i) => at(250 + i * 200, () => d.tone(f, .35, 'sine', .05)));
      const gather = setInterval(() => { if (!x.el.isConnected) return clearInterval(gather);
        for (let i = 0; i < 5; i++) { const e = Math.random() * 4 | 0, px = e === 0 ? 0 : e === 1 ? W : Math.random() * W, py = e === 2 ? 0 : e === 3 ? H : Math.random() * H;
          parts.push({ x: px, y: py, vx: 0, vy: 0, to: [ox, oy], r: 1.2 + Math.random() * 2, life: 120, age: 0, c: ['#ff2e4d', '#ff8a9a', '#ffd0d6', '#b0001e'][i % 4] }); } }, 30);
      at(1450, () => { clearInterval(gather); x.el.classList.add('cast'); flash(); d.tone(880, .3, 'triangle', .05); d.tone(1175, .3, 'triangle', .04); });
      at(1650, () => { x.el.classList.add('blast'); shake(); flash(); d.tone(45, 1, 'sine', .14); d.tone(90, .6, 'sawtooth', .06);
        spark(ox, cy, 200, ['#ffffff', '#ff8a9a', '#ff2e4d', '#ffd0d6'], 18); });
      return 1800;
    },
    /* Void Katana: one diagonal cut, the screen splits along it and tears open into the void */
    rip(x) {
      const { st, c, W, H, d, at, shake, flash } = x, app = document.querySelector('.app');
      const tall = H > W, y0 = H * (tall ? .64 : .8), y1 = H * (tall ? .36 : .2), L = Math.hypot(W, y0 - y1), px = (y0 - y1) / L, py = W / L, ang = Math.atan2(y1 - y0, W) * 180 / Math.PI;
      const N = 30, edge = [];
      for (let i = 0; i <= N; i++) { const f = i / N, j = i === 0 || i === N ? 0 : (Math.random() - .5) * 30; edge.push([f * W + px * j, y0 + (y1 - y0) * f + py * j]); }
      const pts = edge.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
      const poly = a => 'polygon(' + a.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',') + ')';
      const topC = poly([[-60, -60], [W + 60, -60], [W + 60, edge[N][1]], ...edge.slice().reverse(), [-60, edge[0][1]]]);
      const botC = poly([[-60, edge[0][1]], ...edge, [W + 60, edge[N][1]], [W + 60, H + 60], [-60, H + 60]]);
      x.el.style.setProperty('--ang', (ang * .55).toFixed(1) + 'deg');
      st.innerHTML = `<svg class="wb-sl" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}" pathLength="1"/></svg><div class="wb-kat">${wpSvg(x.w.id)}</div>`;
      const kat = st.querySelector('.wb-kat'), ks = kat.offsetWidth || 300, rot = ang + 45;
      kat.animate([{ transform: `translate(${-ks - 40}px,${y0 + 60 - ks / 2}px) rotate(${rot}deg)`, opacity: 1 }, { transform: `translate(${W + 40}px,${y1 - 60 - ks / 2}px) rotate(${rot}deg)`, opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
      at(60, () => { d.tone(2200, .08, 'square', .03); d.tone(1100, .2, 'triangle', .04); });
      const stars = Array.from({ length: 260 }, () => ({ a: Math.random() * 6.283, r: Math.random() * Math.hypot(W, H) * .5, s: .4 + Math.random() * 2.2, c: Math.random() < .7 ? '#c6f42d' : Math.random() < .5 ? '#3dffa2' : '#f4ffd0' }));
      let bolts = [], split = 1e9;
      x.setDraw(t => {
        if (t < split) return; const cx = W / 2, cy = (y0 + y1) / 2;
        c.fillStyle = '#010301'; c.fillRect(0, 0, W, H);
        const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * .6); g.addColorStop(0, 'rgba(198,244,45,.35)'); g.addColorStop(.25, 'rgba(61,255,162,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.save(); c.globalCompositeOperation = 'lighter';
        for (const s of stars) { s.r += s.s * (1 + s.r / 200); if (s.r > Math.hypot(W, H) * .6) { s.r = Math.random() * 40; s.a = Math.random() * 6.283; }
          const xx = cx + Math.cos(s.a) * s.r, yy = cy + Math.sin(s.a) * s.r, tl = s.s * 4 * (1 + s.r / 300);
          c.strokeStyle = s.c; c.globalAlpha = Math.min(1, s.r / 120); c.lineWidth = 1.2; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx - Math.cos(s.a) * tl, yy - Math.sin(s.a) * tl); c.stroke(); }
        if (Math.random() < .35) { const f = Math.random(), bx = f * W, by = y0 + (y1 - y0) * f, b = [[bx, by]]; for (let k = 0; k < 7; k++) { const l = b[b.length - 1]; b.push([l[0] + (Math.random() - .3) * 60, l[1] + (Math.random() - .5) * 70]); } bolts.push({ b, life: 8 }); }
        bolts = bolts.filter(b => b.life-- > 0); for (const b of bolts) for (const lw of [7, 1.6]) { c.globalAlpha = lw > 2 ? .2 : 1; c.strokeStyle = b.life > 4 ? '#f4ffd0' : '#c6f42d'; c.lineWidth = lw; c.beginPath(); b.b.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
        c.globalAlpha = 1;
        c.restore();
      });
      let halves = [];
      at(380, () => {
        if (!app) return; const sy = scrollY, bg = getComputedStyle(document.body), cl = app.cloneNode(true);
        cl.querySelectorAll('iframe,video,script').forEach(n => n.remove());
        const oc = app.querySelectorAll('canvas'), cc = cl.querySelectorAll('canvas'); cc.forEach((k, i) => { try { if (oc[i] && oc[i].width) k.getContext('2d').drawImage(oc[i], 0, 0); } catch (e) {} });
        const mk = (cls, clip, node) => { const h = document.createElement('div'); h.className = 'wb-half ' + cls; h.style.clipPath = clip; h.style.backgroundColor = bg.backgroundColor; h.style.backgroundImage = bg.backgroundImage;
          const pg = document.createElement('div'); pg.className = 'wb-pg'; pg.style.top = -sy + 'px'; pg.appendChild(node); h.appendChild(pg);
          h.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}"/></svg>`); return h; };
        halves = [mk('t', topC, cl), mk('b', botC, cl.cloneNode(true))];
        const b2 = halves[1].querySelectorAll('canvas'); oc.forEach((k, i) => { try { if (b2[i] && k.width) b2[i].getContext('2d').drawImage(k, 0, 0); } catch (e) {} });
        halves.forEach(h => st.appendChild(h)); app.style.visibility = 'hidden'; split = 0; x.el.classList.add('split', 'open'); flash(); shake(); d.tone(40, 1.4, 'sine', .14); d.tone(75, .8, 'sawtooth', .05);
      });
      x.el._cleanup = () => { if (app) app.style.visibility = ''; halves.forEach(h => h.remove()); halves = []; };
      at(980, () => { x.el.classList.add('tear'); shake(); d.tone(233, .9, 'sawtooth', .035); d.tone(247, .9, 'sawtooth', .035); d.tone(35, 1.2, 'sine', .12); });
      const shut = x.o.short ? 3300 : 4650;
      at(shut, () => { x.el.classList.add('shut'); });
      at(shut + 230, () => { flash(); shake(); d.tone(60, .5, 'sawtooth', .08); x.el._cleanup(); split = 1e9; x.el.classList.add('closed'); });
      return 1150;
    }
  };

  /* ================= profile ================= */
  let profOther = null; // another player's board row, or null for your own profile
  function setProf(row) { profOther = row || null; profEdit = false; profPick = false; }
  function rarest(ids, n) { return ids.filter(id => BYID[id]).map(id => BYID[id]).sort((a, b) => b.r - a.r || GAMES.indexOf(a.g) - GAMES.indexOf(b.g)).slice(0, n); }
  // compact public profile, published on the leaderboard doc
  function pubProf() {
    const d = D(); if (!d) return null; const S = d.S, v = inv(), n = x => Math.round((Number(x) || 0) * 100) / 100, pf = v.pf;
    return { w: Math.floor(Number(S.wins) || 0), l: Math.floor(Number(S.losses) || 0), e: n(S.earned), lo: n(S.lost), bw: n(S.bigw), c: v.st.skin + v.st.charm + v.st.weapon, b: v.st.best, n: v.sk.length,
      sk: (pf.sc.length ? pf.sc.map(id => BYID[id]) : rarest(v.sk, SHOW_MAX)).map(s => s.id), pick: pf.sc.length ? 1 : 0, bio: pf.bio, av: pf.av, st: pf.st, hide: pf.hide, wp: v.we || '', nw: v.wp.length, tt: v.te || '' };
  }
  let profEdit = false, profPick = false;
  function avHTML(av, un) {
    if (av && av.startsWith('e:')) { const i = Number(av.slice(2)); return `<span class="ave" style="background:radial-gradient(circle at 35% 30%,${AVBG[i]}cc,${AVBG[i]} 70%)">${AVE[i]}</span>`; }
    if (av) return `<img src="${av}" alt="">`;
    return `<span>${D().esc((un.replace(/^@/, '')[0] || '?').toUpperCase())}</span>`;
  }
  function unWait() { const v = inv(); return v.pf.unAt ? Math.max(0, v.pf.unAt + UN_GAP - Date.now()) : 0; }
  const day = ms => new Date(ms).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  function profHTML(d) {
    const me = !profOther, num = x => Number(x) || 0, v = inv();
    let p, un, net, rounds, bestX, wag;
    if (me) { const S = d.S; p = pubProf(); un = d.UN || 'You'; net = num(S.won) - num(S.wag); rounds = num(S.rounds); bestX = num(S.best); wag = num(S.wag); }
    else { const r = profOther, q = (r.pf && typeof r.pf === 'object') ? r.pf : {}; un = r.un || 'Player'; net = num(r.net); rounds = num(r.rounds); bestX = num(r.best); wag = null;
      p = { w: num(q.w), l: num(q.l), e: num(q.e), lo: num(q.lo), bw: num(q.bw), c: num(q.c), b: Number.isInteger(q.b) ? Math.max(-1, Math.min(RAR.length - 1, q.b)) : -1, n: num(q.n),
        sk: Array.isArray(q.sk) ? q.sk.filter(id => typeof id === 'string' && BYID[id]).slice(0, SHOW_MAX) : [], pick: !!q.pick, none: !r.pf,
        bio: typeof q.bio === 'string' ? q.bio.slice(0, BIO_MAX) : '', av: okAv(q.av) ? q.av : '', st: PSID[q.st] ? q.st : '', hide: Array.isArray(q.hide) ? q.hide : [], wp: WPID[q.wp] ? q.wp : '', nw: num(q.nw), tt: TTID[q.tt] ? q.tt : '' }; }
    const show = p.pick ? p.sk.map(id => BYID[id]) : rarest(p.sk, SHOW_MAX), rc = p.b >= 0 ? RAR[p.b].c : '#8fb3a2', games = p.w + p.l, wr = games ? Math.round(p.w / games * 100) : null;
    const sg = x => x > 0 ? '+' : x < 0 ? '−' : '';
    const lv = d.lvOf ? (me ? d.lvOf(d.S.xp) : { l: Math.max(1, Math.min(d.LV_MAX, Math.floor(num(profOther.lv)) || 1)) }) : null, lc = lv ? d.LVC[d.lvTier(lv.l)] : '';
    const lvB = lv && (me || num(profOther.lv) > 0) ? `<span class="plv" style="--lc:${lc}" title="Level ${lv.l}">${lv.l}</span>` : '';
    const lvX = !lv || !me ? '' : `<div class="pxp" style="--lc:${lc}"><div><u style="width:${lv.l >= d.LV_MAX ? 100 : Math.min(100, lv.cur / lv.need * 100)}%"></u></div><small><b>Level ${lv.l}</b> · ${lv.l >= d.LV_MAX ? 'Max level' : `${d.fmt(lv.cur)} / ${d.fmt(lv.need)} XP to level ${lv.l + 1}`}</small></div>`;
    const ST = {
      net: ['Net profit', sg(net) + d.fmt(Math.abs(net)), net > 0 ? 'pos' : net < 0 ? 'neg' : '', 'all time'],
      wr: ['Win rate', wr === null ? '–' : wr + '%', '', games ? `${games.toLocaleString()} decided bets` : 'no decided bets yet'],
      bw: ['Biggest win', p.bw ? '+' + d.fmt(p.bw) : '–', p.bw ? 'pos' : '', 'single bet'],
      bx: ['Best multiplier', bestX ? (Math.round(bestX * 100) / 100) + '×' : '–', '', 'highest payout'],
      w: ['Wins', p.w.toLocaleString(), 'pos'], l: ['Losses', p.l.toLocaleString(), 'neg'],
      e: ['Total earned', '+' + d.fmt(p.e), 'pos'], lo: ['Total lost', '−' + d.fmt(p.lo), 'neg'],
      bets: ['Bets placed', rounds.toLocaleString(), '', wag !== null ? `${d.fmt(wag)} chips bet` : ''], c: ['Crates opened', d.fmt(p.c).replace(/\.00$/, ''), '']
    };
    const vis = k => !p.hide.includes(k), big = ['net', 'wr', 'bw', 'bx'].filter(vis), small = ['w', 'l', 'e', 'lo', 'bets', 'c'].filter(vis);
    const head = `
      <div class="prcard ps-${p.st || 'def'}" style="--rc:${rc}">
        <div class="pcover"><i class="pfx"></i></div>
        <div class="pmain">
          <div class="pavw"><div class="pav">${avHTML(p.av, un)}</div>${lvB}</div>
          <div class="pwho"><div class="pnm"><h1>@${d.esc(un)}</h1>${p.tt ? ttBadge(p.tt, true) : ''}</div>${lvX}${p.bio ? `<p class="pbio">${d.esc(p.bio)}</p>` : me ? '<p class="pbio none">No bio yet. Hit Edit profile to write one.</p>' : ''}</div>
          <div class="pact">${me ? `<button class="vsb ${profEdit ? 'ok' : 'ghost'}" data-pfedit>${profEdit ? 'Done' : 'Edit profile'}</button>` : '<button class="vsb ghost" data-pfme>My profile</button>'}</div>
        </div>
        <div class="pchips"><span style="--rc:${rc}">Best pull <b>${p.b >= 0 ? RAR[p.b].n : 'None yet'}</b></span><span>Skins <b>${p.n}/${SK.length}</b></span><span>Crates <b>${p.c}</b></span>${p.wp ? `<span class="pwchip" style="--rc:${RAR[WPID[p.wp].r].c}">${wpSvg(p.wp)}<b>${WPID[p.wp].n}</b></span>` : ''}</div>`;
    const edit = !(me && profEdit) ? '' : (() => {
      const w = unWait(), auto = /^Player\d{4}$/.test(un);
      return `<div class="pedit">
        <section><h3>Profile picture</h3><div class="avrow"><div class="pav sm">${avHTML(p.av, un)}</div><label class="vsb">Upload photo<input type="file" accept="image/*" data-pfup hidden></label>${p.av ? '<button class="vsb ghost" data-pfav="">Remove</button>' : ''}</div>
          <div class="avgrid">${AVE.map((e, i) => `<button class="${p.av === 'e:' + i ? 'on' : ''}" data-pfav="e:${i}" style="background:${AVBG[i]}" aria-label="Use ${e}">${e}</button>`).join('')}</div></section>
        <section><h3>Bio</h3><textarea data-pfbio maxlength="${BIO_MAX}" rows="3" placeholder="Say something. Bottega cardigan…">${d.esc(p.bio)}</textarea><small class="pfcnt"><span data-pfcnt>${p.bio.length}</span>/${BIO_MAX}</small></section>
        <section><h3>Username</h3><div class="unrow"><b>@${d.esc(un)}</b>${w && !auto ? `<button class="vsb" disabled>Change</button>` : '<button class="vsb" data-pfun>Change</button>'}</div>
          <small class="note">${w && !auto ? `You can change it again on ${day(Date.now() + w)}. Names can change once a month.` : 'You can change your username once a month.'}</small></section>
        <section><h3>Profile style</h3><div class="stpick">${[''].concat(PSTY.map(x => x.id)).map(id => { const own = !id || v.ps.includes(id), on = (v.pf.st || '') === id;
          return `<button class="${on ? 'on' : ''}" ${own ? `data-pst="${id}"` : 'disabled'}>${styleMini(id)}<span>${id ? PSID[id].n : 'Classic'}</span><small>${on ? 'Equipped' : own ? 'Equip' : 'In the shop'}</small></button>`; }).join('')}</div>
          ${v.ps.length < PSTY.length ? '<a class="note" href="#store">More styles in the Casino Shop →</a>' : ''}</section>
        <section><h3>Stats on your profile</h3><div class="stchk">${STATS.map(([k, n]) => `<label><input type="checkbox" data-pfst="${k}" ${vis(k) ? 'checked' : ''}> ${n}</label>`).join('')}</div></section>
      </div>`; })();
    const owned = SK.filter(s => v.sk.includes(s.id)).sort((a, b) => b.r - a.r);
    const picker = !(me && profPick) ? '' : `<div class="pkbar"><span>Pick up to ${SHOW_MAX} skins to show. <b>${v.pf.sc.length}/${SHOW_MAX}</b> chosen.</span><button class="vsb ghost" data-pfrar>Use my rarest</button><button class="vsb ok" data-pfpick>Done</button></div>
      <div class="pkgrid">${owned.map(s => { const i = v.pf.sc.indexOf(s.id); return `<button class="pk ${i >= 0 ? 'on' : ''}" data-pfsk="${s.id}">${itemHTML({ kind: 'skin', id: s.id, r: s.r })}${i >= 0 ? `<em>${i + 1}</em>` : ''}</button>`; }).join('') || '<p class="note">No skins yet.</p>'}</div>`;
    const tile = k => { const [n, val, cls, sub] = ST[k]; return `<div class="pft ${cls || ''}"><small>${n}</small><b>${val}</b>${sub ? `<span>${sub}</span>` : ''}</div>`; };
    return `${head}<div class="pin">${edit}
      <div class="psec"><h2 class="shh">Showcase <small>${p.pick ? 'picked by ' + (me ? 'you' : 'them') : 'rarest skins'}</small></h2>${me && !profPick && owned.length ? '<button class="vsb ghost" data-pfpick>Choose skins</button>' : ''}</div>
      ${p.wp ? (() => { const w = WPID[p.wp]; return `<div class="pwfeat r${w.r}" style="--rc:${RAR[w.r].c};--wc:${w.c}"><div class="pwart">${wpSvg(w.id)}</div><div class="pwtxt"><small>${me ? 'Your weapon' : 'Weapon'} · <em>${RAR[w.r].n}</em></small><b>${w.n}</b><span>${w.d}</span>${me ? '<a class="note" href="#inventory">Swap weapons in your inventory →</a>' : ''}</div></div>`; })() : ''}
      ${picker || (show.length ? `<div class="pfshow">${show.map(s => itemHTML({ kind: 'skin', id: s.id, r: s.r })).join('')}</div>` : `<p class="note">${me ? 'No skins yet. <a href="#store">Buy a Lucky Crate</a> and your pulls can go here.' : 'No skins to show yet.'}</p>`)}
      ${big.length || small.length ? `<h2 class="shh">Stats</h2>` : ''}
      ${!me && p.none ? '<p class="note">This player has not played since profiles were added, so only their leaderboard numbers are shown.</p>' : ''}
      ${big.length ? `<div class="pfbig">${big.map(tile).join('')}</div>` : ''}
      ${small.length ? `<dl class="pflist">${small.map(k => `<div class="${ST[k][2]}"><dt>${ST[k][0]}</dt><dd>${ST[k][1]}${ST[k][3] ? `<small>${ST[k][3]}</small>` : ''}</dd></div>`).join('')}</dl>` : ''}
      ${big.length || small.length ? '<p class="note pfnote">Wins, losses, earned and lost count every bet from December 16, 2026 on. Net profit and bets placed are all time.</p>' : ''}</div></div>`;
  }
  /* crop an uploaded photo to a small square so it fits in the profile */
  function upload(file) {
    const d = D(); if (!file || !/^image\//.test(file.type)) return;
    if (file.size > 15e6) { d.say('That picture is too big. Try one under 15 MB.', 'l'); return; }
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), m = Math.min(img.width, img.height);
      g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S); URL.revokeObjectURL(url);
      let q = .85, out = c.toDataURL('image/jpeg', q); while (out.length > 20000 && q > .3) { q -= .15; out = c.toDataURL('image/jpeg', q); }
      if (!okAv(out)) { d.say('Could not use that picture. Try another one.', 'l'); return; }
      inv().pf.av = out; d.save(); refresh();
    };
    img.onerror = () => { URL.revokeObjectURL(url); d.say('Could not read that picture. Try a JPG or PNG.', 'l'); };
    img.src = url;
  }
  let bioT = 0;
  document.addEventListener('input', e => {
    const t = e.target; if (!t.matches || !t.matches('#profV [data-pfbio]')) return;
    const v = inv(); v.pf.bio = t.value.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, BIO_MAX);
    const c = document.querySelector('#profV [data-pfcnt]'); if (c) c.textContent = v.pf.bio.length;
    clearTimeout(bioT); bioT = setTimeout(() => D().save(), 600);
  });
  document.addEventListener('change', e => {
    const t = e.target; if (!t.closest || !t.closest('#profV')) return;
    if (t.matches('[data-pfup]')) upload(t.files && t.files[0]);
    else if (t.matches('[data-pfst]')) { const v = inv(), k = t.dataset.pfst; v.pf.hide = t.checked ? v.pf.hide.filter(x => x !== k) : v.pf.hide.concat(k); D().save(); refresh(); }
  });
  function profClick(t) {
    const d = D(), v = inv();
    if (t.matches('[data-pfme]')) { profOther = null; refresh(); scrollTo(0, 0); }
    else if (t.matches('[data-pfedit]')) { profEdit = !profEdit; d.save(); refresh(); }
    else if (t.matches('[data-pfpick]')) { profPick = !profPick; d.save(); refresh(); }
    else if (t.matches('[data-pfrar]')) { v.pf.sc = []; d.save(); refresh(); }
    else if (t.matches('[data-pfsk]')) { const id = t.dataset.pfsk, i = v.pf.sc.indexOf(id); if (i >= 0) v.pf.sc.splice(i, 1); else if (v.pf.sc.length < SHOW_MAX) v.pf.sc.push(id); else { d.tone(220, .08, 'square', .03); return; } d.save(); refresh(); }
    else if (t.matches('[data-pfav]')) { v.pf.av = t.dataset.pfav; d.save(); refresh(); }
    else if (t.matches('[data-pst]')) { v.pf.st = t.dataset.pst; d.save(); refresh(); }
    else if (t.matches('[data-pfun]')) { if (typeof window.unOpen === 'function') window.unOpen(); }
  }
  function refresh() {
    badge();
    const d = D(); if (!d || !page) return; const v = inv();
    if (page === 'store') { const r = $('storeRoot'); if (r) r.innerHTML = shopHTML(d, v); }
    if (page === 'inventory') { const r = $('invRoot'); if (r) r.innerHTML = invHTML(d, v); }
    if (page === 'profile') { const r = $('profRoot'), a = document.activeElement; if (r && !(a && a.matches && a.matches('#profV [data-pfbio]'))) r.innerHTML = profHTML(d); }
  }
  function badge() {
    const b = $('invN'); if (!b || !D()) return; const v = inv(), n = v.cr.skin + v.cr.charm + v.cr.weapon;
    b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n;
    const bt = $('invB'); if (bt) bt.classList.toggle('lit', !!(v.pot || Object.keys(v.ch).length));
  }
  document.addEventListener('click', e => {
    if (!page) return;
    if (page === 'profile') { const t = e.target.closest('#profV [data-pfme],#profV [data-pfedit],#profV [data-pfpick],#profV [data-pfrar],#profV [data-pfsk],#profV [data-pfav],#profV [data-pst],#profV [data-pfun]'); if (t && !t.disabled) profClick(t); return; }
    const qm = e.target.closest('#storeV [data-qmax]'); if (qm) { qtyUI(qm.dataset.qmax, Infinity); return; }
    const t = e.target.closest('[data-itab],[data-stab],[data-tteq],[data-wpplay],[data-buy],[data-buypot],[data-open],[data-drink],[data-eq],[data-tab],[data-view],[data-buypass],[data-tgl],[data-buyst],[data-pst]'); if (!t) return;
    const host = page === 'store' ? $('storeV') : $('invV'); if (!host || !host.contains(t)) return;
    if (t.dataset.itab) { itab = t.dataset.itab; try { localStorage.setItem('dfc-itab', itab); } catch (er) {} refresh(); return; }
    if (t.dataset.stab) { stab = t.dataset.stab; try { localStorage.setItem('dfc-stab', stab); } catch (er) {} refresh(); }
    else if (t.dataset.tteq) { const v = inv(), id = t.dataset.tteq; v.te = id !== 'none' && v.tt.includes(id) ? id : ''; D().save(); refresh(); }
    else if (t.dataset.wpplay) { const d = D(); if (d && d.ADMIN) finisher(t.dataset.wpplay, d.UN || 'You', { mine: true }); }
    else if (t.dataset.buy) buyCrate(t.dataset.buy, qty[t.dataset.buy]);
    else if (t.dataset.buypot) buyPot(Number(t.dataset.buypot));
    else if (t.dataset.open) openCrate(t.dataset.open, Number(t.dataset.n) || 1);
    else if (t.dataset.buypass) buyPass(t.dataset.buypass);
    else if (t.dataset.tgl) togglePass(t.dataset.tgl);
    else if (t.dataset.buyst) buyStyle(t.dataset.buyst);
    else if (t.dataset.pst !== undefined) { inv().pf.st = t.dataset.pst; D().save(); refresh(); }
    else if (t.dataset.drink) drink(Number(t.dataset.drink));
    else if (t.dataset.eq !== undefined) equip(t.dataset.eq);
    else if (t.dataset.tab) { tab = t.dataset.tab; refresh(); }
    else if (t.dataset.view) viewCrate(t.dataset.view);
  });
  function show(v) { page = v === 'store' || v === 'inventory' || v === 'profile' ? v : ''; if (!page) closeView(); if (!page && modal && !modal.hidden && !busy) closeModal(); refresh(); }
  function bal() { if (!busy) refresh(); else badge(); pill(); }

  window.SHOP = { sk, charm, pill, show, bal, badge, unWait, unMark: () => { inv().pf.unAt = Date.now(); D().save(); refresh(); }, av: (av, un) => okAv(av) ? avHTML(av, un) : '', styleOf: st => PSID[st] ? st : '', gem: p => gemSvg(p), mine: p => mineSvg(p), RAR, SK, setProf, pubProf, _odds: odds, _inv: inv, _item: itemHTML, WPN, WPID, wpSvg, finisher, myWp: () => { const w = myWp(); return w ? w.id : ''; }, refillAmt, wpay, taxOf, refresh, wpFind, wpSpawn, title, tcount, ttCheck, ttPay, TT, ttBadge };
})();
