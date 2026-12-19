import { BaseEvent, Batch } from '@mparticle/event-models';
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

const pageRoktSessionIds = new WeakMap<IMParticleWebSDKInstance, string[]>();
const restoredEvents = new WeakSet<SDKEvent>();
const mixedBatches = new WeakMap<Batch, Dictionary<string>>();

/**
 * @internal The Rokt session IDs this SDK instance set on this page, newest
 * last. Only its setIntegrationAttribute adds to them, never a read from
 * storage, and a page load, its reset(), or re-initialization with a different
 * API key clears them.
 */
export function roktSessionIdsOf(
    mpInstance: IMParticleWebSDKInstance
): string[] {
    let ids = pageRoktSessionIds.get(mpInstance);
    if (!ids) {
        ids = [];
        pageRoktSessionIds.set(mpInstance, ids);
    }
    return ids;
}

/** @internal */
export function forgetRoktSessionIds(
    mpInstance: IMParticleWebSDKInstance
): void {
    pageRoktSessionIds.delete(mpInstance);
}

/** @internal */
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

function withRoktSessionId(
    integrationAttributes: IntegrationAttributes,
    roktSessionId?: string
): IntegrationAttributes {
    if (getRoktSessionId(integrationAttributes) === roktSessionId) {
        return integrationAttributes;
    }
    const copy = Object.assign({}, integrationAttributes);
    const rokt = Object.assign({}, copy[ROKT_MODULE_ID]);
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

/** @internal */
export function storedGlobalSettings<
    T extends { ia?: IntegrationAttributes }
>(
    mpInstance: IMParticleWebSDKInstance,
    gs: T
): T {
    if (!isRoktSessionIdMemoryOnly(mpInstance)) {
        return gs;
    }
    const stored: Dictionary = Object.assign({}, gs, {
        ia: withRoktSessionId(gs.ia),
    });
    delete stored.lsa;
    return stored as T;
}

/** @internal */
export function withoutStoredRoktSessionIds<T extends object>(
    mpInstance: IMParticleWebSDKInstance,
    items: T[],
    field: string
): T[] {
    return isRoktSessionIdMemoryOnly(mpInstance)
        ? items.map(item => {
              const copy = Object.assign({}, item);
              copy[field] = withRoktSessionId(item[field]);
              return copy;
          })
        : items;
}

/** @internal */
export function recordRoktSessionId(
    mpInstance: IMParticleWebSDKInstance,
    integrationId: number,
    attrs: Dictionary<string> | null
): void {
    if (integrationId !== ROKT_MODULE_ID) {
        return;
    }
    const roktSessionId = attrs && attrs[ROKT_SESSION_ID];
    if (!attrs || !Object.keys(attrs).length) {
        forgetRoktSessionIds(mpInstance);
    } else if (typeof roktSessionId === 'string') {
        const ids = roktSessionIdsOf(mpInstance);
        const index = ids.indexOf(roktSessionId);
        if (index > -1) {
            ids.splice(index, 1);
        }
        ids.push(roktSessionId);
    }
}

/** @internal */
export function withPageRoktSessionId(
    mpInstance: IMParticleWebSDKInstance,
    stored: IntegrationAttributes
): IntegrationAttributes {
    if (!isRoktSessionIdMemoryOnly(mpInstance)) {
        return stored;
    }
    const ids = roktSessionIdsOf(mpInstance);
    return withRoktSessionId(stored, ids[ids.length - 1]);
}

/** @internal */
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

function liveEventId(event: SDKEvent): string | undefined {
    return restoredEvents.has(event)
        ? undefined
        : getRoktSessionId(event[STORED_EVENTS]);
}

/** @internal */
export function markRestoredEvents(
    mpInstance: IMParticleWebSDKInstance,
    events: SDKEvent[]
): SDKEvent[] {
    if (!Array.isArray(events)) {
        return [];
    }
    const pageIds = roktSessionIdsOf(mpInstance);
    events.forEach(event => {
        if (
            isObject(event) &&
            pageIds.indexOf(getRoktSessionId(event[STORED_EVENTS])) === -1
        ) {
            restoredEvents.add(event);
        }
    });
    return events;
}

/** @internal */
export function markMixedBatch(batch: Batch, events: SDKEvent[]): void {
    const live = events.filter(Boolean);
    const first = live[0] && liveEventId(live[0]);
    if (live.some(event => liveEventId(event) !== first)) {
        const byMsg: Dictionary<string> = {};
        live.forEach(event => {
            const id = liveEventId(event);
            if (id !== undefined && event.SourceMessageId) {
                byMsg[event.SourceMessageId] = id;
            }
        });
        mixedBatches.set(batch, byMsg);
    }
}

/** @internal */
export function splitMixedBatch(
    mpInstance: IMParticleWebSDKInstance,
    batch: Batch
): Batch[] | null {
    if (!isRoktSessionIdMemoryOnly(mpInstance)) {
        return null;
    }
    const ia = batch[STORED_BATCHES];
    const batchId = getRoktSessionId(ia);
    if (batchId === undefined) {
        return null;
    }
    const pageIds = roktSessionIdsOf(mpInstance);
    const batchIdOnPage = pageIds.indexOf(batchId) !== -1;
    const byMsg = mixedBatches.get(batch);
    if (
        !byMsg ||
        (batch.modified && !batchIdOnPage) ||
        !batch.events ||
        !batch.events.length
    ) {
        if (!batchIdOnPage) {
            batch[STORED_BATCHES] = withRoktSessionId(ia);
        }
        return null;
    }
    const runs: Array<[string | undefined, BaseEvent[]]> = [];
    batch.events.forEach(event => {
        const msgId = event && event.data && event.data.source_message_id;
        const eventId = msgId && hasOwnProp(byMsg, msgId) ? byMsg[msgId] : undefined;
        const id = pageIds.indexOf(eventId) !== -1 ? eventId : undefined;
        const last = runs[runs.length - 1];
        if (last && last[0] === id) {
            last[1].push(event);
        } else {
            runs.push([id, [event]]);
        }
    });
    if (runs.length < 2) {
        batch[STORED_BATCHES] = withRoktSessionId(ia, runs[0][0]);
        return null;
    }
    return runs.map(run =>
        Object.assign({}, batch, {
            source_request_id: mpInstance._Helpers.generateUniqueId(),
            events: run[1],
            integration_attributes: withRoktSessionId(ia, run[0]),
        })
    );
}
