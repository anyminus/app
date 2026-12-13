import type {InterfaceTemplateId} from '../selection';
import {renderDefaultKaraokeFeedback} from '../default/KaraokeFeedbackView';
export const karaokeFeedbackViews:Record<InterfaceTemplateId,typeof renderDefaultKaraokeFeedback>={default:renderDefaultKaraokeFeedback,tablet:renderDefaultKaraokeFeedback,liquid:renderDefaultKaraokeFeedback};
