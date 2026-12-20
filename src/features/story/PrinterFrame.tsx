import { corner, diamond, panelLayers, sheets } from '../dialogue/frame';
import { nameMetrics, nameOrigin } from '../dialogue/typography';

function Sprite({part,local=false}:{part:typeof diamond;local?:boolean}) {
  const {sheet,height,left,top,x,y,w,h}=part;
  return <svg x={local?0:left} y={local?0:top} width={w} height={h}
    viewBox={[x,y,w,h].join(' ')} overflow="hidden" aria-hidden="true">
    <image href={sheets[sheet]} width="4096" height={height}/>
  </svg>;
}

export function PrinterFrame({upper=false}:{upper?:boolean}) {
  return <svg className={upper?'replay-corner':'replay-adv-frame'} aria-hidden="true"
    viewBox="0 0 2560 1440" preserveAspectRatio="none">
    {(upper?corner:panelLayers).map((part,i)=><Sprite key={i} part={part}/>)}
  </svg>;
}

export function Nameplate({name,color,lang}:{name:string;color:string;lang:string}) {
  const run=nameMetrics(name);
  return <svg className="replay-adv-name" viewBox="0 0 1200 289" role="img" aria-label={name} lang={lang}>
    <Sprite part={diamond} local/>
    <g transform={`translate(${nameOrigin.x-diamond.left} ${nameOrigin.y-diamond.top})`}>
      {run ? Array.from(name,(ch,i)=>{
        const [x,y,size]=run[i];
        return <text key={i} x={x} y={y} fontSize={size} fill={i?'#fff':color}>{ch}</text>;
      }) : <text fontSize={73} fill="#fff"><tspan fontSize={136} fill={color}>{name[0]}</tspan>{name.slice(1)}</text>}
    </g>
  </svg>;
}
