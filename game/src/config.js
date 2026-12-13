// TIDELINE tuning: one dawn-to-dusk day on a quiet lake, 1280x720 logical field.
export const W = 1280, H = 720, WATER_Y = 318, FLOOR_Y = 688;
export const DAY_SECONDS = 210;
export const SPECIES = [
  { id:'minnow', name:'Ember Minnow',   color:'#ffb35c', belly:'#ffe3b3', fin:'#e2703a', size:26, depth:[360,470], value:6,   weight:[0.1,0.4], fight:0.35, rarity:30, note:'warm as a struck match' },
  { id:'perch',  name:'Ledger Perch',   color:'#7fc96b', belly:'#e8f3c8', fin:'#3e7d4e', size:38, depth:[400,540], value:14,  weight:[0.4,1.2], fight:0.55, rarity:26, note:'stripes like ruled paper' },
  { id:'trout',  name:'Glass Trout',    color:'#6fc7d9', belly:'#e6fbff', fin:'#2f7f9e', size:46, depth:[430,590], value:26,  weight:[0.8,2.4], fight:0.8,  rarity:18, note:'you can see the morning through it' },
  { id:'cat',    name:'Mud Lantern Catfish', color:'#8d7bb8', belly:'#d9cfee', fin:'#5b4a86', size:58, depth:[560,660], value:42, weight:[1.8,5.0], fight:1.05, rarity:11, note:'whiskers lit from inside' },
  { id:'pike',   name:'Copper Pike',    color:'#d98a4b', belly:'#f7d9ae', fin:'#8a4b21', size:64, depth:[470,620], value:58,  weight:[2.0,6.5], fight:1.3,  rarity:8,  note:'a thrown spear that chose water' },
  { id:'koi',    name:'Paper Koi',      color:'#f6f1e7', belly:'#ffffff', fin:'#e2543e', size:52, depth:[380,520], value:95,  weight:[1.0,3.2], fight:1.0,  rarity:5,  note:'folded once, never unfolded' },
  { id:'moon',   name:'Moon Eel',       color:'#cfd8ff', belly:'#ffffff', fin:'#7d8fe0', size:72, depth:[590,670], value:180, weight:[2.5,7.5], fight:1.6,  rarity:2,  note:'only bites when the lake forgets the sun' },
];
export const BAITS = [
  { name:'Crumb',    desc:'honest, cheap, beloved by small fish', rare:0 },
  { name:'Glow Worm',desc:'draws deep and curious mouths',        rare:2 },
  { name:'Silver Spoon', desc:'a flash pike and koi cannot ignore', rare:4 },
];
export const UPGRADES = [
  { id:'rod',    name:'Longer Rod',   desc:'+cast power, +reel speed', base:40 },
  { id:'line',   name:'Braided Line', desc:'wider safe tension, harder to snap', base:45 },
  { id:'lure',   name:'Lucky Lure',   desc:'rarer fish notice your hook', base:55 },
  { id:'cooler', name:'Dawn Cooler',  desc:'+12% catch value, +15s per day', base:60 },
];
export const FONT = 'Georgia, "Times New Roman", serif';
export const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';
