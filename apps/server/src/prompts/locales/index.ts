import type { ProjectConfig, PromptBundle } from '@writing-studio/contract';
import { ZH_CN_PROMPT_BUNDLE } from './zh-CN.js';

export function promptBundleForLocale(
  localePreset: ProjectConfig['localePreset'],
): PromptBundle {
  // Only Chinese prompts exist today, so every preset uses them.
  return ZH_CN_PROMPT_BUNDLE;
}
