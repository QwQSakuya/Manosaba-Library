import { catalog } from '../features/theatre/scenes';

export function GET() {
  return Response.json(catalog);
}
