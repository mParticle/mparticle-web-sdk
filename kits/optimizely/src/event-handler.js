var optimizelyWebXEvents = require('./optimizely-x-defined-events');
var helpers = require('./helpers');

function EventHandler(common) {
    this.common = common || {};
}

EventHandler.prototype.logEvent = function(event) {
    if (
        !this.common.useFullStack &&
        optimizelyWebXEvents.events[event.EventName]
    ) {
        var optimizelyWebXEvent = {
            type: 'event',
            eventName: event.EventName,
        };

        if (event.EventAttributes) {
            optimizelyWebXEvent.tags = event.EventAttributes;
        }

        if (event.CustomFlags && event.CustomFlags['Optimizely.Value']) {
            optimizelyWebXEvent.tags.value =
                event.CustomFlags['Optimizely.Value'];
        }
        window['optimizely'].push(optimizelyWebXEvent);
    }

    // if optimizely full stack is being used
    if (this.common.useFullStack) {
        var self = this;
        if (helpers.isForwardingDisabled(self.common)) {
            return;
        }
        if (!self.common.fullStackClient) {
            if (
                self.common.fullStackInitializing &&
                self.common.pendingFullStackEvents &&
                self.common.pendingFullStackEvents.length < 100 &&
                helpers.getUserId(self.common.userIdField, event)
            ) {
                self.common.pendingFullStackEvents.push(function() {
                    self.logEvent(event);
                });
            }
            return;
        }

        var fullStackEvents = this.common.fullStackEvents || {};
        if (helpers.hasOwn(fullStackEvents, event.EventName)) {
            var userId = helpers.getUserId(this.common.userIdField, event);
            if (!userId) {
                return;
            }

            var eventKey = event.EventName,
                userAttributes = helpers.getUserAttributes(event),
                eventTags = {};

            if (event.EventAttributes) {
                eventTags = event.EventAttributes;
            }

            if (
                event.CustomFlags &&
                event.CustomFlags['OptimizelyFullStack.Value']
            ) {
                eventTags.value =
                    event.CustomFlags['OptimizelyFullStack.Value'];
            }

            this.common.fullStackClient.track(
                eventKey,
                userId,
                userAttributes,
                eventTags
            );
        }
    }
};

EventHandler.prototype.logPageView = function(event) {
    var self = this;

    if (
        !self.common.useFullStack &&
        optimizelyWebXEvents.pages[event.EventName]
    ) {
        var optimizelyWebXEvent = {
            type: 'page',
            pageName: event.EventName,
        };

        if (event.EventAttributes) {
            optimizelyWebXEvent.tags = event.EventAttributes;
        }
        window['optimizely'].push(optimizelyWebXEvent);
    }
};

module.exports = EventHandler;
