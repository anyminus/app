import type {InterfaceTemplateId} from '../selection';
import {renderDefaultApp} from '../default/AppView';
export const appViews:Record<InterfaceTemplateId,typeof renderDefaultApp>={default:renderDefaultApp,tablet:renderDefaultApp,liquid:renderDefaultApp};
