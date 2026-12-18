'use strict';
/* Everything authored by hand: inks, terrain, obstacles, passages.
   World units are pixels at a 720-high view; y grows downward, 0 is the moor's datum. */

const INKS = {
  window: {paper:'#cfcbe6', ink:'#2b2746', sky:['#1d1935','#3a3462','#6a639a'], line:'#b9b2e0'},
  snow:   {paper:'#cfcbe6', ink:'#2b2746', sky:['#262145','#554d85','#a79fce'], line:'#d9d4f4', moon:'#f3f0ff',
           hills:['#8b84b8','#6a6299','#4a4377'], ground:'#b4b0d6', hatch:'#7d77ab', grass:['#3a335f','#5a5287','#2a2548'], prop:'#272142', text:'#ffffff', weather:'snow'},
  marsh:  {paper:'#bfca93', ink:'#15302c', sky:['#14302e','#3f6a5b','#aeb981'], line:'#d3dba6', moon:'#eef2c4',
           hills:['#6f9079','#41695c','#234a43'], ground:'#12292a', hatch:'#3d6657', grass:['#1c3f38','#5e7a4c','#0d2122'], prop:'#0d2122', text:'#f9ffdf', weather:'fog'},
  crags:  {paper:'#e8806a', ink:'#350d1d', sky:['#2a0a1b','#86203a','#e2694c'], line:'#f5a37c', moon:'#ffd9b5',
           hills:['#a2354a','#6a1a34','#420f25'], ground:'#1d0914', hatch:'#78243b', grass:['#5a1830','#93304a','#14060e'], prop:'#17060f', text:'#fff3e6', weather:'rain'},
  kirk:   {paper:'#f0d3cb', ink:'#34405e', sky:['#5c7399','#c3a3b4','#f7d9bd'], line:'#fff2e2', moon:'#fff6e6',
           hills:['#a79cb8','#7d7ba0','#58608a'], ground:'#3b4763', hatch:'#7f89a6', grass:['#4d6a66','#7d9077','#2a3550'], prop:'#2a3450', text:'#ffffff', weather:'petals'},
  quiet:  {paper:'#f3e59a', ink:'#48204f', sky:['#62a8c0','#9bd0cf','#f9efb4'], line:'#ffffff', moon:'#fffbe0',
           hills:['#b79ac6','#9263a9','#6b3a86'], ground:'#3f1c48', hatch:'#8d4a96', grass:['#7a7a5a','#93916b','#5b5a49'], prop:'#3a1a42', text:'#34143b', weather:'moths',
           bloom:['#c8479f','#93399f','#ea8fcb']}
};

/* gates, drifts and trees answer a gust; wisps scatter; stones are where he begins again. */
const LEVELS = [
 {name:'Snow at the Heights', card:'Winter, 1801. He has torn the window open and gone out after you with a lantern. You are the wind now, and he will follow.',
  ink:'snow', len:3050, start:130,
  pts:[[-600,-40],[0,0],[400,10],[760,-30],[1150,20],[1500,-60],[1900,-20],[2300,50],[2700,0],[3100,-50],[3800,-20]],
  props:[['house',-130],['fir',330,130],['wall',560,200],['fir',1050,150],['fir',1105,105],['wall',1290,260],['fir',1960,170],['wall',2230,190],['fir',2750,140],['fir',2830,95]],
  objs:[{t:'drift',x:800,h:74},{t:'gate',x:1260},{t:'drift',x:1690,h:74},{t:'drift',x:1830,h:88},{t:'gate',x:2420},{t:'drift',x:2620,h:80}],
  stones:[560,1400,2120],
  feathers:[
   [1010,-190,'I’ve been a waif for twenty years!'],
   [1560,-300,'It was one of their chief amusements to run away to the moors in the morning and remain there all day.'],
   [2280,-150,'I wish I were a girl again, half savage and hardy, and free.'],
   [2860,-260,'Bonny bird; wheeling over our heads in the middle of the moor.']],
  hints:[[0,'Fly ahead and he will follow. Stay out of reach: your nearness blows out his light.'],[520,'Snow has closed the path. Gust through the drift to clear it.'],[860,'Lapwing feathers carry what was said. Gather them.'],[1010,'Gust through the gate to throw it open.'],[1450,'Clear the way before he reaches it.']]},

 {name:'Blackhorse Marsh', card:'February, 1802. The thaw has come up through the peat. Other lights walk here, and he cannot always tell them from you.',
  ink:'marsh', len:3650, start:120,
  pts:[[-600,-60],[0,-10],[500,-30],[760,0],[1060,0],[1400,-50],[1680,0],[1980,0],[2300,-70],[2570,0],[2900,0],[3250,-60],[3700,-20],[4300,-60]],
  props:[['wall',180,220],['thorn',470,110],['thorn',1260,130],['fir',1420,120],['wall',2160,160],['thorn',2330,120],['fir',3080,150],['thorn',3390,130]],
  bogs:[[790,1030],[1710,1950],[2600,2860]],
  objs:[{t:'tree',x:762,gap:0},{t:'wisp',x:1400,y:-150,walk:60},{t:'tree',x:1682,gap:1},{t:'wisp',x:1830,y:-70,walk:40},{t:'tree',x:2572,gap:2},{t:'wisp',x:2680,y:-80,walk:50},{t:'wisp',x:2420,y:-190,walk:70},{t:'gate',x:3260}],
  stones:[600,1180,2080,3000],
  feathers:[
   [905,-230,'I have dreamt in my life dreams that have stayed with me ever after, and changed my ideas: they’ve gone through and through me, like wine through water, and altered the colour of my mind.'],
   [1580,-260,'My love for Linton is like the foliage in the woods: time will change it, I’m well aware, as winter changes the trees.'],
   [2250,-170,'Whatever our souls are made of, his and mine are the same.'],
   [2990,-280,'If all else perished, and he remained, I should still continue to be.']],
  hints:[[0,'He goes no further than firm ground. Find him a way over.'],[560,'Gust the dead tree toward the bog, twice, and it will fall across.'],[1090,'A corpse-candle. If it is nearer than you he will follow it. Gust through to scatter it.'],[1990,'Lights on both sides of the water. Keep him yours.']]},

 {name:'Penistone Crags', card:'March, 1802. A storm out of the north. He means to cross where no one has crossed, because you are on the other side.',
  ink:'crags', len:3900, start:120,
  pts:[[-600,60],[0,30],[400,0],[690,-40],[1010,-50],[1350,-130],[1560,-110],[1950,-140],[2250,-80],[2450,-110],[2830,-130],[3150,-210],[3320,-190],[3780,-210],[4500,-120]],
  props:[['rock',230,70],['thorn',560,90],['rock',1180,100],['thorn',1420,120],['rock',2080,80],['rock',2290,120],['thorn',2960,120],['rock',3110,90]],
  chasms:[[700,1000],[1570,1930],[2460,2820],[3330,3760]], storm:1080,
  objs:[], stones:[460,1080,2010,2900],
  feathers:[
   [850,-330,'My love for Heathcliff resembles the eternal rocks beneath: a source of little visible delight, but necessary.'],
   [1750,-20,'You said I killed you—haunt me, then!'],
   [2640,-340,'Be with me always—take any form—drive me mad! only do not leave me in this abyss, where I cannot find you!'],
   [3545,-30,'I cannot live without my life! I cannot live without my soul!']],
  hints:[[0,'He will leap if you call him from the far side of the gap.'],[420,'Call from the far side. When he leaps, fly close and bear him up.'],[1090,'Lightning shows its place before it falls. Keep him back from it.'],[2080,'Falling is the only time your nearness does him good.']]},

 {name:'The kirk on the moor', card:'Spring, 1802. He has stopped eating. He is looking for one name.',
  ink:'kirk', len:3000, start:120,
  pts:[[-600,-20],[0,0],[500,20],[820,0],[1300,0],[1700,40],[2200,-40],[2700,-70],[3100,-60],[3900,-30]],
  props:[['fir',300,110],['kirk',640],['wall',820,480],['thorn',1500,120],['fir',1900,150],['wall',2100,220],['fir',2420,170],['fir',2500,120],['house',2990]],
  objs:[{t:'grave',x:960,h:60,name:'Edgar Linton'},{t:'grave',x:1080,h:66,name:'Catherine',hers:1},{t:'grave',x:1200,h:58,name:''}],
  stones:[420,1400,2200],
  feathers:[
   [520,-210,'The entire world is a dreadful collection of memoranda that she did exist, and that I have lost her!'],
   [1620,-220,'I have to remind myself to breathe—almost to remind my heart to beat!'],
   [2050,-260,'There is a strange change approaching; I’m in its shadow at present.'],
   [2560,-250,'I’m sure I should be myself were I once among the heather on those hills.']],
  hints:[[0,'Lead him to the kirkyard.'],[640,'Snow still lies on the three stones. Gust it away.']]},

 {name:'That quiet earth', card:'', ink:'quiet', len:5200, start:200,
  pts:[[-800,-20],[0,0],[600,-70],[1200,30],[1900,-90],[2500,20],[3100,-60],[3800,10],[4500,-90],[5300,0],[6400,-40]],
  props:[['wall',420,180],['thorn',900,110],['rock',1500,60],['fir',2100,130],['graves',2900],['thorn',3600,110],['wall',4100,200],['fir',4700,140]],
  objs:[], stones:[], feathers:[], hints:[]}
];

const LAST = ['I lingered round them, under that benign sky:','watched the moths fluttering among the heath and harebells,','listened to the soft wind breathing through the grass,','and wondered how any one could ever imagine unquiet slumbers for the sleepers in that quiet earth.'];
