import { compileStory } from '../../../scripts/story.mjs';

export function getStaticPaths() {
  return [...compileStory()].map(([key, body]) => ({ params: { key }, props: { body } }));
}

export function GET({ props }) {
  return Response.json(props.body);
}
