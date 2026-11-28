# Recording audio preferences

Main and experimental player share account settings through GET/POST /v1/profile/recording-audio (Telegram token only). Local guest preferences remain separate. Per-account cache and pending partial writes use Telegram subject only as local cache namespace; server identity is verified independently. Debounced patches preserve unsupported experimental fields. Offline settings are retried on reconnect/reopen. New profiles: music 70%, voice 100%, boost +3 dB, echo/reverb 0, auto compensation (150 ms normal/300 ms CarPlay fallback), monitoring boost off. Experimental: Smart Vocal enabled +2 dB, Smart Latency off, standard Hi-Fi, Mastering off, vocal monitor 25%; saved preference requires explicit headphone activation each take. Existing settings are not reset. Main uses legacy gain law and preview uses adaptive vocal feedback; these are starting settings rather than a guaranteed perceptual mix. No recordings stored.


Version coverage: production 0.6.1 / experimental 0.6.2. API migration 0020–0021; database merge and owner isolation verified with rollback test. Live deployment and device acceptance must be recorded separately.

## Production promotion 0.6.19
Both channels now use the same recording DSP and controls. Prior main/preview gain-law distinction above is historical. Preserve existing account/guest settings, including music level (no reset). The existing keys named prototype are retained for backward compatibility with previously saved data. No automatic microphone monitoring on subsequent takes; actual hardware and mastering support remain device-dependent.
