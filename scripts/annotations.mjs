import { isDeepStrictEqual } from 'node:util';

function object(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError('Expected an object at ' + path);
  }
  return value;
}

// Keep native records in place, including tagger-only fields, instead of rebuilding
// them from the much smaller public trialChoices format.
export function readAnnotations(input, origin) {
  const source = structuredClone(object(input, origin));
  const records = new Map();
  const conflicts = [];
  function add(id, value, path) {
    if (typeof id !== 'string' || !id.trim()) throw new Error('Missing choice ID at ' + path);
    object(value, path);
    const previous = records.get(id);
    if (previous) {
      conflicts.push({ id, first: previous.path, second: path,
        fields: [...new Set([...Object.keys(previous.value), ...Object.keys(value)])]
          .filter(k => !isDeepStrictEqual(previous.value[k], value[k])) });
    } else records.set(id, { value, path });
  }
  function collect(items, path) {
    for (const [key, value] of Object.entries(object(items, path))) add(key, value, path + '/' + key);
  }
  let format;
  if (Object.hasOwn(source, 'entries')) {
    format = 'backup';
    if (source.version != null && source.version !== 1) throw new Error('Unsupported tagger backup version');
    for (const [file, entry] of Object.entries(object(source.entries, origin))) {
      collect(entry?.annotations, origin + '/entries/' + file + '/annotations');
    }
  } else if (Object.hasOwn(source, 'annotations')) {
    format = 'single';
    collect(source.annotations, origin + '/annotations');
  } else if (Object.hasOwn(source, 'trialChoices')) {
    format = 'merged';
    collect(source.trialChoices, origin + '/trialChoices');
  } else if (Array.isArray(source.choices)) {
    format = 'fragment';
    source.choices.forEach((item, i) => add(item?.choiceId, item, origin + '/choices/' + i));
  } else throw new Error('Unknown annotation format: ' + origin);
  return { schemaVersion: 2, format, source, records, conflicts };
}

export function exportOriginal(document, format = document.format) {
  if (format !== document.format) {
    throw new Error('Lossy conversion blocked: ' + document.format + ' to ' + format +
      ' could discard source metadata, dialogue links or branch fields. Export in the original format.');
  }
  return structuredClone(document.source);
}
