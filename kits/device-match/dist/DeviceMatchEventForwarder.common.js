Object.defineProperty(exports, '__esModule', { value: true });

function getAugmentedNamespace(n) {
  if (Object.prototype.hasOwnProperty.call(n, '__esModule')) return n;
  var f = n.default;
	if (typeof f == "function") {
		var a = function a () {
			var isInstance = false;
      try {
        isInstance = this instanceof a;
      } catch (e) {}
			if (isInstance) {
        return Reflect.construct(f, arguments, this.constructor);
			}
			return f.apply(this, arguments);
		};
		a.prototype = f.prototype;
  } else a = {};
  Object.defineProperty(a, '__esModule', {value: true});
	Object.keys(n).forEach(function (k) {
		var d = Object.getOwnPropertyDescriptor(n, k);
		Object.defineProperty(a, k, d.get ? d : {
			enumerable: true,
			get: function () {
				return n[k];
			}
		});
	});
	return a;
}

var DeviceMatchEventForwarder = {};

/*!
 * isobject <https://github.com/jonschlinkert/isobject>
 *
 * Copyright (c) 2014-2017, Jon Schlinkert.
 * Released under the MIT License.
 */

function isObject(val) {
  return val != null && typeof val === 'object' && Array.isArray(val) === false;
}

var isobject$1 = /*#__PURE__*/Object.freeze({
	__proto__: null,
	default: isObject
});

var require$$0 = /*@__PURE__*/getAugmentedNamespace(isobject$1);

//
//  Copyright 2016 mParticle, Inc.
//
//  Licensed under the Apache License, Version 2.0 (the "License");
//  you may not use this file except in compliance with the License.
//  You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
//  Unless required by applicable law or agreed to in writing, software
//  distributed under the License is distributed on an "AS IS" BASIS,
//  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
//  See the License for the specific language governing permissions and
//  limitations under the License.
var isobject = require$$0;

var name = 'DeviceMatchEventForwarder',
    moduleId = 109;

var constructor = function() {
    var self = this,
        isInitialized = false,
        forwarderSettings = null;

    self.name = name;

    function initForwarder(
        settings,
        service,
        testMode,
        sendForwardingStats,
        temp,
        temp1,
        userAttributes,
        userIdentities,
        appVersion,
        appName,
        customFlags,
        clientId
    ) {
        forwarderSettings = settings;

        try {
            if (!testMode) {
                var partnerId = forwarderSettings.partnerId,
                    url =
                        'https://tapestry.tapad.com/tapestry/1?ta_partner_id=' +
                        partnerId +
                        ' &ta_partner_did=' +
                        clientId +
                        '&ta_format=png;',
                    body = document.getElementsByTagName('body')[0],
                    noscript = document.createElement('noscript'),
                    img = document.createElement('img');

                img.src = url;
                img.style.display = 'none';
                img.setAttribute('height', '1');
                img.setAttribute('width', '1');

                noscript.appendChild(img);

                body.appendChild(noscript);
            }

            isInitialized = true;
            return 'Successfully initialized: ' + self.name;
        } catch (e) {
            return "Can't initialize forwarder: " + self.name + ': ' + e;
        }
    }

    this.init = initForwarder;
};

function getId() {
    return moduleId;
}

function register(config) {
    if (!config) {
        console.log(
            'You must pass a config object to register the kit ' + name
        );
        return;
    }

    if (!isobject(config)) {
        console.log(
            "'config' must be an object. You passed in a " + typeof config
        );
        return;
    }

    if (isobject(config.kits)) {
        config.kits[name] = {
            constructor: constructor,
        };
    } else {
        config.kits = {};
        config.kits[name] = {
            constructor: constructor,
        };
    }
    console.log(
        'Successfully registered ' + name + ' to your mParticle configuration'
    );
}

if (typeof window !== 'undefined') {
    if (window && window.mParticle && window.mParticle.addForwarder) {
        window.mParticle.addForwarder({
            name: name,
            constructor: constructor,
            getId: getId,
        });
    }
}

var register_1 = DeviceMatchEventForwarder.register = register;

exports.default = DeviceMatchEventForwarder;
exports.register = register_1;
