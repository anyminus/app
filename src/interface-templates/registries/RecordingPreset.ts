import type {InterfaceTemplateId} from '../selection';
import {renderDefaultRecordingPresetShare} from '../default/RecordingPresetShareView';
import {renderDefaultRecordingPresetImport} from '../default/RecordingPresetImportView';
export const recordingPresetShareViews:Record<InterfaceTemplateId,typeof renderDefaultRecordingPresetShare>={default:renderDefaultRecordingPresetShare,tablet:renderDefaultRecordingPresetShare,liquid:renderDefaultRecordingPresetShare};
export const recordingPresetImportViews:Record<InterfaceTemplateId,typeof renderDefaultRecordingPresetImport>={default:renderDefaultRecordingPresetImport,tablet:renderDefaultRecordingPresetImport,liquid:renderDefaultRecordingPresetImport};
