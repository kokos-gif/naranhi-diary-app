// 아직 SDK 수신 계약이 고정되지 않은 시안에서도 명시적으로 불확실한 값은 사용하지 않는다.
const UNKNOWN = new Set(['unknown', 'stale', 'unsupported', 'none', 'missing', 'unavailable', 'invalid']);
const unknownValue = v => v === null || (typeof v === 'string' && UNKNOWN.has(v.toLowerCase()));
export const unknownQuality = o => !!o && (o.supported === false || o.available === false || o.valid === false || o.stale === true
  || ['q', 'quality', 'status'].some(k => Object.hasOwn(o, k) && (unknownValue(o[k]) || unknownValue(o[k]?.state) || unknownValue(o[k]?.status))));
export const signalKnown = e => !unknownQuality(e) && !['value', 'level'].some(k => Object.hasOwn(e, k) && (unknownValue(e[k]) || e[k] === false || (typeof e[k] === 'number' && !Number.isFinite(e[k]))));
export const capabilityKnown = (log, keys) => keys.every(k => !Object.hasOwn(log.capabilities ?? {}, k) || (log.capabilities[k] !== false && !unknownValue(log.capabilities[k]) && !unknownQuality(log.capabilities[k])));
