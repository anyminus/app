import type {ComponentPropsWithRef} from 'react';

// The baseline preserves the existing DOM, CSS tokens, routes and presentation.
// Keep the application state and media pipeline outside the template shell.
export function DefaultInterfaceTemplate(props:ComponentPropsWithRef<'div'>){
 return <div {...props} data-interface-template="default"/>;
}
