import type {InterfaceTemplateId} from '../selection';
import {DefaultPracticeCard} from '../default/PracticeCardView';
export const practiceCardViews:Record<InterfaceTemplateId,typeof DefaultPracticeCard>={default:DefaultPracticeCard,tablet:DefaultPracticeCard,liquid:DefaultPracticeCard};
