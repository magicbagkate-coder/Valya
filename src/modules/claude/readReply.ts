import type Anthropic from '@anthropic-ai/sdk';
import type { ChatReply } from './chatReply';

import { readAdRow } from '@/modules/ads';
import { readCancelId, readReminder } from '@/modules/reminder';
import { cleanLabels } from '@/modules/report';
import { AD_TOOL } from './adTool';
import { ANALYZE_TOOL } from './analysisTool';
import { LABEL_TOOL } from './labelTool';
import { readAnalyzeRequest } from './readAnalyzeRequest';
import { ONEC_TOOL } from './onecTool';
import { readOnecRequest } from './readOnecRequest';
import { CANCEL_TOOL, REMINDER_TOOL } from './reminderTool';

function toolInputs(content: Anthropic.Messages.ContentBlock[], toolName: string): unknown[] {
  return content.flatMap((block) => (block.type === 'tool_use' && block.name === toolName ? [block.input] : []));
}

/** Takes the text, the saved labels, and the reminder requests out of the answer of Claude. */
export function readReply(content: Anthropic.Messages.ContentBlock[], now: number): ChatReply {
  const text = content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('')
    .trim();
  const labels = toolInputs(content, LABEL_TOOL.name).map((input) => cleanLabels(input));
  const calls = toolInputs(content, REMINDER_TOOL.name).map((input) => readReminder(input, now));
  const reminders = calls.flatMap((call) => (call ? [call] : []));
  const cancels = toolInputs(content, CANCEL_TOOL.name).flatMap((input) => {
    const id = readCancelId(input);
    return id === undefined ? [] : [id];
  });
  const asked = toolInputs(content, ANALYZE_TOOL.name);
  const analyze = asked.length > 0 ? readAnalyzeRequest(asked[0]) : undefined;
  const adCalls = toolInputs(content, AD_TOOL.name).map((input) => readAdRow(input));
  const ads = adCalls.flatMap((call) => (call ? [call] : []));
  const update = toolInputs(content, ONEC_TOOL.name).map((input) => readOnecRequest(input))[0];
  const base = { text, labels: Object.assign({}, ...labels), reminders, cancels, skipped: calls.length - reminders.length };
  return { ...base, analyze, report: '', ads, adsSkipped: adCalls.length - ads.length, update };
}
