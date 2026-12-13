import type {InterfaceTemplateId} from '../selection';
import {renderDefaultProfileIdentityEditor} from '../default/ProfileIdentityEditorView';
export const profileIdentityEditorViews:Record<InterfaceTemplateId,typeof renderDefaultProfileIdentityEditor>={default:renderDefaultProfileIdentityEditor,tablet:renderDefaultProfileIdentityEditor,liquid:renderDefaultProfileIdentityEditor};
