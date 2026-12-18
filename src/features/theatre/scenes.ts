// Curated starting set from the approved theatre prototype.
const locations = [
  ['009_001', 'Corridor', '红毯长廊'],
  ['012_001', 'Library', '图书室'],
  ['013_001', 'Tribunal', '审判庭'],
  ['001_001', 'Prison', '地下牢房'],
  ['010_001', 'Grand Hall', '玄关大厅'],
  ['011_001', 'Parlor', '会客厅'],
  ['006_001', 'Dining Hall', '食堂'],
  ['017_002', 'Moonlight', '月夜森林'],
  ['019_001', 'Gateway', '石砌门廊'],
  ['007_002', 'Daylight', '窗前日光'],
  ['003_001', 'Passage', '地下走廊'],
  ['016_001', 'Meadow', '花原'],
  ['023_001', 'Shelter', '木屋'],
] as const;

const files = import.meta.glob<string>(
  '../../../assets/cg/background/**/Background_{001_001,003_001,006_001,007_002,009_001,010_001,011_001,012_001,013_001,016_001,017_002,019_001,023_001}.webp',
  { eager: true, query: '?url', import: 'default' },
);

function asset(name: string) {
  const url = files['../../../assets/cg/background/' + name];
  if (!url) throw new Error('Missing theatre image: ' + name);
  return url;
}

export const scenes = locations.map(([id, title, name]) => {
  const file = 'Background_' + id + '.webp';
  return { id, title, name, image: asset(file), thumb: asset('thumbs/' + file) };
});

export type Scene = (typeof scenes)[number];
