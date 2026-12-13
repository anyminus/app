import type {InterfaceTemplateId} from '../selection';
import {renderDefaultLyricsProposalHistory} from '../default/LyricsProposalHistoryView';
export const lyricsProposalHistoryViews:Record<InterfaceTemplateId,typeof renderDefaultLyricsProposalHistory>={default:renderDefaultLyricsProposalHistory,tablet:renderDefaultLyricsProposalHistory,liquid:renderDefaultLyricsProposalHistory};
