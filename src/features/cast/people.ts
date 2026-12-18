import data from './portraits.json';

const photos = import.meta.glob<string>('../../../assets/cg/profile/Profile_*.webp', {
  query: '?url', import: 'default', eager: true,
});

export const people = data.map(person => {
  const image = photos['../../../assets/cg/profile/Profile_' + person.id + '.webp'];
  if (!image) throw new Error('Missing portrait: ' + person.id);
  return { ...person, image };
});
export type Person = (typeof people)[number];
