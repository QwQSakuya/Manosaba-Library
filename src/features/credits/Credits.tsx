import { dismiss } from '../../components/dismiss';
import {useEffect, useState, useRef, useLayoutEffect} from 'react';
import nave from '../../../assets/cg/background/Background_009_001.webp?url';
import books from '../../../assets/cg/background/Background_012_001.webp?url';
import court from '../../../assets/cg/background/Background_013_001.webp?url';
import type { Translate } from '../../i18n/interface';
import './credits.css';

type RightItem = { role: string; name: string; note?: string; href?: string };
const rights: RightItem[] = [
  { role: '作品', name: '魔法少女的魔女审判', note: '魔法少女ノ魔女裁判 / Magical Girl Witch Trials' },
  { role: '开发 · 发行', name: 'Re,AER LLC / Acacia', note: 'Acacia 为 Re,AER 旗下品牌' },
  { role: '中文版发行', name: 'CIRCLE LINE GAMES' },
  { role: '游戏官网', name: 'manosaba.com', href: 'https://manosaba.com/' },
  { role: 'Steam', name: 'Steam 商店页', href: 'https://store.steampowered.com/app/3101040/' },
  { role: '企划', name: 'Acacia' },
  { role: '导演 · 剧本', name: '喜多南、泷口流' },
  { role: '角色设计', name: '梅まろ' },
  { role: '插图', name: 'おむ、ナナホシコウ' },
  { role: '背景插图', name: 'ふきた、Taurus Global Studio' },
  { role: 'BGM', name: '近藤佑辅' },
  { role: '主题曲', name: 'SLAVE.V-V-R', note: '片尾曲：daiki' },
];
const accomplices: { name: string; work: string; href?: string }[] = [
  { name: '影月', work: '资料整理 · 解包与转换 · 站点开发', href: 'https://space.bilibili.com/1909440963' },
  { name: 'Cli-CuvrP', work: '资料整理 · 编辑' },
  { name: '樱雨艾玛', work: '视频录制与剪辑', href: 'https://space.bilibili.com/497811794' },
  { name: '寄居蟹', work: '校对', href: 'https://space.bilibili.com/688718224' },
];

const chapters = ['rights','team','sources','contribute','notice'];
function currentSection() {
  return typeof location==='undefined' ? -1 : chapters.indexOf(location.hash.split('/')[1]);
}
function turn(index:number) {
  location.hash = index<0 ? 'credits' : 'credits/'+chapters[index];
}

export default function Credits({ t, logo }: { t: Translate; logo: string }) {
  const [page,setPage]=useState(currentSection);
  useEffect(()=>{
    const sync=()=>setPage(currentSection());
    window.addEventListener('hashchange',sync);
    return ()=>window.removeEventListener('hashchange',sync);
  },[]);
  const links=['creditsRights','ourTeam','creditsReferences','contribute','creditsDisclaimer'] as const;
  const cover=useRef<HTMLElement>(null);
  const pane=useRef<HTMLDivElement>(null);
  const first=useRef(true);
  useLayoutEffect(()=>{
    if(first.current){ first.current=false;if(page<0)return; }
    if (page>=0) {
      pane.current?.focus({preventScroll:true});
      if(innerWidth<820) pane.current?.scrollIntoView({block:'start'});
    }else{
      cover.current?.querySelector('button')?.focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  },[page]);
  return (
    <div className="credits-page" data-open={page>=0}>
      <article className="credits-front" ref={cover}>
        <p className="colophon-rule">{t('credits')}<i/> MANOSABA LIBRARY</p>
        <h1 lang="en">Manosaba <em>Library</em></h1>
        <p className="credits-lead">{t('aboutIntro')}</p>
        <nav aria-label={t('creditsTitle')}>
          {links.map((id,i)=><button key={id} aria-current={page===i} onClick={()=>turn(i)}>
            <i>{String(i+1).padStart(2,'0')}</i>{t(id)}
          </button>)}
        </nav>
      </article>
      {page<0 ? <div className="rose-window" aria-hidden="true">
        <svg viewBox="0 0 640 780" fill="none">
          <defs>
            <clipPath id="vault"><path d="M95 708V343Q95 173 320 64Q545 173 545 343V708Z"/></clipPath>
            <linearGradient id="foil" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#8a6544"/><stop offset=".5" stopColor="#ffdda6"/><stop offset="1" stopColor="#91633c"/></linearGradient>
          </defs>
          <g stroke="currentColor" opacity=".45">
            <circle cx="320" cy="373" r="313"/><circle cx="320" cy="373" r="300" strokeDasharray="1 6"/>
            {Array.from({length:72},(_,i)=><path d={'M320 58v'+(i%6?6:19)} key={i} transform={'rotate('+i*5+' 320 373)'}/>)}
            <path d="M37 713V392Q37 132 320 21Q603 132 603 392V713"/>
          </g>
          <g clipPath="url(#vault)">
            <image href={court} width="450" height="647" x="95" y="62" preserveAspectRatio="xMinYMid slice"/>
            <image href={books} width="148" height="575" x="397" y="148" preserveAspectRatio="xMidYMid slice"/>
            <image href={nave} width="226" height="650" x="207" y="60" preserveAspectRatio="xMidYMid slice"/>
            <path d="M207 710V80M433 710V80" stroke="#120f16" strokeWidth="12"/>
          </g>
          <g stroke="url(#foil)">
            <path d="M95 708V343Q95 173 320 64Q545 173 545 343V708ZM80 716V340Q80 164 320 47Q560 164 560 340V716Z"/>
            <path d="M207 707V124M433 707V124M65 724H575M122 732H518M320 6V96"/>
            <path d="M320 4L326 32L344 39L326 46L320 74L314 46L296 39L314 32Z" fill="currentColor"/>
            <path d="M306 731L320 717L334 731L320 745Z" fill="var(--paper)"/>
          </g>
        </svg>
        <span>魔法少女ノ魔女裁判</span>
      </div> :
      <div className="credits-paper" key={page} ref={pane} tabIndex={-1}>
        <div className="credits-turn"><button onClick={()=>dismiss(pane.current,()=>turn(-1),'18px 0')}>←　{t('showIndex')}</button>
          <button onClick={()=>turn((page+1)%links.length)}>{t('next')}　⟶</button></div>
      {page===0 && <div className="credits-section" aria-labelledby="credits-rights">
        <div className="credits-section-head"><span>01</span><h2 id="credits-rights">{t('creditsRights')}</h2></div>
        <dl className="credits-roles">
          {rights.map(item => <div key={item.role + item.name}>
            <dt>{item.role}</dt>
            <dd>
              {item.href ? <a href={item.href} target="_blank" rel="noreferrer">{item.name} ↗</a> : <span className="credits-name">{item.name}</span>}
              {item.note && <small>{item.note}</small>}
            </dd>
          </div>)}
        </dl>
      </div>

      }
      {page===1 && <><div className="credits-section" aria-labelledby="credits-accomplices">
        <div className="credits-section-head"><span>02</span><h2 id="credits-accomplices">{t('creditsAccomplices')}</h2></div>
        <ul className="credits-people">
          {accomplices.map(person => <li key={person.name}>
            <span className="credits-person-name">
              {person.href ? <a href={person.href} target="_blank" rel="noreferrer">{person.name} ↗</a> : person.name}
            </span>
            <span className="credits-person-work">{person.work}</span>
          </li>)}
        </ul>
      </div>

      <div className="credits-coda">
        <p>感谢游玩这款游戏的</p>
        <p>对游戏怀有热爱、为本站驻足与付出的</p>
        <p className="credits-you">“你”</p>
        <p className="credits-easter">每位帮忙编辑的共犯者都埋藏了一个彩蛋哦~</p>
      </div>

      </>}
      {page===2 && <div className="credits-section" aria-labelledby="credits-refs">
        <div className="credits-section-head"><span>03</span><h2 id="credits-refs">{t('creditsReferences')}</h2></div>
        <div className="credits-reference">
          <img src={logo} alt="奈叶香盒子" width="112" height="112" />
          <div>
            <p className="credits-ref-name">奈叶香盒子 <span>nnk_box.webp</span></p>
            <p className="credits-ref-use">首页标志与隐藏互动</p>
            <p className="credits-ref-author">
              作者 <a href="https://www.pixiv.net/users/23099077" target="_blank" rel="noreferrer">Milchu ↗</a>
              <span>Pixiv · 用户 23099077 · 画作 pid 142562975</span>
            </p>
          </div>
        </div>
      </div>

      }
      {page===3 && <div className="credits-section credits-contribute" aria-labelledby="credits-contribute">
        <div className="credits-section-head"><span>04</span><h2 id="credits-contribute">{t('creditsContribute')}</h2></div>
        <p className="credits-contribute-kicker">共犯者</p>
        <p className="credits-contribute-copy">本站的剧情资料，来自共犯者们用 Manosaba Trial Tagger 逐段标注。<br />若你用魔审 MOD 创作了新的故事，也能自行标注、fork 图书馆，<br />搭建属于你自己的故事页面。</p>
        <ol className="credits-steps">
          <li>打开标注工具，加载你的 MOD 脚本</li>
          <li>标注选项正确性、证物与证人分支、结果范围</li>
          <li>导出标注，fork 图书馆，部署你的页面</li>
        </ol>
        <p className="credits-contribute-ending">让更多故事，在这座图书馆里留下痕迹。</p>
        <div className="credits-contribute-links">
          <a href="https://github.com/QwQSakuya/Manosaba-trial-tagger" target="_blank" rel="noreferrer">标注工具 GitHub →</a>
          <a href="https://github.com/QwQSakuya/Manosaba-Library" target="_blank" rel="noreferrer">图书馆仓库 →</a>
        </div>
      </div>

      }
      {page===4 && <div className="credits-section credits-disclaimer" aria-labelledby="credits-disclaimer">
        <div className="credits-section-head"><span>05</span><h2 id="credits-disclaimer">{t('creditsDisclaimer')}</h2></div>
        <p><strong>本站为非官方、非营利性质的粉丝资料站，与《魔法少女的魔女审判》及其制作方无隶属关系。</strong>站内全部素材版权归原作版权方所有，仅供学习、研究与同好交流使用，请勿用于商业用途。若版权方要求移除相关内容，本站将立即配合。</p>
        <p>本仓库自研代码与社区标注采用 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a> 许可（署名—非商业性使用—相同方式共享），游戏数据与素材不在此许可范围内，版权仍归原作方。</p>
      </div>
      }
      </div>}
    </div>
  );
}
