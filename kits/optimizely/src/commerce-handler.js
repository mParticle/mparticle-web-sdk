var optimizelyWebXEvents = require('./optimizely-x-defined-events');
var helpers = require('./helpers');

function CommerceHandler(common) {
    this.common = common || {};
}

function trackExpandedFullStackCommerce(
    fullStackClient,
    fullStackEvents,
    event,
    expandedEcommerceEvents,
    fullStackUserId,
    fullStackUserAttributes
) {
    if (!fullStackClient || !fullStackUserId) {
        return;
    }

    var customEventName =
        event.CustomFlags && event.CustomFlags['OptimizelyFullStack.EventName'];

    expandedEcommerceEvents.forEach(function(expandedEvent) {
        if (
            helpers.hasOwn(fullStackEvents, expandedEvent.EventName) ||
            (customEventName &&
                helpers.hasOwn(fullStackEvents, customEventName))
        ) {
            var eventKey = expandedEvent.EventName,
                userAttributes = helpers.cloneAttributes(
                    fullStackUserAttributes
                ),
                eventTags = expandedEvent.EventAttributes || {};

            if (
                event.EventCategory ===
                    mParticle.CommerceEventType.ProductPurchase ||
                event.EventCategory ===
                    mParticle.CommerceEventType.ProductRefund
            ) {
                if (expandedEvent.EventName.indexOf('Total') > -1) {
                    if (customEventName) {
                        eventKey = customEventName;
                    } else {
                        eventKey = expandedEvent.EventName;
                    }

                    // Overall purchase event
                    if (
                        expandedEvent.EventAttributes &&
                        expandedEvent.EventAttributes['Total Amount']
                    ) {
                        eventTags.revenue =
                            expandedEvent.EventAttributes['Total Amount'] * 100;
                    }
                    // other individual product events should not have revenue tags
                    // which are added via the expandCommerceEvent method above
                } else {
                    if (customEventName) {
                        eventKey = customEventName;
                    }
                    if (eventTags.revenue) {
                        delete eventTags.revenue;
                    }
                }
            } else {
                eventKey = expandedEvent.EventName;
                if (customEventName) {
                    eventKey = customEventName;
                }
            }
            fullStackClient.track(
                eventKey,
                fullStackUserId,
                userAttributes,
                eventTags
            );
        }
    });
}

CommerceHandler.prototype.logCommerceEvent = function(event) {
    var self = this;
    var fullStackDisabled = helpers.isForwardingDisabled(self.common);
    var fullStackClient =
        self.common.useFullStack && !fullStackDisabled
            ? self.common.fullStackClient
            : null;
    var isBufferingFullStack = Boolean(
        self.common.useFullStack &&
            !fullStackDisabled &&
            !fullStackClient &&
            self.common.fullStackInitializing &&
            self.common.pendingFullStackEvents
    );
    // Expansion can repopulate identities and attributes from mutable user state;
    // capture both from the original filtered event before expanding.
    var fullStackUserId =
        fullStackClient || isBufferingFullStack
            ? helpers.getUserId(self.common.userIdField, event)
            : null;
    var fullStackUserAttributes = fullStackUserId
        ? helpers.getUserAttributes(event)
        : null;

    var expandedEcommerceEvents = mParticle.eCommerce.expandCommerceEvent(
        event
    );
    if (!expandedEcommerceEvents) {
        return;
    }

    if (isBufferingFullStack) {
        if (
            fullStackUserId &&
            self.common.pendingFullStackEvents.length < 100
        ) {
            self.common.pendingFullStackEvents.push(function() {
                if (helpers.isForwardingDisabled(self.common)) {
                    return;
                }
                trackExpandedFullStackCommerce(
                    self.common.fullStackClient,
                    self.common.fullStackEvents || {},
                    event,
                    expandedEcommerceEvents,
                    fullStackUserId,
                    fullStackUserAttributes
                );
            });
        }
        return;
    }

    expandedEcommerceEvents.forEach(function(expandedEvent) {
        if (
            !self.common.useFullStack &&
            optimizelyWebXEvents.events[expandedEvent.EventName]
        ) {
            var optimizelyWebXEvent = {
                type: 'event',
                eventName: event.EventName,
                tags: {},
            };
            optimizelyWebXEvent.tags = expandedEvent.EventAttributes || {};
            if (
                event.EventCategory ===
                    mParticle.CommerceEventType.ProductPurchase ||
                event.EventCategory ===
                    mParticle.CommerceEventType.ProductRefund
            ) {
                if (expandedEvent.EventName.indexOf('Total') > -1) {
                    if (
                        event.CustomFlags &&
                        event.CustomFlags['Optimizely.EventName']
                    ) {
                        optimizelyWebXEvent.eventName =
                            event.CustomFlags['Optimizely.EventName'];
                    } else {
                        optimizelyWebXEvent.eventName = expandedEvent.EventName;
                    }
                    // Overall purchase event
                    if (
                        expandedEvent.EventAttributes &&
                        expandedEvent.EventAttributes['Total Amount']
                    ) {
                        optimizelyWebXEvent.tags.revenue =
                            expandedEvent.EventAttributes['Total Amount'] * 100;
                    }
                    // other individual product events should not have revenue tags
                    // which are added via the expandCommerceEvent method above
                } else {
                    optimizelyWebXEvent.eventName = expandedEvent.EventName;
                    if (optimizelyWebXEvent.tags.revenue) {
                        delete optimizelyWebXEvent.tags.revenue;
                    }
                    if (optimizelyWebXEvent.tags.Revenue) {
                        delete optimizelyWebXEvent.tags.Revenue;
                    }
                }
            } else {
                optimizelyWebXEvent.eventName = expandedEvent.EventName;
                if (
                    event.CustomFlags &&
                    event.CustomFlags['Optimizely.EventName']
                ) {
                    optimizelyWebXEvent.eventName =
                        event.CustomFlags['Optimizely.EventName'];
                }
            }

            // Events that are added to the OptimizelyUI will be available on optimizelyWebXEvents.events
            // Ignore events not included in the Optimizely UI
            if (optimizelyWebXEvents.events[optimizelyWebXEvent.eventName]) {
                var eventCopy = {};
                for (var key in optimizelyWebXEvent) {
                    eventCopy[key] = optimizelyWebXEvent[key];
                }
                window['optimizely'].push(eventCopy);
            }
        }
    });

    if (fullStackClient && fullStackUserId) {
        trackExpandedFullStackCommerce(
            fullStackClient,
            self.common.fullStackEvents || {},
            event,
            expandedEcommerceEvents,
            fullStackUserId,
            fullStackUserAttributes
        );
    }
};

module.exports = CommerceHandler;
