import { Batch } from '@mparticle/event-models';
import { IMParticleWebSDKInstance } from './mp-instance';
import { SDKEvent } from './sdkRuntimeModels';
import { IntegrationAttributes } from './store';
import { Dictionary, hasOwnProp, isObject } from './utils';

// The Rokt kit keeps the Rokt session ID in its integration attributes.
const ROKT_MODULE_ID = 181;
const ROKT_SESSION_ID = 'roktSessionId';

/** @internal The integration attributes field of a stored event. */
export const STORED_EVENTS = 'IntegrationAttributes';

/** @internal The integration attributes field of a stored batch. */
export const STORED_BATCHES = 'integration_attributes';

// Each SDK instance's Rokt session IDs set on this page, newest last.
const pageRoktSessionIds = new WeakMap<IMParticleWebSDKInstance, string[]>();

/**
 * @internal The Rokt session IDs this SDK instance set on this page, newest
 * last. Only its setIntegrationAttribute adds to them, never a read from
 * storage, and a page load, its reset(), or re-initialization with a different
 * API key clears them.
 */
export function roktSessionIdsOf(
    mpInstance: IMParticleWebSDKInstance
): string[] {
    if (!pageRoktSessionIds.has(mpInstance)) {
        pageRoktSessionIds.set(mpInstance, []);
    }
    return pageRoktSessionIds.get(mpInstance);
}

/** @internal Forgets the Rokt session IDs this SDK instance set. */
export function forgetRoktSessionIds(
    mpInstance: IMParticleWebSDKInstance
): void {
    pageRoktSessionIds.delete(mpInstance);
}

/**
 * True while noRoktFunctional keeps the Rokt session ID in page memory: the
 * current page's event batches still carry it, but no copy the SDK stores on
 * the device does, and a stored one is not read back. Under noFunctional,
 * storage behaves exactly as it does without noRoktFunctional.
 */
export function isRoktSessionIdMemoryOnly(
    mpInstance: IMParticleWebSDKInstance
): boolean {
    const manager = mpInstance._CookieConsentManager;
    return (
        !!manager &&
        manager.getNoRoktFunctional() &&
        !manager.getNoFunctional()
    );
}

function getRoktSessionId(
    integrationAttributes: IntegrationAttributes
): string | undefined {
    const rokt =
        isObject(integrationAttributes) && integrationAttributes[ROKT_MODULE_ID];
    return isObject(rokt) && hasOwnProp(rokt, ROKT_SESSION_ID)
        ? rokt[ROKT_SESSION_ID]
        : undefined;
}

// A copy without the Rokt session ID, or the same object when it has none.
function withoutRoktSessionId(
    integrationAttributes: IntegrationAttributes
): IntegrationAttributes {
    return getRoktSessionId(integrationAttributes) === undefined
        ? integrationAttributes
        : withRoktSessionId(integrationAttributes);
}

// A copy with the Rokt session ID set, or removed when it is undefined.
function withRoktSessionId(
    integrationAttributes: IntegrationAttributes,
    roktSessionId?: string
): IntegrationAttributes {
    const copy = { ...integrationAttributes };
    const rokt = { ...copy[ROKT_MODULE_ID] };
    if (roktSessionId === undefined) {
        delete rokt[ROKT_SESSION_ID];
    } else {
        rokt[ROKT_SESSION_ID] = roktSessionId;
    }
    if (Object.keys(rokt).length) {
        copy[ROKT_MODULE_ID] = rokt;
    } else {
        delete copy[ROKT_MODULE_ID];
    }
    return copy;
}

/**
 * @internal Global settings for storage. While memory-only they leave out the
 * Rokt session ID and the Rokt kit's local session attributes (lsa).
 */
export function storedGlobalSettings<
    T extends { ia?: IntegrationAttributes }
>(
    mpInstance: IMParticleWebSDKInstance,
    gs: T
): T {
    if (!isRoktSessionIdMemoryOnly(mpInstance)) {
        return gs;
    }
    const stored: Dictionary = { ...gs, ia: withoutRoktSessionId(gs.ia) };
    delete stored.lsa;
    return stored as T;
}

/** @internal Copies of events or batches for storage, without a memory-only Rokt session ID. */
export function withoutStoredRoktSessionIds<T extends object>(
    mpInstance: IMParticleWebSDKInstance,
    items: T[],
    field: string
): T[] {
    return isRoktSessionIdMemoryOnly(mpInstance)
        ? items.map(item => ({
              ...item,
              [field]: withoutRoktSessionId(item[field]),
          }))
        : items;
}

/**
 * @internal Records a Rokt session ID the page sets on the Rokt module. Setting
 * the module to null or an empty map removes it and forgets them all.
 */
export function recordRoktSessionId(
    mpInstance: IMParticleWebSDKInstance,
    integrationId: number,
    attrs: Dictionary<string> | null
): void {
    if (integrationId === ROKT_MODULE_ID) {
        const roktSessionId = attrs && attrs[ROKT_SESSION_ID];
        if (!attrs || !Object.keys(attrs).length) {
            forgetRoktSessionIds(mpInstance);
        } else if (typeof roktSessionId === 'string') {
            const ids = roktSessionIdsOf(mpInstance);
            // Each ID once, the newest last.
            const index = ids.indexOf(roktSessionId);
            if (index > -1) {
                ids.splice(index, 1);
            }
            ids.push(roktSessionId);
        }
    }
}

/**
 * @internal Integration attributes read from storage into the Store. While
 * memory-only, a stored Rokt session ID is dropped, and the newest one this
 * page set stays on the Store.
 */
export function withPageRoktSessionId(
    mpInstance: IMParticleWebSDKInstance,
    stored: IntegrationAttributes
): IntegrationAttributes {
    return isRoktSessionIdMemoryOnly(mpInstance)
        ? withRoktSessionId(stored, roktSessionIdsOf(mpInstance).slice(-1)[0])
        : stored;
}

/**
 * @internal What createNewBatches groups events into one batch by. While
 * memory-only it adds each event's own Rokt session ID, so a batch, which takes
 * its last event's integration attributes, never mixes Rokt session IDs.
 */
export function batchSessionKey(
    mpInstance: IMParticleWebSDKInstance,
    event: SDKEvent
): string {
    return isRoktSessionIdMemoryOnly(mpInstance)
        ? JSON.stringify([
              event.SessionId,
              getRoktSessionId(event[STORED_EVENTS]),
          ])
        : event.SessionId;
}

/**
 * @internal Just before a batch is sent: while memory-only, it keeps its Rokt
 * session ID only if this SDK instance set that ID on this page.
 */
export function keepPageRoktSessionId(
    mpInstance: IMParticleWebSDKInstance,
    batch: Batch
): void {
    if (
        isRoktSessionIdMemoryOnly(mpInstance) &&
        roktSessionIdsOf(mpInstance).indexOf(
            getRoktSessionId(batch[STORED_BATCHES])
        ) === -1
    ) {
        batch[STORED_BATCHES] = withoutRoktSessionId(batch[STORED_BATCHES]);
    }
}
