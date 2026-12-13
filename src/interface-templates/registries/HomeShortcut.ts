import type {InterfaceTemplateId} from '../selection';
import {renderDefaultHomeShortcutPrompt} from '../default/HomeShortcutView';
import {renderDefaultProfileHomeShortcut} from '../default/HomeShortcutView';
export const homeShortcutPromptViews:Record<InterfaceTemplateId,typeof renderDefaultHomeShortcutPrompt>={default:renderDefaultHomeShortcutPrompt,tablet:renderDefaultHomeShortcutPrompt,liquid:renderDefaultHomeShortcutPrompt};
export const profileHomeShortcutViews:Record<InterfaceTemplateId,typeof renderDefaultProfileHomeShortcut>={default:renderDefaultProfileHomeShortcut,tablet:renderDefaultProfileHomeShortcut,liquid:renderDefaultProfileHomeShortcut};
