import type {InterfaceTemplateId} from '../selection';
import {renderDefaultLyricsRecheckControl} from '../default/LyricsRecheckControlView';
export const lyricsRecheckControlViews:Record<InterfaceTemplateId,typeof renderDefaultLyricsRecheckControl>={default:renderDefaultLyricsRecheckControl,tablet:renderDefaultLyricsRecheckControl,liquid:renderDefaultLyricsRecheckControl};
