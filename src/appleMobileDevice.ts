// Explicit mobile identifiers take precedence; iPadOS desktop Safari commonly
// presents a Mac platform with multiple touch points. This is a device hint,
// not evidence of media capabilities; feature checks remain authoritative.
export type AppleMobileDevice='iPhone'|'iPad'|'iPod';
export function appleMobileDevice(device:Pick<Navigator,'platform'|'userAgent'|'maxTouchPoints'>=navigator):AppleMobileDevice|null{
 const identity=device.platform+' '+device.userAgent;
 if(/\biPad\b/i.test(identity))return 'iPad';
 if(/\biPhone\b/i.test(identity))return 'iPhone';
 if(/\biPod\b/i.test(identity))return 'iPod';
 return /Mac/i.test(device.platform)&&device.maxTouchPoints>1?'iPad':null;
}
