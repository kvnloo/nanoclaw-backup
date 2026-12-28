/**
 * hooks.json on the host: checked at install, never run. The runner reads the
 * same file again from the read-only plugin mount, with the same checker.
 */
import fs from 'fs';
import path from 'path';

import {
  HOOK_EVENTS,
  HOOKS_FILE,
  hooksSchemaFor,
  parsePluginHooks,
  quoteText,
  type PluginHooks,
} from '../plugin-hooks-config.js';
import { schemaUrl, type PluginSpec } from './manifest.js';

export function readPluginHooks(pluginDir: string, spec: PluginSpec): PluginHooks {
  const file = path.join(pluginDir, HOOKS_FILE);
  const schema = hooksSchemaFor(schemaUrl('plugin', spec.version));
  if (schema === null || !fs.existsSync(file)) return { handlers: {}, report: [] };

  let text: string;
  try {
    text = fs.readFileSync(file, 'utf-8');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { handlers: {}, report: [`${HOOKS_FILE}: cannot be read (${message}); no hooks will run`] };
  }
  const { handlers, report } = parsePluginHooks(text, schema);
  for (const [event, list] of Object.entries(handlers)) {
    for (const { command } of list) {
      if (!command.startsWith('./') || fs.existsSync(path.join(pluginDir, command))) continue;
      report.push(`${HOOKS_FILE}: ${event} hook ${command} is not in the plugin`);
    }
  }
  return { handlers, report };
}

/** One line per hook, for whoever installs or updates the plugin: when it runs, and what. */
export function describeHooks(handlers: PluginHooks['handlers']): string[] {
  return HOOK_EVENTS.flatMap((event) =>
    (handlers[event] ?? []).map(({ command, args }) => `${event}: ${[command, ...args].map(quote).join(' ')}`),
  );
}

/** Show where a word ends. */
function quote(word: string): string {
  return /^[\w./:=@%+,-]+$/.test(word) ? word : quoteText(word);
}
