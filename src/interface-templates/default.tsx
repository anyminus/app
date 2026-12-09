import type {ComponentPropsWithRef} from 'react';
import type {InterfaceTemplateId} from './selection';

// Keep one stable host and DOM ref across template changes; view renderers own layout.
// The audio element and controller must not be remounted by a different root component.
export function InterfaceTemplateRoot({templateId,...props}:ComponentPropsWithRef<'div'>&{templateId:InterfaceTemplateId}){
 return <div {...props} data-am-host="true" data-interface-template={templateId}/>;
}
