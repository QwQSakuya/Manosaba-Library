import { bindCues, cueSheets } from './trial-cues.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { readAnnotations } from './annotations.mjs';
import { soundLookup, performanceFor } from './performance.mjs';

// Astro bundles these modules into dist/.prerender. npm runs from the project root.
const data = name => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'));
const identity = { schemaVersion: 2, work: 'manosaba' };

export function loadSources() {
  const images=data('gallery-manifest').items;
  return {
    acts: ['act01', 'act02'].map(id => ({
      id, story: data(id), annotations: data('annotations.' + id),
    })),
    cues: existsSync('data/trial-cues.v2.json') ? data('trial-cues.v2') : undefined,
    debate: data('debate-layout'),
    routes: data('trial-routes'),
    media: data('story-media'), ja: data('story-ja'),
    assets: {
      voices: new Map(data('voice-full').voice.map(v => [v.id, v])),
      voiceMap: data('voice-map'), sounds: soundLookup(data('audio-manifest'), data('bgm-full')),
      images: new Set(images.map(item => item.id)),
      sceneIds: new Set(images.filter(item=>['stills','background','kari','ending'].includes(item.category)
        && !item.id.startsWith('sactx-')).map(item=>item.id)),
    },
  };
}

function keyed(items, key, origin) {
  const map = new Map();
  for (const item of items) {
    const id = item[key];
    if (!id || map.has(id)) throw new Error('Missing or duplicate ' + key + ' in ' + origin + ': ' + id);
    map.set(id, item);
  }
  return map;
}

function chapterOf(node, nodes) {
  const visited = new Set();
  while (node?.parentId) {
    if (visited.has(node.id)) throw new Error('Parent cycle at ' + node.id);
    visited.add(node.id);
    node = nodes.get(node.parentId);
  }
  if (!node) return 'unplaced';
  return node.id.match(/^A\d+C(\d+)/)?.[1].padStart(2, '0') ?? 'common';
}

// Act 2 chapter 6 returns to scripts whose filenames still say chapter 5.
// Use the same parent tree as the reader when ordering and unlocking CG.
export function theatreChapters() {
  const result = new Map();
  let completed = 0;
  for (const name of ['act01', 'act02']) {
    const nodes = keyed(data(name).nodes, 'id', name);
    const roots = [...nodes.values()].filter(n => n.type === 'chapter' && /^A\d+C\d+$/.test(n.id));
    for (const node of nodes.values()) {
      const chapter = Number(chapterOf(node, nodes));
      if (!Number.isInteger(chapter) || node.type === 'bd') continue;
      const stage = node.parentId?.endsWith('TrialAfter') ? 2 : node.parentId?.endsWith('Trial') ? 1 : 0;
      result.set(node.id, { progress: completed + chapter, stage });
    }
    completed += roots.length;
  }
  return result;
}

// These paths use the tagger's mixed witness/evidence child array indices.
function branchRefs(local, records) {
  const valid = new Set(local);
  function walk(key, children, type) {
    children?.forEach((item, i) => {
      const path = key + '__' + (type ?? (item.kind === 'witness' ? 'wit' : 'ev')) + '_' + i;
      valid.add(path);
      walk(path, item.childBranches);
    });
  }
  for (const choice of local) {
    const a = records.get(choice)?.value;
    walk(choice, a?.evidenceBranches, 'ev');
    walk(choice, a?.witnessBranches, 'wit');
  }
  return valid;
}

function checkAnnotation(id, value, owner, labels, choices, report) {
  function checkBranch(branch, path) {
    const range = branch.resultRange;
    if (range != null) {
      const [from, to] = Array.isArray(range) ? range : [];
      if (range.length !== 2 || !labels.has(from) || !labels.has(to)) {
        report('missing-range', { id, path, range });
      } else if (labels.get(from) > labels.get(to)) report('reversed-range', { id, path, range });
    }
    for (const field of ['evidenceBranches', 'witnessBranches', 'childBranches']) {
      (branch[field] ?? []).forEach((child, i) => checkBranch(child, path + '/' + field + '/' + i));
    }
  }
  checkBranch(value, '');
  for (const target of [value.parentChoice, value.requiresChoice, ...(value.siblingChoiceIds ?? [])]) {
    if (target && !choices.has(target)) report('missing-choice', { id, target });
  }
  if (value.note) report('manual-note', { id, note: value.note });
  if (owner === 'trial' && value.isCorrect == null) report('unclassified', { id });
}

export function compileStory(sources = loadSources()) {
  const packs = new Map();
  const sheets=cueSheets(sources.cues,identity.work);
  const issues = [];
  const totals = { nodes: 0, lines: 0, annotations: 0, trial: 0, daily: 0, dailyNodes: 0,
    dailyOptions: 0, voiceMap: 0, voiceExtra: 0, commands: 0 };
  const index = { ...identity, acts: [] };
  const allActs = keyed(sources.acts, 'id', 'story');
  for (const [act, { story, annotations }] of allActs) {
    if (!/^[a-z0-9_-]+$/i.test(act)) throw new Error('Invalid act ID ' + act);
    const nodes = keyed(story.nodes, 'id', act);
    const source = readAnnotations(annotations, 'annotations.' + act);
    if (source.conflicts.length) throw new Error(JSON.stringify(source.conflicts));
    const used = new Set();
    const graph = { id: act, meta: story.meta, nodes: [], edges: [], chapters: [], auxiliary: [] };
    index.acts.push(graph);
    for (const node of nodes.values()) {
      const { id, parentId, nextId, type, dialogue = [], choices = [], trialChoices = [] } = node;
      const report = (kind, fields) => issues.push({ kind, act, node: id, ...fields });
      const chapter = chapterOf(node, nodes);
      const key = act + '/' + chapter;
      if (!packs.has(key)) {
        const common = { ...identity, act, chapter };
        graph.chapters.push(chapter);
        packs.set(key, { ...common, nodes: [], annotations: {}, objections: {} });
        packs.set(key + '.ja', { ...common, locale: 'ja', scripts: {} });
        packs.set(key + '.media', { ...common, scripts: {} });
      }
      const pack = packs.get(key);
      pack.nodes.push(node);
      totals.nodes++;
      totals.lines += dialogue.length;
      graph.nodes.push({ id, chapter, parentId, nextId, type, route: node.route, title: node.title,
        lines: dialogue.length, choices: choices.length, trialChoices: trialChoices.length });
      function edge(kind, target, extra = {}) {
        if (!nodes.has(target)) report('missing-target', { target, edge: kind });
        else graph.edges.push({ from: id, to: target, kind, ...extra });
      }
      if (parentId) edge('parent', parentId);
      if (nextId) edge('next', nextId);
      if (type === 'chapter') continue;
      const lines = keyed(dialogue, 'label', act + '/' + id);
      const labels = new Map([...lines.keys()].map((label, i) => [label, i]));
      const locale = sources.ja[id];
      if (!locale || dialogue.some(line => !locale.labels[line.label])) throw new Error('Missing Japanese text in ' + id);
      packs.get(key + '.ja').scripts[id] = locale.labels;
      const perf = performanceFor(node, sources.media[id], sources.assets, report);
      if(sources.debate?.[id])perf.debate=sources.debate[id];
      if(sources.routes?.[id])perf.routes=sources.routes[id];
      if(sheets.has(id)) {
        perf.cues=bindCues(sheets.get(id),node,sources.assets);
        sheets.delete(id);
      }
      packs.get(key + '.media').scripts[id] = perf;
      for (const voice of Object.values(perf.voices)) {
        if (voice.source === 'voice-map') totals.voiceMap++;
        else totals.voiceExtra++;
      }
      totals.commands += perf.events.length;
      const local = new Set(trialChoices.map(c => c.id));
      const validRefs = branchRefs(local, source.records);
      function bind(choice, owner) {
        const record = source.records.get(choice);
        if (!record) {
          if (owner === 'trial' && choice !== 'Common_Return') report('unannotated', { id: choice });
          return;
        }
        if (used.has(choice)) throw new Error('Ambiguous annotation ' + choice + ' in ' + act);
        used.add(choice);
        pack.annotations[choice] = record.value;
        totals[owner]++;
        checkAnnotation(choice, record.value, owner, labels, validRefs, report);
      }
      for (const choice of trialChoices) bind(choice.id, 'trial');
      for (const line of dialogue) {
        for (const link of line.objectionLinks ?? []) {
          const matches = [...local].filter(key => source.records.get(key)?.value.optionId === link.id);
          const targets = matches.length ? matches : local.has(link.choiceId) ? [link.choiceId] : [];
          if (!targets.length) report('unlinked-objection', { label: line.label, link });
          if (matches.length && !matches.includes(link.choiceId)) {
            report('remapped-objection', { label: line.label, original: link.choiceId, targets });
          }
          (pack.objections[id] ??= []).push({ label: line.label, optionId: link.id, targets });
        }
      }
      if (choices.length) totals.dailyNodes++;
      choices.forEach((choice, i) => {
        const choiceId = locale.choiceLabels[i];
        const cue = perf.events.find(e => e.op === 'AddChoice' && e.ref === choiceId);
        if (!cue) report('missing-prompt', { choiceId });
        const target = choice.leadsTo === 'continue' ? nextId : choice.leadsTo;
        const jump = cue && perf.events[cue.order + 1];
        if (jump?.op === 'GotoModified' && jump.ref?.startsWith('Act')) {
          const actual = jump.ref.split('/').at(-1).replace(/^Act(\d+)_Chapter(\d+)_/, '$1$2');
          if (actual !== target) report('choice-target-mismatch', { choiceId, actual, target });
        }
        edge('choice', target, { choiceId, option: i, bad: choice.isBadEnd, cursor: cue?.cursor ?? null });
        bind(choiceId, 'daily');
        totals.dailyOptions++;
      });
      // Script exits are separate from legacy nextId: conditional branches and
      // subroutines must not be followed as unconditional main-story links.
      const jumps = new Set();
      for (const e of perf.events) {
        if (e.op !== 'GotoModified' || !e.ref?.startsWith('Act')) continue;
        const dest = e.ref.split('/').at(-1).replace(/^Act(\d+)_Chapter(\d+)_/, '$1$2');
        if (jumps.has(dest)) continue;
        jumps.add(dest);
        if (nodes.has(dest)) edge('script', dest, { order: e.order });
        else if (sources.media[dest]?.auxiliary) {
          graph.edges.push({ from: id, to: dest, kind: 'auxiliary', order: e.order });
        } else {
          const other = sources.acts.find(a => a.story.nodes.some(n => n.id === dest));
          if (other) graph.edges.push({ from: id, to: dest, act: other.id, kind: 'cross-act', order: e.order });
          else report('external-script', { target: dest, line: e.line });
        }
      }
      if (!nextId && !jumps.size && type !== 'bd' && !perf.events.some(e => e.op === 'ReturnToTitle')) {
        report('review-exit', {});
      }
    }
    for (const [id, script] of Object.entries(sources.media)) {
      if (!script.auxiliary || !id.startsWith(act.slice(3))) continue;
      const chapter = id.slice(2, 4);
      const perf = performanceFor({ id, dialogue: [] }, script, sources.assets,
        (kind, fields) => issues.push({ kind, act, node: id, ...fields }));
      graph.auxiliary.push({ id, chapter });
      packs.get(act + '/' + chapter + '.media').scripts[id] = perf;
      totals.commands += perf.events.length;
      for (const event of perf.events) {
        if (event.op !== 'GotoModified' || !event.ref?.startsWith('Act')) continue;
        const to = event.ref.split('/').at(-1).replace(/^Act(\d+)_Chapter(\d+)_/, '$1$2');
        if (!nodes.has(to)) issues.push({ kind: 'external-script', act, node: id, target: to });
        else graph.edges.push({ from: id, to, kind: 'auxiliary', order: event.order });
      }
    }
    totals.annotations += source.records.size;
    const unbound = {};
    for (const [choice, record] of source.records) {
      if (!used.has(choice)) {
        unbound[choice] = record.value;
        issues.push({ kind: 'unbound-annotation', act, id: choice });
      }
    }
    const { trialChoices, ...metadata } = annotations;
    graph.annotationSource = { ...metadata, unbound };
    const linked = new Set(graph.edges.flatMap(edge => [edge.from, edge.to]));
    for (const node of graph.nodes) {
      if (!linked.has(node.id)) issues.push({ kind: 'isolated-node', act, node: node.id });
    }
  }
  if(sheets.size)throw Error('Unknown cue sheets: '+[...sheets.keys()].join(', '));
  const counts = {};
  for (const issue of issues) counts[issue.kind] = (counts[issue.kind] ?? 0) + 1;
  packs.set('index', index);
  packs.set('audit', { ...identity, totals, counts, issues });
  return packs;
}
