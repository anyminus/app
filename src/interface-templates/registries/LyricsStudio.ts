import type {InterfaceTemplateId} from '../selection';
import {renderDefaultLyricsStudio} from '../default/LyricsStudioView';
export const lyricsStudioViews:Record<InterfaceTemplateId,typeof renderDefaultLyricsStudio>={default:renderDefaultLyricsStudio,tablet:renderDefaultLyricsStudio,liquid:renderDefaultLyricsStudio};
