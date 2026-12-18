import { createHash } from 'node:crypto';

// Preserve raw aliases alongside resolved assets. A missing ID never selects a
// different soundtrack variant. A play command can have separate loop / intro clips.
export function soundLookup(manifest, music) {
  const aliases = new Map();
  function add(key, item) {
    if (aliases.has(key) && aliases.get(key).id !== item.id) throw new Error('Conflicting audio alias ' + key);
    aliases.set(key, item);
  }
  const extra = music.bgm.filter(x => !manifest.bgm.some(b => b.id === x.id));
  for (const item of [...manifest.bgm, ...manifest.sfx, ...extra]) {
    const { id } = item;
    add(id, item);
    const music = id.match(/^(Bgm|Ambient|Song)_(\d+)_(\d+)(?:_(Intro|Loop))?/);
    const fx = id.match(/^Sfx_(Common|Scenario)_(\d+)\b/);
    if (music) {
      const [, type, n, variant, part] = music;
      const base = type === 'Song' ? 'Song_' + +n :
        (type === 'Ambient' ? 'Ambi' : 'Bgm') + '_' + +n + '_' + +variant;
      if (part) add(base + '_' + part, item);
      if (part !== 'Intro') add(base, item);
    } else if (fx) add((fx[1] === 'Common' ? 'Sfx_Common_' : 'Sfx_') + +fx[2], item);
  }
  return aliases;
}

export function performanceFor(node, script, assets, warn) {
  if (!script) throw new Error('Missing media script ' + node.id);
  const labels = node.dialogue.map(d => d.label);
  if (createHash('sha256').update(labels.join('\n')).digest('hex') !== script.labelHash) {
    throw new Error('Stale command positions for ' + node.id + '. Rebuild the media index.');
  }
  const prints = script.prints ?? labels;
  const unique = [...new Set(prints)];
  if (unique.length !== labels.length || unique.some((label, i) => label !== labels[i])) {
    throw new Error('Print sequence mismatch in ' + node.id);
  }
  const voices = {};
  for (const label of labels) {
    const path = assets.voices.get(label)?.path;
    const folder = assets.voiceMap[label];
    if (folder && path !== 'Assets/#WitchTrials/Audio/Voice/' + folder + '/' + label + '.ogg') {
      throw new Error('Voice manifest mismatch: ' + label);
    }
    if (path) voices[label] = { path, source: folder ? 'voice-map' : 'voice-full' };
  }
  const events = script.commands.map(([line, cursor, op, ref], order) => {
    if (cursor < 0 || cursor > prints.length) throw new Error('Invalid cursor for ' + node.id);
    const event = { order, line, cursor, after: prints[cursor - 1] ?? null, before: prints[cursor] ?? null, op, ref };
    if (['Still', 'Background', 'Trick'].includes(op)) {
      event.channel = op.toLowerCase();
      if (!ref || (!assets.images.has(ref) && !/^(black|white|Transparent|#[a-fA-F0-9]{6})$/.test(ref))) {
        warn('unresolved-image', { line, ref });
      }
    } else if (['PlayBgm','PlaySfxModified','StopSfx','StopBgm'].includes(op)) {
      event.channel = op.includes('Bgm') ? 'music' : 'sfx';
      if (ref?.[0]?.startsWith('Ambi_')) event.channel = 'ambient';
      event.files = (ref ?? []).map(alias => {
        const item = assets.sounds.get(alias);
        if (!item) warn('unresolved-audio', { line, alias });
        return item?.file ? 'web/assets/audio/' + item.file : item?.path ?? null;
      });
      if (op.startsWith('Play') && !ref) warn('unresolved-audio', { line, op });
    } else if (op === 'PlayVoice') {
      event.channel = 'voice';
      event.path = assets.voices.get(ref)?.path ?? null;
      if (!event.path) warn('unresolved-voice', { line, ref });
    } else if (op === 'UnmatchedPrint') warn('unmatched-print', { line, ref });
    else if (op === 'ModifyLayer' && !ref) warn('unresolved-layer', { line });
    else if (op === 'BeginIf' && !ref) warn('unresolved-condition', { line });
    return event;
  });
  return { prints, events, voices };
}
