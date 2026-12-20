import first from '../../../assets/cg/misc/sactx-0-4096x4096-Crunch-UI_Adv-32696b3b.webp?url';
import second from '../../../assets/cg/misc/sactx-1-4096x2048-Crunch-UI_Adv-32696b3b.webp?url';

export const sheets=[first,second];
// Convert atlas rectangles from Unity's bottom-left origin to the web's top-left.
function sprite(sheet:number,x:number,y:number,w:number,h:number,left:number,top:number) {
  const height=sheet===0?4096:2048;
  return {sheet,height,x,y:height-y-h,w,h,left,top};
}
export const corner=[sprite(1,0,801,287,470,2273,0),sprite(1,3544,448,365,371,2195,0)];
export const panelLayers=[
  sprite(1,0,0,2560,797,0,643),
  sprite(0,0,2888,2560,852,0,588),
  sprite(1,3169,448,371,429,0,1011),
];
export const diamond=sprite(1,2564,448,601,289,340.5,901.5);
export const cue=sprite(1,291,1042,85,75,2071.5,1300.5);
