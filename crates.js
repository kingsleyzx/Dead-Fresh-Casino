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
  const CRATE_PCT = .01, CHARM_PCT = .05, CRATE_MIN = 10000, DUPE_BACK = .5;
  /* charm strength by rarity: up = extra on winnings, cut = share of a loss handed back */
  const CHARM = [{ up: .10, cut: .05 }, { up: .25, cut: .08 }, { up: .45, cut: .12 }, { up: .70, cut: .16 }, { up: 1.00, cut: .20 }, { up: 1.50, cut: .25 }, { up: 2.50, cut: .35 }];
  const CHARM_PLAYS = 10;
  const POTS = [
    { lv: 1, n: 'Luck Potion', boost: .5, pct: .2, c: '#3dffa2' },
    { lv: 2, n: 'Greater Luck Potion', boost: 1, pct: .4, c: '#4db8ff' },
    { lv: 3, n: 'Supreme Luck Potion', boost: 2, pct: .8, c: '#ffd84d' }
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
    if (!v.cr || typeof v.cr !== 'object') v.cr = {}; v.cr = { skin: cnt(v.cr.skin), charm: cnt(v.cr.charm) };
    if (!v.pt || typeof v.pt !== 'object') v.pt = {}; v.pt = { 1: cnt(v.pt[1]), 2: cnt(v.pt[2]), 3: cnt(v.pt[3]) };
    if (!v.st || typeof v.st !== 'object') v.st = {}; v.st = { skin: cnt(v.st.skin), charm: cnt(v.st.charm), best: Math.max(-1, Math.min(RAR.length - 1, Number.isInteger(v.st.best) ? v.st.best : -1)) };
    if (!v.ch || typeof v.ch !== 'object') v.ch = {};
    for (const g of Object.keys(v.ch)) { if (!GNAME[g] || !Array.isArray(v.ch[g])) { delete v.ch[g]; continue; } v.ch[g] = v.ch[g].filter(c => c && CHARM[c.r] && c.left > 0).slice(0, 20); if (!v.ch[g].length) delete v.ch[g]; }
    // game passes owned, and whether each is switched on
    const gp = v.gp && typeof v.gp === 'object' ? v.gp : {}; v.gp = {}; GPS.forEach(g => { if (gp[g.id]) v.gp[g.id] = 1; });
    const op = v.opt && typeof v.opt === 'object' ? v.opt : {}; v.opt = {}; GPS.forEach(g => { if (v.gp[g.id] && op[g.id]) v.opt[g.id] = 1; });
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
    el.innerHTML = `${CLOVER}<span><b>${RAR[c.r].n} charm</b> +${Math.round(k.up * 100)}% on wins · ${Math.round(k.cut * 100)}% of losses back</span><em>${c.left} ${c.left === 1 ? 'play' : 'plays'} left${more ? ` · +${more} queued` : ''}</em>`;
  }

  /* ================= odds ================= */
  function luck() { const p = inv().pot; return p ? POTS[p.lv - 1].boost : 0; }
  function weights(L) { return RAR.map((r, k) => r.w * (1 + L * k / 4)); }
  function odds(L) { const w = weights(L), t = w.reduce((a, b) => a + b, 0); return w.map(x => x / t); }
  function rollRar(L) { const o = odds(L); let x = Math.random(); for (let k = 0; k < o.length; k++) { if ((x -= o[k]) < 0) return k; } return 0; }
  const pickSkin = r => { const l = SK.filter(s => s.r === r); return l[Math.floor(Math.random() * l.length)]; };
  const pickCharm = r => ({ kind: 'charm', r, g: CGAMES[Math.floor(Math.random() * CGAMES.length)] });
  const price = pct => { const d = D(); return d ? Math.max(1, Math.floor(d.S.bal * pct)) : 1; };
  const cratePrice = kind => { const d = D(), pct = kind === 'skin' ? CRATE_PCT : CHARM_PCT; return Math.max(CRATE_MIN, d ? Math.floor(d.S.bal * pct) : 0); };

  /* ================= previews ================= */
  const CLOVER = '<svg class="clv" viewBox="0 0 24 24" aria-hidden="true"><g fill="#3dffa2" stroke="#101b16" stroke-width="1.3"><circle cx="8.5" cy="8.5" r="4.3"/><circle cx="15.5" cy="8.5" r="4.3"/><circle cx="8.5" cy="15.5" r="4.3"/><circle cx="15.5" cy="15.5" r="4.3"/></g><path d="M12 12l5 10" stroke="#101b16" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="#c6f42d"/></svg>';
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
      return `<div class="ritem r${it.r}${big ? ' big' : ''}" style="--rc:${rc}"><div class="rart charm">${CLOVER}<small>${GNAME[it.g]}</small></div><b>${GNAME[it.g]} charm</b><span>+${Math.round(k.up * 100)}% wins · ${Math.round(k.cut * 100)}% back</span><i>${RAR[it.r].n}</i></div>`;
    }
    const s = BYID[it.id];
    return `<div class="ritem r${it.r}${big ? ' big' : ''}" style="--rc:${rc}"><div class="rart">${preview(s.g, s.id)}<small>${GNAME[s.g]}</small></div><b>${s.n}</b><i>${RAR[s.r].n}</i></div>`;
  }

  /* ================= buying (shop) ================= */
  let noteTxt = '', noteK = '', noteT = 0;
  function note(t, k) { noteTxt = t; noteK = k || ''; document.querySelectorAll('.shmsg').forEach(n => { n.innerHTML = t; n.className = 'msg shmsg ' + noteK; }); clearTimeout(noteT); noteT = setTimeout(() => { noteTxt = ''; document.querySelectorAll('.shmsg').forEach(n => { n.textContent = ''; }); }, 7000); }
  function spend(cost) { const d = D(); d.S.bal = Math.round((d.S.bal - cost) * 100) / 100; d.S.spent = (Number(d.S.spent) || 0) + cost; }
  /* each crate is priced off your chips at the moment you buy it, so a bulk buy
     costs exactly what that many single buys in a row would */
  const qty = { skin: 1, charm: 1 };
  function bulk(kind, n) {
    const d = D(); if (!d) return { n: 0, total: 0 };
    const pct = kind === 'skin' ? CRATE_PCT : CHARM_PCT; let bal = d.S.bal, total = 0, k = 0;
    while (k < n) { const c = Math.max(CRATE_MIN, Math.floor(bal * pct)); if (c > bal) break; bal = Math.round((bal - c) * 100) / 100; total += c; k++; }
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
    const nm = kind === 'skin' ? 'Lucky Crate' : 'Charm Crate';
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
    v.pt[lv]--; v.pot = { lv, left: POT_ROLLS };
    d.save(); d.winSound();
    note(`${P.n} active: +${P.boost * 100}% luck on your next ${POT_ROLLS} crate openings.`, 'w'); refresh();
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
  const rollItem = (kind, r) => kind === 'skin' ? { kind: 'skin', r, id: pickSkin(r).id } : pickCharm(r);
  function openCrate(kind, n) {
    const d = D(); if (!d || busy || cut) return; d.wake();
    const v = inv(); if (!v.cr[kind]) { note('No crates of that kind left. Buy more in the Casino Shop.', 'l'); return; }
    n = Math.max(1, Math.min(5, Math.floor(n) || 1, v.cr[kind]));
    const P = v.pot ? POTS[v.pot.lv - 1] : null, L0 = luck(), wins = [];
    for (let i = 0; i < n; i++) {
      const L = luck(); v.cr[kind]--; v.st[kind]++;
      if (v.pot) { v.pot.left--; if (v.pot.left <= 0) v.pot = null; }
      const w = rollItem(kind, rollRar(L)); wins.push(w); if (w.r > v.st.best) v.st.best = w.r;
    }
    d.save(); busy = true; lastKind = kind;
    const m = modalEl(), box = $('reels'), res = $('rRes'), multi = n > 1;
    const what = kind === 'skin' ? 'Lucky Crate' : 'Charm Crate';
    $('crTitle').textContent = multi ? `Opening ${n} ${what}s` : `Opening a ${what}`;
    $('crSub').textContent = P ? `${P.n} active: +${P.boost * 100}% luck${v.pot ? '' : ' (it ran out during this opening)'}` : '';
    m.classList.toggle('charm', kind === 'charm'); m.classList.remove('hit'); delete m.dataset.r; m.hidden = false; document.body.classList.add('crlock');
    res.innerHTML = ''; res.className = 'rres';
    $('crBtns').innerHTML = '<button class="vsb ghost crskip" data-m="skip">Skip animation</button>';
    const N = multi ? 46 : 56, at = multi ? 38 : 48;
    box.className = 'reels' + (multi ? ' multi' : '');
    box.innerHTML = wins.map(() => '<div class="reel"><div class="rstrip"></div><i class="rmark"></i></div>').join('');
    const strips = [...box.querySelectorAll('.rstrip')];
    strips.forEach((st, i) => { const list = []; for (let k = 0; k < N; k++) list.push(k === at ? wins[i] : rollItem(kind, rollRar(L0))); st.innerHTML = list.map(it => itemHTML(it)).join(''); st.style.transform = 'translate3d(0,0,0)'; });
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
    if (win.kind === 'skin') {
      const s = BYID[win.id];
      if (v.sk.includes(s.id)) { const back = Math.floor(CRATE_MIN * DUPE_BACK); d.S.bal += back; return { dup: back }; }
      v.sk.push(s.id); return { fresh: 1 };
    }
    const l = v.ch[win.g] || (v.ch[win.g] = []);
    l.push({ r: win.r, left: CHARM_PLAYS }); l.sort((a, b) => b.r - a.r || a.left - b.left);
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
      } else { const k = CHARM[win.r]; msg = `<b style="color:${rc}">${RAR[win.r].n}</b> ${GNAME[win.g]} charm<br><b>+${Math.round(k.up * 100)}%</b> on wins and <b>${Math.round(k.cut * 100)}%</b> of losses back for your next ${CHARM_PLAYS} ${GNAME[win.g]} bets.`; }
      res.innerHTML = msg; res.className = 'rres on';
    } else {
      const chips = out.reduce((a, o) => a + (o.dup || 0), 0), fresh = out.filter(o => o.fresh).length;
      const cells = wins.map((w, i) => { const o = out[i], tag = w.kind !== 'skin' ? `<em class="mt">+${CHARM_PLAYS} plays</em>` : o.dup ? `<em class="mt dup">Dupe · +${d.fmt(o.dup)}</em>` : `<em class="mt new">New!</em>`;
        return `<div class="mcell">${itemHTML(w)}${tag}${o.fresh ? `<button class="vsb ok sm" data-m="eq" data-id="${w.id}">Equip</button>` : ''}</div>`; }).join('');
      const sum = wins[0].kind === 'skin' ? `${fresh} new skin${fresh === 1 ? '' : 's'}${chips ? ` · ${d.fmt(chips)} chips back for duplicates` : ''}` : `${wins.length} charms added to your boosts`;
      $('reels').classList.add('fin'); res.innerHTML = `<div class="mres">${cells}</div><p class="msum">Best pull: <b style="color:${rc}">${RAR[best.r].n}</b> · ${sum}</p>`; res.className = 'rres on multi';
    }
    res.style.setProperty('--rc', rc);
    d.save(); d.balUI(); busy = false;
    const left = v.cr[wins[0].kind === 'skin' ? 'skin' : 'charm'];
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
    const sk = win.kind === 'skin' ? BYID[win.id] : null, name = sk ? sk.n : `${GNAME[win.g]} charm`, game = sk ? GNAME[sk.g] : 'Charm';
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
        <p class="sc-name">&nbsp;</p><p class="sc-odds">${game} · 0.01% · 1 in 10,000</p><p class="sc-tap">Tap anywhere to continue</p></div><div class="sc-scan"></div>`;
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
    const name = win.kind === 'skin' ? `${BYID[win.id].n} · ${GNAME[BYID[win.id].g]}` : `${GNAME[win.g]} charm`;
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
    requestAnimationFrame(() => el.classList.add('go'));
  }

  /* ================= crate contents viewer (Secret stays hidden) ================= */
  let viewer = null, viewBack = null;
  const MYSTERY = sub => `<div class="ritem r${SECRET} mys" style="--rc:${RAR[SECRET].c}"><div class="rart"><span class="qm">?</span></div><b>???</b><span>${sub}</span><i>${RAR[SECRET].n}</i></div>`;
  function viewCrate(kind) {
    const d = D(); if (!d) return;
    const v = inv(), L = luck(), o = odds(L);
    if (!viewer) {
      viewer = document.createElement('div'); viewer.id = 'crView'; viewer.className = 'crm cview'; viewer.hidden = true;
      viewer.setAttribute('role', 'dialog'); viewer.setAttribute('aria-modal', 'true'); viewer.setAttribute('aria-labelledby', 'cvTitle');
      document.body.appendChild(viewer);
      viewer.addEventListener('click', e => { if (e.target === viewer || e.target.closest('[data-vclose]')) closeView(); else { const sw = e.target.closest('[data-vkind]'); if (sw) viewCrate(sw.dataset.vkind); } });
    }
    const pct = k => { const p = o[k] * 100; return (p < 10 ? p.toFixed(2) : p.toFixed(1)) + '%'; };
    const tiers = RAR.map((r, k) => {
      let cards;
      if (k === SECRET) cards = kind === 'skin' ? MYSTERY('Hidden until pulled') : MYSTERY('+???% wins · ???% back');
      else if (kind === 'skin') cards = SK.filter(s => s.r === k).map(s => itemHTML({ kind: 'skin', r: k, id: s.id }).replace('<div class="ritem', `<div class="ritem${v.sk.includes(s.id) ? ' owned' : ''}`)).join('');
      else cards = `<div class="ritem r${k}" style="--rc:${r.c}"><div class="rart charm">${CLOVER}<small>Any game</small></div><b>${r.n} charm</b><span>+${Math.round(CHARM[k].up * 100)}% wins · ${Math.round(CHARM[k].cut * 100)}% back</span><i>${r.n}</i></div>`;
      const each = kind === 'skin' && k !== SECRET ? ` · ${(o[k] * 100 / SK.filter(s => s.r === k).length).toFixed(o[k] < .1 ? 3 : 2)}% each` : '';
      return `<section class="cvt r${k}" style="--rc:${r.c}"><h3><i></i>${r.n}<b>${pct(k)}</b><small>${each}</small></h3><div class="cvgrid">${cards}</div></section>`;
    }).join('');
    const charmRow = kind !== 'charm' ? '' : RAR.map((r, k) => `<div class="cvcol r${k}" style="--rc:${r.c}"><h3><i></i>${r.n}<b>${pct(k)}</b></h3>${k === SECRET ? MYSTERY('+???% wins · ???% back') : `<div class="ritem r${k}" style="--rc:${r.c}"><div class="rart charm">${CLOVER}<small>Any game</small></div><b>${r.n} charm</b><span>+${Math.round(CHARM[k].up * 100)}% wins · ${Math.round(CHARM[k].cut * 100)}% back</span><i>${r.n}</i></div>`}</div>`).join('');
    const owned = SK.filter(s => s.r !== SECRET && v.sk.includes(s.id)).length, shown = SK.filter(s => s.r !== SECRET).length;
    viewer.classList.toggle('charm', kind === 'charm');
    viewer.innerHTML = `<div class="crbox cvbox">
      <button class="cvx" data-vclose aria-label="Close">×</button>
      <h2 id="cvTitle">${kind === 'skin' ? 'Lucky Crate' : 'Charm Crate'}: what's inside</h2>
      <div class="cvsw"><button data-vkind="skin" aria-pressed="${kind === 'skin'}">Lucky Crate</button><button data-vkind="charm" aria-pressed="${kind === 'charm'}">Charm Crate</button></div>
      <p class="crsub">${kind === 'skin' ? `One skin per crate, for any of the 7 tables. You own ${owned} of the ${shown} you can see. Duplicates pay ${d.fmt(Math.floor(CRATE_MIN * DUPE_BACK))} chips.` : `One charm per crate. Its game is picked at random from: ${CGAMES.map(g => GNAME[g]).join(', ')}. It lasts ${CHARM_PLAYS} bets there.`}<br>${L ? `Odds include your ${POTS[v.pot.lv - 1].n} (+${L * 100}% luck).` : 'Odds without a luck potion. A potion raises the rarer tiers.'}</p>
      <div class="cvbody">${kind === 'charm' ? `<div class="cvrow">${charmRow}</div>` : tiers}</div>
      <div class="crbtns"><button class="vsb ghost" data-vclose>Close</button></div></div>`;
    if (viewer.hidden) { viewBack = document.activeElement; viewer.hidden = false; document.body.classList.add('crlock'); }
    const x = viewer.querySelector('.cvx'); x && x.focus();
  }
  function closeView() { if (!viewer) return; viewer.hidden = true; if (!modal || modal.hidden) document.body.classList.remove('crlock'); if (viewBack && viewBack.isConnected) viewBack.focus(); }

  /* ================= pages ================= */
  let page = '', tab = 'all';
  const CRATE_SVG = (a, b, c) => `<svg viewBox="0 0 160 120" aria-hidden="true"><ellipse cx="80" cy="110" rx="56" ry="7" fill="#000" opacity=".35"/><g stroke="#101b16" stroke-width="3" stroke-linejoin="round"><path d="M28 50h104v52a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6z" fill="${a}"/><path d="M22 34a8 8 0 0 1 8-8h100a8 8 0 0 1 8 8v18H22z" fill="${b}"/><path d="M28 64h104M28 84h104" stroke-width="2" opacity=".5"/><path d="M48 26v82M112 26v82" stroke="${c}" stroke-width="7"/><path d="M48 26v82M112 26v82" stroke-width="2" fill="none"/><rect x="68" y="44" width="24" height="26" rx="5" fill="${c}"/></g><circle cx="80" cy="57" r="4" fill="#101b16"/><path d="M80 57v7" stroke="#101b16" stroke-width="3"/><path d="M34 31h40" stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round"/></svg>`;
  const LUCKY = () => CRATE_SVG('#2f7a52', '#3a9c6a', '#ffd84d'), CHARMC = () => CRATE_SVG('#4b2a8c', '#6a3fc0', '#3dffa2');
  const POT_SVG = c => `<svg viewBox="0 0 60 80" aria-hidden="true"><g stroke="#101b16" stroke-width="2.5" stroke-linejoin="round"><rect x="23" y="6" width="14" height="8" rx="2" fill="#a47148"/><path d="M25 14h10v12c9 4 15 12 15 22a20 20 0 0 1-40 0c0-10 6-18 15-22z" fill="#e9fff4" fill-opacity=".25"/><path d="M12 46a18 18 0 0 0 36 0z" fill="${c}"/></g><circle cx="22" cy="52" r="3" fill="#fff" opacity=".7"/><circle cx="33" cy="58" r="2" fill="#fff" opacity=".5"/><path d="M18 34q-3 6-3 12" stroke="#fff" stroke-width="3" opacity=".5" fill="none" stroke-linecap="round"/></svg>`;
  const oddsRow = L => odds(L).map((p, k) => `<li class="r${k}" style="--rc:${RAR[k].c}"><i></i>${RAR[k].n}<b>${(p * 100).toFixed(p < .1 ? 2 : 1)}%</b></li>`).join('');
  const potLine = v => v.pot ? `+${POTS[v.pot.lv - 1].boost * 100}% · ${v.pot.left} left` : 'None';
  function shopHTML(d, v) {
    const L = luck(), cp = cratePrice('skin'), hp = cratePrice('charm'), have = v.cr.skin + v.cr.charm;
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
        <div><h1>Casino <em class="neon-t">Shop</em></h1><p>Crates and potions go straight into your inventory, so you can open or drink them whenever you like. A Lucky Crate costs 1% of your chips and a Charm Crate 5%, never less than ${d.fmt(CRATE_MIN)}. Buying several at once prices each one off what you have left, the same as buying them one by one.</p></div>
        <div class="shstat"><span><small>Your chips</small><b>${d.fmt(d.S.bal)}</b></span><a class="invlink" href="#inventory"><small>Inventory</small><b>${have ? `${have} crate${have === 1 ? '' : 's'} to open` : 'Open'} →</b></a></div>
      </div>
      <p class="msg shmsg ${noteK}" aria-live="polite">${noteTxt}</p>
      <div class="crates">
        <article class="crate">${LUCKY()}
          <div><h2>Lucky Crate</h2><p>One random skin for Chess, Plinko, Crash, Mines, Pool, Wheel or Table Hockey. Already own it? You get ${d.fmt(Math.floor(CRATE_MIN * DUPE_BACK))} chips instead.</p>
          <ul class="odds">${oddsRow(L)}</ul>${buyBtn('skin', cp)}<button class="vsb ghost cview-b" data-view="skin">See what's inside</button>${v.cr.skin ? `<p class="own">You have ${v.cr.skin} unopened</p>` : ''}</div>
        </article>
        <article class="crate ch">${CHARMC()}
          <div><h2>Charm Crate</h2><p>A charm for one game. For your next ${CHARM_PLAYS} bets there it adds 10–100% to your winnings and hands back 5–20% of what you lose. Head-to-head matches don't count.</p>
          <ul class="odds">${oddsRow(L)}</ul>${buyBtn('charm', hp)}<button class="vsb ghost cview-b" data-view="charm">See what's inside</button>${v.cr.charm ? `<p class="own">You have ${v.cr.charm} unopened</p>` : ''}</div>
        </article>
      </div>
      <p class="note" style="margin-top:10px">Odds shown ${L ? `include your ${POTS[v.pot.lv - 1].n} (+${L * 100}% luck)` : 'without a luck potion'}. Luck counts when you open a crate, not when you buy it.</p>
      <h2 class="shh">Luck potions</h2>
      <p class="note">Drink one from your inventory and it lasts ${POT_ROLLS} crate openings (either crate), raising the odds of the rarer tiers. Only one potion can be active at a time.</p>
      <div class="pots">${POTS.map(P => { const c = price(P.pct); return `<article class="pot" style="--rc:${P.c}">${POT_SVG(P.c)}<div><h3>${P.n}</h3><p><b>+${P.boost * 100}%</b> luck · ${P.pct * 100}% of your chips</p><button class="vsb" data-buypot="${P.lv}" ${d.S.bal < 1 || c > d.S.bal ? 'disabled' : ''}>Buy · ${d.fmt(c)}</button>${v.pt[P.lv] ? `<small class="own">${v.pt[P.lv]} in your inventory</small>` : ''}</div></article>`; }).join('')}</div>
      <h2 class="shh">Game passes</h2>
      <p class="note">Bought once, yours forever. Switch them on or off whenever you like.</p>
      <div class="gps">${GPS.map(g => { const own = v.gp[g.id], on = v.opt[g.id]; return `<article class="gp ${own ? 'own' : ''}">${GP_SVG}<div><h3>${g.n}${own ? '<small>Owned</small>' : ''}</h3><p>${g.d}</p>${own ? passSwitch(g.id, on) : `<button class="go" data-buypass="${g.id}" ${g.cost > d.S.bal ? 'disabled' : ''}>${g.cost > d.S.bal ? `Need ${d.fmt(g.cost)} chips` : `Buy for ${d.fmt(g.cost)} chips`}</button>`}</div></article>`; }).join('')}</div>
      <h2 class="shh">Profile styles</h2>
      <p class="note">Change how your profile looks to everyone who opens it from the leaderboard. Buy once, swap any time from your profile.</p>
      <div class="pstys">${PSTY.map(x => { const own = v.ps.includes(x.id), on = v.pf.st === x.id; return `<article class="psty psty-${x.id}" style="--rc:${x.c}">${styleMini(x.id)}<div><h3>${x.n}${own ? '<small>Owned</small>' : ''}</h3><p>${x.d}</p>${own ? `<button class="vsb ${on ? 'ok' : 'ghost'}" data-pst="${x.id}" ${on ? 'disabled' : ''}>${on ? 'Equipped' : 'Equip'}</button>` : `<button class="vsb" data-buyst="${x.id}" ${x.cost > d.S.bal ? 'disabled' : ''}>Buy · ${d.fmt(x.cost)}</button>`}</div></article>`; }).join('')}</div>
      <p class="note" style="margin-top:22px">Everything here is bought with play chips. There's no real money anywhere in the casino.</p>`;
  }
  const GP_SVG = '<svg class="gpi" viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="10" width="40" height="28" rx="7" fill="#c6f42d" stroke="#101b16" stroke-width="2.5"/><path d="M4 19h40" stroke="#101b16" stroke-width="2.5"/><path d="M14 25l6 4.5-6 4.5zM23 25l6 4.5-6 4.5z" fill="#101b16"/><path d="M33 25v9" stroke="#101b16" stroke-width="3" stroke-linecap="round"/><circle cx="38" cy="11" r="6" fill="#ffd84d" stroke="#101b16" stroke-width="2"/><path d="M35.5 11l1.8 1.8 3.4-3.6" fill="none" stroke="#101b16" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const passSwitch = (id, on) => `<button class="tgl" role="switch" aria-checked="${!!on}" data-tgl="${id}"><i></i><span>${on ? 'On' : 'Off'}</span></button>`;
  /* a tiny profile card in a style, for the shop and the style picker */
  function styleMini(id) { return `<div class="pmini ps-${id || 'def'}"><i class="pmc"></i><i class="pma"></i><i class="pmn"></i><i class="pmb"></i></div>`; }
  function invHTML(d, v) {
    const L = luck(), owned = SK.filter(s => v.sk.includes(s.id));
    const byR = RAR.map((r, k) => `<li class="r${k}" style="--rc:${r.c}"><i></i>${r.n}<b>${owned.filter(s => s.r === k).length}/${SK.filter(s => s.r === k).length}</b></li>`).join('');
    const crateCard = (kind, art, name) => `<article class="icrate ${kind === 'charm' ? 'ch' : ''}">${art}<div><h3>${name}</h3><p class="cnt"><b>${v.cr[kind]}</b> unopened</p><div class="icbtns">${v.cr[kind] ? `<button class="go" data-open="${kind}" data-n="1">Open</button>${v.cr[kind] >= 2 ? `<button class="go g5" data-open="${kind}" data-n="5">Open ${Math.min(5, v.cr[kind])}</button>` : ''}` : `<a class="vsb ghost" href="#store">Buy in the shop</a>`}<button class="vsb ghost" data-view="${kind}">What's inside</button></div></div></article>`;
    const potCards = POTS.map(P => `<article class="pot ${v.pt[P.lv] ? '' : 'none'}" style="--rc:${P.c}">${POT_SVG(P.c)}<div><h3>${P.n}</h3><p><b>+${P.boost * 100}%</b> luck · ${POT_ROLLS} openings</p><p class="cnt"><b>${v.pt[P.lv]}</b> in stock</p>${v.pt[P.lv] ? (v.pot ? `<button class="vsb" disabled>${v.pot.lv === P.lv ? 'Active now' : 'One potion at a time'}</button>` : `<button class="vsb ok" data-drink="${P.lv}">Drink</button>`) : `<a class="vsb ghost" href="#store">Buy in the shop</a>`}</div></article>`).join('');
    const charms = CGAMES.filter(g => v.ch[g]).map(g => v.ch[g].map((c, i) => `<li style="--rc:${RAR[c.r].c}">${CLOVER}<span><b>${GNAME[g]}</b> ${RAR[c.r].n} · +${Math.round(CHARM[c.r].up * 100)}% wins · ${Math.round(CHARM[c.r].cut * 100)}% back</span><em>${i ? 'Queued · ' : 'Active · '}${c.left}/${CHARM_PLAYS} plays<u style="width:${c.left / CHARM_PLAYS * 100}%"></u></em></li>`).join('')).join('');
    const potBox = v.pot ? (() => { const P = POTS[v.pot.lv - 1]; return `<div class="boost" style="--rc:${P.c}">${POT_SVG(P.c)}<span><b>${P.n}</b> +${P.boost * 100}% luck on crate openings</span><em>${v.pot.left} openings left<u style="width:${Math.min(100, v.pot.left / POT_ROLLS * 100)}%"></u></em></div>`; })() : '';
    const list = tab === 'all' ? owned.slice().sort((a, b) => b.r - a.r) : SK.filter(s => s.g === tab);
    const card = s => { const has = v.sk.includes(s.id), isEq = v.eq[s.g] === s.id; if (!has && s.r === SECRET) return `<div class="lk lock r6" style="--rc:${RAR[s.r].c}"><div class="rart"><span class="qm">?</span></div><b>???</b><i>Secret</i><span class="lkd">${RAR[SECRET].w}% from a Lucky Crate</span></div>`; return `<div class="lk r${s.r} ${has ? '' : 'lock'} ${isEq ? 'eq' : ''}" style="--rc:${RAR[s.r].c}"><div class="rart">${preview(s.g, s.id)}${tab === 'all' ? `<small>${GNAME[s.g]}</small>` : ''}</div><b>${s.n}</b><i>${RAR[s.r].n}</i>${has ? `<button class="vsb ${isEq ? 'ok' : 'ghost'}" data-eq="${s.id}" ${isEq ? 'disabled' : ''}>${isEq ? 'Equipped' : 'Equip'}</button>` : '<span class="lkd">From the Lucky Crate</span>'}</div>`; };
    const classic = tab === 'all' ? '' : (() => { const eq = v.eq[tab]; return `<div class="lk ${!eq ? 'eq' : ''}" style="--rc:#8fb3a2"><div class="rart">${preview(tab)}</div><b>Classic</b><i>Default</i><button class="vsb ${!eq ? 'ok' : 'ghost'}" data-eq="def-${tab}" ${!eq ? 'disabled' : ''}>${!eq ? 'Equipped' : 'Equip'}</button></div>`; })();
    return `
      <div class="shtop">
        <div><h1><em class="neon-t">Inventory</em></h1><p>Your crates, potions, boosts and skins. Open crates here, drink potions, and pick the look for every table.</p></div>
        <div class="shstat"><span><small>Skins</small><b>${owned.length}/${SK.length}</b></span><span><small>Crates opened</small><b>${v.st.skin + v.st.charm}</b></span><span><small>Best pull</small><b style="color:${v.st.best >= 0 ? RAR[v.st.best].c : 'inherit'}">${v.st.best >= 0 ? RAR[v.st.best].n : '–'}</b></span><a class="invlink" href="#store"><small>Casino Shop</small><b>Buy more →</b></a></div>
      </div>
      <p class="msg shmsg ${noteK}" aria-live="polite">${noteTxt}</p>
      <h2 class="shh">Crates</h2>
      <div class="icrates">${crateCard('skin', LUCKY(), 'Lucky Crate')}${crateCard('charm', CHARMC(), 'Charm Crate')}</div>
      <div class="autorow">${v.gp.skip ? `<span><b>Auto Skip</b> game pass · crates open instantly</span>${passSwitch('skip', v.opt.skip)}` : `<span><b>Auto Skip</b> · skip the reel every time. Get the game pass in the shop.</span><a class="vsb ghost" href="#store">Game passes →</a>`}</div>
      <p class="note" style="margin-top:8px">Odds right now: </p><ul class="odds">${oddsRow(L)}</ul>
      <h2 class="shh">Active boosts</h2>
      ${potBox || charms ? `${potBox}${charms ? `<ul class="chlist">${charms}</ul>` : ''}` : '<p class="note">Nothing active. Drink a potion below, or open a Charm Crate.</p>'}
      <h2 class="shh">Potions</h2>${v.pot ? `<p class="note">Only one luck potion can be active at a time. Your ${POTS[v.pot.lv - 1].n} has ${v.pot.left} openings left.</p>` : ''}
      <div class="pots">${potCards}</div>
      <h2 class="shh">Skins <small>${owned.length} of ${SK.length}</small></h2>
      <ul class="odds rcount">${byR}</ul>
      <div class="ltabs"><button data-tab="all" aria-pressed="${tab === 'all'}">All owned <small>${owned.length}</small></button>${GAMES.map(g => `<button data-tab="${g}" aria-pressed="${g === tab}">${GNAME[g]} <small>${SK.filter(s => s.g === g && v.sk.includes(s.id)).length}/${SK.filter(s => s.g === g).length}</small></button>`).join('')}</div>
      <div class="locker">${classic}${list.map(card).join('') || (tab === 'all' ? '<p class="note">No skins yet. Open a Lucky Crate to get your first one.</p>' : '')}</div>`;
  }
  /* ================= profile ================= */
  let profOther = null; // another player's board row, or null for your own profile
  function setProf(row) { profOther = row || null; profEdit = false; profPick = false; }
  function rarest(ids, n) { return ids.filter(id => BYID[id]).map(id => BYID[id]).sort((a, b) => b.r - a.r || GAMES.indexOf(a.g) - GAMES.indexOf(b.g)).slice(0, n); }
  // compact public profile, published on the leaderboard doc
  function pubProf() {
    const d = D(); if (!d) return null; const S = d.S, v = inv(), n = x => Math.round((Number(x) || 0) * 100) / 100, pf = v.pf;
    return { w: Math.floor(Number(S.wins) || 0), l: Math.floor(Number(S.losses) || 0), e: n(S.earned), lo: n(S.lost), bw: n(S.bigw), c: v.st.skin + v.st.charm, b: v.st.best, n: v.sk.length,
      sk: (pf.sc.length ? pf.sc.map(id => BYID[id]) : rarest(v.sk, SHOW_MAX)).map(s => s.id), pick: pf.sc.length ? 1 : 0, bio: pf.bio, av: pf.av, st: pf.st, hide: pf.hide };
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
        bio: typeof q.bio === 'string' ? q.bio.slice(0, BIO_MAX) : '', av: okAv(q.av) ? q.av : '', st: PSID[q.st] ? q.st : '', hide: Array.isArray(q.hide) ? q.hide : [] }; }
    const show = p.pick ? p.sk.map(id => BYID[id]) : rarest(p.sk, SHOW_MAX), rc = p.b >= 0 ? RAR[p.b].c : '#8fb3a2', games = p.w + p.l, wr = games ? Math.round(p.w / games * 100) : null;
    const sg = x => x > 0 ? '+' : x < 0 ? '−' : '';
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
          <div class="pav">${avHTML(p.av, un)}</div>
          <div class="pwho"><h1>@${d.esc(un)}</h1>${p.bio ? `<p class="pbio">${d.esc(p.bio)}</p>` : me ? '<p class="pbio none">No bio yet. Hit Edit profile to write one.</p>' : ''}</div>
          <div class="pact">${me ? `<button class="vsb ${profEdit ? 'ok' : 'ghost'}" data-pfedit>${profEdit ? 'Done' : 'Edit profile'}</button>` : '<button class="vsb ghost" data-pfme>My profile</button>'}</div>
        </div>
        <div class="pchips"><span style="--rc:${rc}">Best pull <b>${p.b >= 0 ? RAR[p.b].n : 'None yet'}</b></span><span>Skins <b>${p.n}/${SK.length}</b></span><span>Crates <b>${p.c}</b></span></div>`;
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
    const b = $('invN'); if (!b || !D()) return; const v = inv(), n = v.cr.skin + v.cr.charm;
    b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n;
    const bt = $('invB'); if (bt) bt.classList.toggle('lit', !!(v.pot || Object.keys(v.ch).length));
  }
  document.addEventListener('click', e => {
    if (!page) return;
    if (page === 'profile') { const t = e.target.closest('#profV [data-pfme],#profV [data-pfedit],#profV [data-pfpick],#profV [data-pfrar],#profV [data-pfsk],#profV [data-pfav],#profV [data-pst],#profV [data-pfun]'); if (t && !t.disabled) profClick(t); return; }
    const qm = e.target.closest('#storeV [data-qmax]'); if (qm) { qtyUI(qm.dataset.qmax, Infinity); return; }
    const t = e.target.closest('[data-buy],[data-buypot],[data-open],[data-drink],[data-eq],[data-tab],[data-view],[data-buypass],[data-tgl],[data-buyst],[data-pst]'); if (!t) return;
    const host = page === 'store' ? $('storeV') : $('invV'); if (!host || !host.contains(t)) return;
    if (t.dataset.buy) buyCrate(t.dataset.buy, qty[t.dataset.buy]);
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

  window.SHOP = { sk, charm, pill, show, bal, badge, unWait, unMark: () => { inv().pf.unAt = Date.now(); D().save(); refresh(); }, av: (av, un) => okAv(av) ? avHTML(av, un) : '', styleOf: st => PSID[st] ? st : '', gem: p => gemSvg(p), mine: p => mineSvg(p), RAR, SK, setProf, pubProf, _odds: odds, _inv: inv, _item: itemHTML };
})();
