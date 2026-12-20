// NormalPrinter, CharactersConfiguration and AuthorData (Steam, Simplified Chinese / Japanese).
// Values are design units on a 2560 × 1440 stage. These are the dialogue colors, independent
// of the dark portrait card backgrounds.
const colors:Record<string,string>={
  Ema:'#ff92b4', Hiro:'#f25054', Meruru:'#e6bcb4', Hanna:'#aaca1f',
  Sherry:'#008ab4', AnAn:'#a193fc', Leia:'#ffb458', Coco:'#fd7350',
  Miria:'#ecd28f', Margo:'#bc7def', Noah:'#68e3eb', Nanoka:'#85919a',
  Alisa:'#ed4c3d', Yuki:'#c5d4eb', Warden:'#b4b1c6', Jailer:'#b4b1c6',
};

export function speakerColor(id:string) {
  const key=id.replace(/^Creature/,'').replace(/^Jailer[BC]$/,'Jailer');
  return Object.hasOwn(colors,key)?colors[key]:'#ffffff';
}

// Additional script speakers outside the portrait picker, in zh-Hans, zh-Hant, ja order.
const supporting:Record<string,string[]>={
  Warden:['典狱长','典獄長','ゴクチョー'], Jailer:['看守','看守','看守'],
  Yuki:['月代雪','月代雪','月代ユキ'], EmaFake:['樱羽艾玛？','櫻羽艾瑪？','桜羽エマ？'],
  StrayNarehate:['流浪的残骸','流浪的殘骸','野良のなれはて'],
  WitchCandidate1:['预备魔女1','預備魔女1','魔女候補１'],
  WitchCandidate2:['预备魔女2','預備魔女2','魔女候補２'],
  WitchCandidate3:['预备魔女3','預備魔女3','魔女候補３'],
  Rabbit:['兔子','兔子','ウサギ'], Girl:['少女','少女','少女'],
  BigWitch:['小岛的大魔女','小島的大魔女','島の大魔女'], Unknown:['？？？','？？？','？？？'],
};
export function supportingName(id:string,locale:string) {
  return supporting[id]?.[locale==='ja'?2:locale==='zh-Hant'?1:0] ?? '？？？';
}

export function supportingColor(name:string) {
  const id=Object.keys(supporting).find(id=>supporting[id].includes(name));
  return id?speakerColor(id):undefined;
}

// [horizontal offset, baseline adjustment, size] per printed character.
// Traditional Chinese uses the matching Simplified Chinese metrics for the same speaker.
type Metric=[number,number,number];
const metrics:Record<string,Metric[]> = {
  '桜羽エマ':[[0,0,136],[140,2,73],[220,16,118],[327,7,75]],
  '樱羽艾玛':[[0,0,136],[140,2,73],[217,0,118],[339,2,75]],
  '二階堂ヒロ':[[0,16,136],[140,2,73],[213,2,73],[284,8,108],[372,9,75]],
  '二阶堂希罗':[[0,0,136],[140,2,73],[213,2,73],[290,0,118],[412,2,75]],
  '氷上メルル':[[0,0,136],[140,4,73],[223,8,118],[323,10,75],[398,10,75]],
  '冰上梅露露':[[0,0,136],[140,2,73],[217,0,118],[339,2,75],[414,2,75]],
  '遠野ハンナ':[[0,0,136],[140,2,73],[223,16,124],[336,7,75],[411,7,75]],
  '远野汉娜':[[0,0,136],[140,2,73],[217,0,118],[339,2,75]],
  '橘シェリー':[[0,0,136],[148,12,118],[250,12,85],[319,6,82],[387,10,76]],
  '橘雪莉':[[0,0,136],[140,0,118],[262,2,75]],
  '夏目アンアン':[[0,0,136],[140,6,73],[220,2,118],[303,7,75],[374,7,75],[445,7,75]],
  '夏目安安':[[0,0,136],[140,2,73],[217,0,118],[339,2,75]],
  '蓮見レイア':[[0,0,136],[140,2,73],[217,16,128],[334,7,72],[398,5,78]],
  '莲见蕾雅':[[0,0,136],[140,2,73],[217,0,118],[339,2,75]],
  '沢渡ココ':[[0,0,136],[140,2,73],[220,16,118],[327,7,75]],
  '泽渡可可':[[0,0,136],[140,2,73],[217,0,118],[339,2,75]],
  '佐伯ミリア':[[0,0,136],[140,2,73],[217,6,118],[314,2,75],[381,2,75]],
  '佐伯米莉亚':[[0,0,136],[140,2,73],[217,0,118],[339,2,75],[414,2,75]],
  '宝生マーゴ':[[0,0,136],[140,0,73],[220,12,118],[320,10,70],[382,10,75]],
  '宝生玛格':[[0,0,136],[140,2,73],[217,0,118],[339,2,75]],
  '城ケ崎ノア':[[0,0,136],[140,4,73],[213,4,73],[293,8,118],[400,4,75]],
  '城崎诺亚':[[0,0,136],[140,2,73],[217,0,118],[339,2,75]],
  '黒部ナノカ':[[0,0,136],[140,2,73],[225,4,118],[332,7,75],[399,7,75]],
  '黑部奈叶香':[[0,0,136],[140,2,73],[217,0,118],[339,2,75],[414,2,75]],
  '月代ユキ':[[0,0,136],[140,2,73],[220,16,118],[327,7,75]],
  '月代雪':[[0,0,136],[140,2,73],[217,0,118]],
  '紫藤アリサ':[[0,0,136],[140,2,73],[222,2,118],[316,4,75],[385,4,75]],
  '紫藤亚里沙':[[0,0,136],[140,2,73],[217,0,118],[339,2,75],[414,2,75]],
  'ゴクチョー':[[-12,10,156],[132,-2,83],[207,-2,83],[274,5,78],[344,8,70]],
  '典狱长':[[0,0,136],[140,2,73],[213,2,73]],
  '看守':[[0,0,136],[140,2,73]],
  '？？？':[[0,0,136],[114,2,73],[187,2,73]],
  '桜羽エマ？':[[0,0,136],[140,2,73],[220,16,118],[327,7,75],[392,4,85]],
  '樱羽艾玛？':[[0,0,136],[140,2,73],[217,0,118],[339,2,75],[414,2,75]],
};
const traditional:Record<string,string>={
  '櫻羽艾瑪':'樱羽艾玛',
  '二階堂希羅':'二阶堂希罗',
  '遠野漢娜':'远野汉娜',
  '蓮見蕾雅':'莲见蕾雅',
  '澤渡可可':'泽渡可可',
  '佐伯米莉亞':'佐伯米莉亚',
  '寶生瑪格':'宝生玛格',
  '城崎諾亞':'城崎诺亚',
  '黑部奈葉香':'黑部奈叶香',
  '紫藤亞里沙':'紫藤亚里沙',
  '典獄長':'典狱长',
  '櫻羽艾瑪？':'樱羽艾玛？',
};
export function nameMetrics(name:string):Metric[]|undefined {
  const key=Object.hasOwn(traditional,name)?traditional[name]:name;
  return Object.hasOwn(metrics,key)?metrics[key]:undefined;
}

export function scriptBreaks(text:string) {
  // A script break is often followed by a formatting newline in the source.
  return text.replace(/<br\s*\/?>(?:[ \t]*\r?\n)?/gi,'\n');
}

export const nameOrigin = {x:428,y:1081};
export const lineHeight = 1.437;
