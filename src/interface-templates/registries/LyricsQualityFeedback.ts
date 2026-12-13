import type {InterfaceTemplateId} from '../selection';
import {renderDefaultLyricsQualityFeedback} from '../default/LyricsQualityFeedbackView';
export const lyricsQualityFeedbackViews:Record<InterfaceTemplateId,typeof renderDefaultLyricsQualityFeedback>={default:renderDefaultLyricsQualityFeedback,tablet:renderDefaultLyricsQualityFeedback,liquid:renderDefaultLyricsQualityFeedback};
