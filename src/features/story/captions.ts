// Editorial headings based on each trial's opening statement, not official scene titles.
const hearings: Record<string,string> = {
  '0101': '审判开庭|死亡讯息|蝴蝶的图案|尸体的状况|凶器之谜|借走的弩枪|两项证据|睡前的走廊|食堂的记忆|案发经过|剑与凶器|推理的漏洞|魔法与疑问|案件重构|晚餐后的行踪|昨夜的真相',
  '0102': '沉重的开庭|第一发现人|上锁的惩罚室|两人的证词|惩罚室的钥匙|核对证词|声音的主人|惨叫的计划|检查手机的人|毫无根据的揣测|录音与数据|钥匙的管理者|无关的钥匙|询问典狱长|时间顺序|一次偶然',
  '0103': '七人的审判|招待所|上吊的疑点|纵火的嫌疑|魔法实验|深夜一点|仓库的访客|研讨会的物品|火精之室|招待所的锁|房间的机关|建筑物的位置|照片中的景色|凌晨的证人|昨夜的告白',
  '0104': '缺席者|尸体检查|现场的蜡烛|九点的证词|水迹|灼伤|触电的推断|铝盖|炸开的药瓶|动机|遥控器|安眠药|地下的按钮',
  '0105': '未变的票数|尸体的状况|微小的伤口|无法闯入的地方|唯一的入口|小窗|治愈的力量|推理与否认|请相信我|药物调包|漫长故事的一瞬',
  '0201': '再度开庭|发现时的现场|昏迷的可能|魔女的生死|寻找遗留物|房间里的一小时|三十分钟前|接到的电话|无意的指控|白色颜料|玻璃的声响|猜测|多重伪装|耀眼的她',
  '0202': '第二次审判|最初的指控|淋浴房的约定|受邀的人|垃圾滑槽|两个人的案件|中庭的枪声|焚烧炉|行动的间隙|画室的位置|案发时间|骚乱之前|隔音的疑点|不变的事实',
  '0203': '无言的开场|阳台坠落|两个人影|照片的细节|铁栅栏|发光的屏幕|手机的主人|画室阳台|血浆|自导自演|雨中的证词|诺亚的否认|坠落后的伪装|离开图书室|一幅画',
  '0204': '为艾玛而开庭|先乘电梯的人|单人电梯|假设的凶手|米莉亚的确信|降往地下|电梯顶上|藏匿的地点|相遇的时刻|礼服里的头发|最后的证据|我所做的事',
  '0205': '审判将至|魔女因子|原本是人类|魔女的含义|守护他人|渴望注视|隐瞒之事|为何而画|魔女与审判|醒来之前|开门见山|放弃的瞬间|岛屿的幻景|受够了魔法|陌生的地方|监牢的疑点|出去以后|安静的生活|立场|法律与自称|心知肚明|怒火|为何如此|自私的罪孽|儿时的伤害|处刑之际|请告诉我|儿时的朋友|留学之前',
  '0206': '沉默|人生而有罪|最终开庭|裁决的正当性|人类的罪行|艾玛的疑问|行为的合理性|孤岛往事|复仇的意愿|行动的矛盾|很久以前的故事',
};
// Empty positions belong to the map selection scripts, outside the reading order.
const scenes: Record<string,string> = {
  '0102': '倒下的典狱长|审判翌日|晚餐后的邀请|玛格的召集|高墙之下|虚惊一场|越狱计划||牢房里的喧闹|走进招待所|娱乐室的尖叫|森林寻人|淋浴房偶遇|会客厅集会|独自一人|计划执行日|漫长的一天|全员集合||惩罚室外|留下的可可|娱乐室里的安安|追查动机|水源|大厅里的汉娜|预告的时刻|安安的承认|最后的疑问|闭庭后的逃离',
  '0103': '早餐之后|陌生的地方|噩梦之后|久违的清晨|准备便当||玄关遇见雪莉|沙发上的亚里沙|遗漏的人|娱乐室的笑声|图书室寻人|花田四人|飞行之后|巨响|四人的决定|夜里的铲子|医务室醒来|典狱长的召集||火精之室|水精之室|地精之室|招待所外|监牢后的仓库|探望雪莉|庄严的钟声|难以接受的真相|汉娜的牢房',
  '0104': '日复一日|湖上的雪|孤身的亚里沙|惊险之后|回到地下|重返招待所|走进审判庭||现场勘查|审判庭前|地下的过道|审判之钟|投票结果',
  '0105': '走出审判庭||重查现场|隐藏电梯|最后的搜索|黑暗的结论|逃向过道|失散|独返审判庭|悬崖之上|回溯',
  '0201': '求救声|月代雪|梦醒|会客厅的观察|牢房直播|典狱长的讲话|用餐通知|诺亚的房门|早餐时分|第二日的记录|第四天清晨||二楼图书室|医务室会面|地下深处|石砖小径|二楼的异样|第四日的记录|淋浴房之约|平静的一日|传开的消息|与众不同的她|手机通知|火把下的惩罚室|深沉的钟声|判决|玛格的房间',
  '0202': '数日后的早餐|蕾雅的邀请|翌日清晨||电影放映|诺亚的画室|西式中庭|镜头里的淋浴房|穿林至湖畔|地下焚烧炉|周一早晨|事前准备|赴约之前|通往二楼|呆立的艾玛|会客厅集合|共处惩罚室|夜幕下的钟声|枪击的真相|回到牢房|故人的房间',
  '0203': '独往冷冻室|晚餐后的召集|叫住蕾雅||中庭的吊床|画室桌边|镜头前的艾玛|监牢外的两人|齐心协力|沐浴之后|收拾画室|沉默的会客厅|看守的引领|计划的真相|独往焚烧炉',
  '0204': '沉闷的清晨|平静的放风时间||再访旧地|穿过森林|围墙之前|开阔的花田|水精之室|无果而归|夜里的日记|独往招待所|两人的电梯|模糊的记忆|悔恨|失去日期的记录|图书室会面',
  '0205': '听得见吗|石制天花板|少女齐聚|走向审判庭|高举仪礼剑|回到原处|监牢门前|消失的身影|典狱长的近况',
};
const endings: Record<string,string> = {
  '0102':'同意占卜|松开的手', '0103':'追寻线索|不愿放手', '0104':'任由处置', '0105':'挣脱阻拦|孤身一人',
  '0201':'拿起拨火棍|轻轻点头', '0202':'检查垃圾滑槽|设法支开她', '0203':'表示兴趣',
  '0204':'配合蕾雅|另一个方向|随你便|杀意', '0205':'放弃仪式',
};
export function heading(id:string) {
  if (id==='0101Adv35') return '审判的结论';
  if (id==='0101Adv36') return '请注视我吧';
  const source = id.includes('Trial') ? hearings : id.includes('Adv') ? scenes : endings;
  return source[id.slice(0,4)]?.split('|')[Number(id.slice(-2)) - (source === hearings ? 0 : 1)] || undefined;
}

// Portrait credit for the first line in each scene, checked against the source at test time.
const openings: Record<string,string> = {
  "0101": "Leia Sherry Sherry Margo Sherry Sherry Leia Coco Leia Nanoka Leia Leia Margo Nanoka Leia Leia",
  "0102": "Ema Sherry Sherry Nanoka Nanoka Nanoka Sherry Alisa AnAn AnAn AnAn Warden AnAn Warden Ema AnAn",
  "0103": "Ema Margo Margo Coco Margo Alisa Sherry Alisa Sherry Ema Ema Margo Sherry Sherry Sherry",
  "0104": "Ema Margo Margo Margo Margo Margo Margo Margo Coco Margo Warden Margo Ema",
  "0105": "Ema Margo Margo Margo Margo Coco Meruru Meruru Meruru Meruru Meruru",
  "0201": "Leia Leia Sherry Sherry Miria Hanna Ema Ema Ema Margo Margo Margo Hiro Margo",
  "0202": "Hiro Alisa Hiro Ema Hiro Ema Sherry Sherry Ema Leia Sherry Nanoka Miria Nanoka",
  "0203": "Hiro Leia Sherry Sherry Sherry Sherry Sherry Ema Hiro Alisa Sherry Noah Hiro Noah Noah",
  "0204": "Hiro Alisa Miria Miria Miria Alisa Sherry Hiro Hanna Hanna Hanna Hanna",
  "0205": "Hiro Meruru Meruru Leia Hiro Hiro Noah Noah Margo Hiro Nanoka Hiro Nanoka Coco Coco AnAn AnAn AnAn Miria Miria Alisa Alisa Hanna Hanna Sherry Sherry Hiro Ema Ema",
  "0206": "Yuki Yuki Yuki Yuki Yuki Yuki Yuki Yuki Yuki Ema Yuki"
};
export function firstSpeaker(id:string) {
  return id.includes('Trial') ? openings[id.slice(0,4)]?.split(' ')[Number(id.slice(-2))] : undefined;
}
